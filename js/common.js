/**
 * MOTORAUTO — services communs aux deux pages : thème, toasts, suivi des messages non lus.
 * Étend window.MA (défini par utils.js).
 */
(function () {
  "use strict";
  const MA = window.MA;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* navigation privée */ } }
  };
  MA.store = store;

  // ------------------------------------------------------------------ thème
  MA.THEMES = ["studio-creme", "studio-nuit", "neutre-clair", "neutre-sombre", "neon-noir", "neon-blanc"];   // pétrole clair / sombre, neutre (noir et blanc) clair / sombre, néon sur noir / sur blanc
  MA.NEON = { neon: ["violet", "bleu", "vert", "rouge"], halo: ["fort", "doux", "vivant"] };   // réglages des thèmes néon (css/themes/neon.css) ; le premier de chaque liste est celui de départ
  /** « Suivre mon appareil » (ma_theme_auto) : même famille de thème, en clair ou en sombre selon le téléphone */
  const DUO = [["studio-creme", "studio-nuit"], ["neutre-clair", "neutre-sombre"], ["neon-blanc", "neon-noir"]], sysDark = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  const byDevice = (t) => { if (store.get("ma_theme_auto") !== "1" || !sysDark) return t; return (DUO.find((d) => d.indexOf(t) >= 0) || DUO[0])[sysDark.matches ? 1 : 0]; };
  if (sysDark && sysDark.addEventListener) sysDark.addEventListener("change", () => { if (store.get("ma_theme_auto") === "1") MA.applyTheme(store.get("motorauto_theme")); });
  MA.applyTheme = function (theme) {
    theme = byDevice(MA.THEMES.indexOf(theme) >= 0 ? theme : "studio-creme");
    const de = document.documentElement;
    Object.keys(MA.NEON).forEach((k) => { const v = store.get("ma_" + k), x = MA.NEON[k].indexOf(v) >= 0 ? v : MA.NEON[k][0]; de.setAttribute("data-" + k, x); });
    de.setAttribute("data-theme", theme);
    document.querySelectorAll("[data-set-theme]").forEach((t) => { const on = t.dataset.setTheme === theme; t.classList.toggle("active", on); t.setAttribute("aria-pressed", String(on)); });
    // application installée sur Android : la bande du bas prend la couleur écrite dans le manifeste, il y en a donc un par thème (créés par scripts/build.js)
    const mf = document.querySelector('link[rel="manifest"]'), url = "manifest" + (theme === "studio-creme" ? "" : "-" + theme) + ".webmanifest?v=petrole2"; if (mf && mf.getAttribute("href") !== url) mf.setAttribute("href", url);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) requestAnimationFrame(() => { meta.content = getComputedStyle(document.documentElement).getPropertyValue("--bg-core").trim() || "#09090b"; });
  };
  MA.applyTheme(store.get("motorauto_theme") || "studio-creme");


  // ------------------------------------------------------------------ admin
  // Admin principal = claim { admin: true } uniquement (voir firestore.rules ; l'adresse e-mail ne suffit plus).
  MA.ADMIN_EMAIL = "admin@motorauto.fr";
  MA.checkSuper = async function (user) {
    if (!user) return false;
    try { return (await user.getIdTokenResult()).claims.admin === true; } catch (_) { return false; }
  };
  // Admin = admin principal OU pilote promu (document admins/{uid}, voir firestore.rules).
  MA.checkAdmin = async function (user) {
    if (!user) return false;
    if (await MA.checkSuper(user)) return true;
    try {
      const snap = await window.MAFB.db.collection("admins").doc(user.uid).get();
      return snap.exists;
    } catch (_) { return false; }
  };

  // L'admin publie son uid (config/admin) pour que les pilotes puissent lui écrire en message privé.
  MA.registerAdmin = async function (db, user) {
    try {
      const ref = db.collection("config").doc("admin");
      const snap = await ref.get();
      if (!snap.exists || snap.data().uid !== user.uid) await ref.set({ uid: user.uid });
    } catch (e) { console.warn("config/admin :", e.code || e.message); }
  };

  // Tag « admin » : ensemble des uid admins (admin principal + promus), chargé une fois.
  MA.admins = (function () {
    const set = new Set();
    let p = null;
    const api = {
      has: (uid) => set.has(uid),
      add: (uid) => { set.add(uid); },
      remove: (uid) => { set.delete(uid); },
      load(db) {
        if (p) return p;
        p = Promise.all([
          db.collection("config").doc("admin").get().then((s) => { if (s.exists && s.data().uid) set.add(s.data().uid); }).catch(() => {}),
          db.collection("admins").limit(200).get().then((s) => s.forEach((d) => set.add(d.id))).catch(() => {})
        ]).then(() => set);
        return p;
      },
      reload(db) { p = null; set.clear(); return api.load(db); },
      tag(uid) { return set.has(uid) ? ' <span class="admin-tag" title="Administrateur">admin</span>' : ""; }
    };
    return api;
  })();

  // Signale la connexion : une Cloud Function envoie l'e-mail de bienvenue / de bon retour (voir functions/).
  // Une seule fois par session de navigation.
  MA.loginPing = function (db, user) {
    try {
      if (!user || sessionStorage.getItem("ma_ping_" + user.uid)) return;
      sessionStorage.setItem("ma_ping_" + user.uid, "1");
    } catch (_) { /* navigation privée : on envoie quand même */ }
    db.collection("login_events").doc(user.uid).set({ at: window.MAFB.FieldValue.serverTimestamp() }).catch(() => {});
  };

  // ------------------------------------------------------------ images
  // Redimensionne une image (déjà choisie par l'utilisateur) en JPEG ; renvoie un Blob.
  MA.resizeImage = function (file, maxDim, quality) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const k = Math.min(1, maxDim / Math.max(img.width, img.height));
        const cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(img.width * k));
        cv.height = Math.max(1, Math.round(img.height * k));
        const ctx = cv.getContext("2d");
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        cv.toBlob((b) => (b ? resolve(b) : reject(new Error("Conversion impossible"))), "image/jpeg", quality || 0.88);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Image illisible")); };
      img.src = url;
    });
  };

  // ------------------------------------------------------------------ toasts
  /** Confirmation unique du site : MA.confirm("Supprimer ?", { ok: "Supprimer", danger: true }) -> Promise<boolean> (Échap ou clic hors de la carte = non) */
  // bouton « occupé » : désactivé + pastille de chargement, pendant une action (UX-106). Un seul geste pour tout le site.
  MA.busy = function (btn, on) {
    if (!btn) return;
    if (on) { btn.disabled = true; btn.setAttribute("aria-busy", "true"); btn.classList.add("is-busy"); }
    else { btn.disabled = false; btn.removeAttribute("aria-busy"); btn.classList.remove("is-busy"); }
  };
  /** copie un lien et le dit ; essaie l'ancienne méthode quand le navigateur refuse la nouvelle */
  MA.copyLink = async (url, msg) => {
    let ok = false; try { await navigator.clipboard.writeText(url); ok = true; } catch (_) {
      const t = document.createElement("textarea"); t.value = url; t.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(t); t.select(); try { ok = document.execCommand("copy"); } catch (e) { /* refusé */ } t.remove();
    }
    MA.toast(ok ? msg || "Lien copié." : "Copie impossible sur ce navigateur.", ok ? "ok" : "err"); return ok;
  };

  /** adresse interne du site (« #/… », « index.html#/… », « chat.html#… ») ; toute autre adresse donne "" */
  MA.inLink = (l) => { l = String(l || "").trim().replace(/^https:\/\/(www\.)?motorauto\.fr(?=[/?#]|$)\/?/i, ""); return /^((index|chat)\.html)?([?#][^\s<>"]*)?$/.test(l) ? l : ""; };

  /** demande une ligne de texte dans une fenêtre du site (à la place de la fenêtre grise du navigateur) : texte saisi, ou null */
  MA.ask = function (title, opts) {
    opts = opts || {}; let i = null;
    const p = MA.confirm(title, { ok: opts.ok || "Valider", danger: false }), box = document.querySelector(".ma-confirm:last-of-type .ma-confirm-box");
    if (box) { i = document.createElement("input"); i.type = opts.type || "text"; i.placeholder = opts.placeholder || ""; i.setAttribute("aria-label", title); i.className = "ma-ask"; box.insertBefore(i, box.lastChild); i.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); box.querySelector(".fill-btn").click(); } }); i.focus(); }
    return p.then((ok) => (ok && i ? i.value.trim() || null : null));
  };

  MA.confirm = function (message, opts) {
    opts = opts || {};
    return new Promise((resolve) => {
      const prev = document.activeElement, lines = String(message || "").split("\n");
      const ov = document.createElement("div"); ov.className = "ma-confirm"; ov.setAttribute("role", "alertdialog"); ov.setAttribute("aria-modal", "true");
      const box = document.createElement("div"); box.className = "ma-confirm-box";
      const h = document.createElement("h2"); h.textContent = opts.title || lines[0]; box.appendChild(h);
      const rest = opts.title ? lines : lines.slice(1);
      if (rest.length) { const p = document.createElement("p"); p.textContent = rest.join("\n"); box.appendChild(p); }
      const row = document.createElement("div"); row.className = "ma-confirm-actions";
      const no = document.createElement("button"); no.type = "button"; no.className = "cta-btn btn-ghost"; no.textContent = opts.cancel || "Annuler";
      const yes = document.createElement("button"); yes.type = "button"; yes.className = "cta-btn fill-btn" + (opts.danger === false ? "" : " is-danger"); yes.textContent = opts.ok || "Confirmer";
      row.appendChild(no); row.appendChild(yes); box.appendChild(row); ov.appendChild(box); document.body.appendChild(ov);
      const done = (v) => { document.removeEventListener("keydown", key, true); ov.remove(); try { prev && prev.focus && prev.focus(); } catch (_) { /* ignoré */ } resolve(v); };
      const key = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); done(false); } else if (e.key === "Tab") { const f = [no, yes], i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + 2) % 2].focus(); } };
      document.addEventListener("keydown", key, true);
      no.addEventListener("click", () => done(false)); yes.addEventListener("click", () => done(true));
      ov.addEventListener("click", (e) => { if (e.target === ov) done(false); });
      no.focus();
    });
  };

  // Registre unique des modules : MA.register("Cards", api) les range sous MA.mods.Cards (et garde l'alias window.MACards pour l'existant).
  // Les 85 modules historiques restent accessibles par leur nom global ; MA.mods les liste tous. Les nouveaux modules passent par MA.register.
  const REG = Object.create(null);
  MA.register = function (name, api) { REG[name] = api; try { window["MA" + name] = api; } catch (_) { /* ignoré */ } return api; };
  Object.defineProperty(MA, "mods", { get() {
    const o = Object.assign(Object.create(null), REG);
    Object.keys(window).forEach((k) => { if (/^MA[A-Z][A-Za-z0-9]*$/.test(k) && k !== "MA" && o[k.slice(2)] === undefined) { try { o[k.slice(2)] = window[k]; } catch (_) { /* ignoré */ } } });
    return o;
  } });
  /** place d'une bannière : sous la barre du haut si on la voit, sinon tout en haut (fenêtre ouverte : la croix reste libre) */
  MA.topGap = function () {
    const h = document.querySelector(".app-header"), r = h && h.getBoundingClientRect(); if (!r || !r.height || r.bottom < 20 || document.documentElement.classList.contains("chat-conv")) return 0;
    const at = document.elementFromPoint(innerWidth / 2, r.top + r.height / 2); return at && (h.contains(at) || !at.closest(".tcg-overlay, .modal-layer, .po-layer, [role=dialog], [aria-modal=true]")) ? Math.round(r.bottom + 8) : 0;
  };
  /** message du site (« Vitrine enregistrée. ») : même bannière que l'arrivée d'un message de chat (js/notif-banner.js) */
  const MSG_IC = { ok: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', err: '<path d="M12 6.500v7M12 17.300v.2"/>' };
  function msg(message, type, life, undo) {
    let region = document.getElementById("toast-region");
    if (!region) { region = document.createElement("div"); region.id = "toast-region"; region.setAttribute("role", "status"); region.setAttribute("aria-live", "polite"); document.body.appendChild(region); }
    const y = MA.topGap(); region.style.top = y ? y + "px" : "";
    region.querySelectorAll(".tm:not(.undo)").forEach((x) => x.remove());   // un seul message à la fois ; ceux qu'on peut annuler restent
    const t = document.createElement("div"); t.className = "nb-b tm " + (undo ? "undo" : type || "");
    t.innerHTML = `<span class="nb-av sys">${MSG_IC[type] ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MSG_IC[type]}</svg>` : MA.LOGO}</span><span class="nb-t"><span></span></span>`;
    t.querySelector(".nb-t > span").textContent = message; region.appendChild(t);
    let tm = 0, p = null; const close = () => { clearTimeout(tm); t.classList.add("bye"); setTimeout(() => t.remove(), 280); }, arm = () => { clearTimeout(tm); tm = setTimeout(close, life); }; arm();
    t.addEventListener("pointerdown", (e) => { p = { x: e.clientX, y: e.clientY }; }); t.addEventListener("pointerup", (e) => { if (p && (Math.abs(e.clientX - p.x) > 60 || e.clientY - p.y < -24)) close(); p = null; });
    t.addEventListener("mouseenter", () => clearTimeout(tm)); t.addEventListener("mouseleave", () => { if (!t.classList.contains("bye")) arm(); });
    if (undo) { const b = document.createElement("button"); b.type = "button"; b.className = "tm-undo"; b.textContent = "Annuler"; t.appendChild(b); b.addEventListener("click", (e) => { e.stopPropagation(); close(); try { undo(); } catch (_) { /* ignoré */ } }); }
    else t.addEventListener("click", close);
    return close;
  }
  MA.toast = function (message, type) { msg(message, type, Math.max(type === "err" ? 6000 : 3600, Math.min(9000, 1800 + String(message).length * 55))); };
  /** UX-204 : message avec bouton « Annuler ». MA.toastUndo("Dépense supprimée", () => restaurer(), 7000). Renvoie une fonction de fermeture. */
  MA.toastUndo = (message, onUndo, ms) => msg(message, "", ms || 7000, onUndo);
  /** Suppression annulable : on retire tout de suite de l'écran, on laisse 7 s pour annuler, puis on supprime pour de bon.
   *  MA.undoable({ label, hide(), restore(), commit() -> Promise }). Si l'onglet se ferme pendant le délai, la suppression est confirmée. */
  const pendingUndo = new Set();
  MA.undoable = function (o) {
    let done = false, timer = 0;
    const commit = () => { if (done) return; done = true; clearTimeout(timer); pendingUndo.delete(commit); Promise.resolve().then(o.commit).catch((x) => { try { if (o.restore) o.restore(); } catch (_) { /* ignoré */ } MA.toast("Suppression impossible : " + (x && x.message ? x.message : "réessaie"), "err"); }); };
    try { o.hide(); } catch (_) { /* ignoré */ }
    pendingUndo.add(commit);
    timer = setTimeout(commit, 7000);
    MA.toastUndo(o.label, () => { if (done) return; done = true; clearTimeout(timer); pendingUndo.delete(commit); try { o.restore(); } catch (_) { /* ignoré */ } }, 7000);
  };
  window.addEventListener("pagehide", () => { Array.from(pendingUndo).forEach((f) => f()); });

  // ------------------------------------------------------- clés de discussion
  MA.chatKey = (c) => (c.type === "global" ? "global" : c.type === "channel" ? "chan:" + c.id : c.type === "club" ? "club:" + c.id : "dm:" + c.id);

  // ----------------------------------------------------------- messages non lus
  MA.unread = (function () {
    let user = null, db = null;
    let lastRead = {};
    const keys = new Set();
    const unsubs = new Map();
    const listeners = new Set();
    let channelsUnsub = null;
    let channels = [];
    let loaded = false;
    let activeKey = null;
    const latest = {};   // horodatage (serveur) du dernier message connu par discussion

    const storageKey = () => "motorauto_lastread_" + user.uid;
    const emit = () => listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    const persist = () => store.set(storageKey(), JSON.stringify(lastRead));

    function watch(key, collection) {
      if (unsubs.has(key)) return;
      const unsub = collection.orderBy("timestamp", "desc").limit(1).onSnapshot((snap) => {
        if (snap.empty || !user) return;
        const m = snap.docs[0].data({ serverTimestamps: "estimate" });
        const t = m.timestamp ? m.timestamp.toMillis() : Date.now();
        latest[key] = t;
        if (lastRead[key] == null) { lastRead[key] = t; persist(); return; } // première visite : on part de l'existant
        if (m.uid === user.uid) return;
        if (activeKey === key) { markRead(key); return; }
        if (t > lastRead[key] && !keys.has(key)) { keys.add(key); emit(); }
      }, (err) => console.warn("Notifications indisponibles pour", key, err.message));
      unsubs.set(key, unsub);
    }

    function markRead(key) {
      // max(horloge locale, dernier message) : si l'horloge de l'appareil retarde sur le serveur, la pastille ne reste plus allumée
      lastRead[key] = Math.max(Date.now(), latest[key] || 0);
      const had = keys.delete(key);
      if (user) persist();
      if (had) emit();
    }

    /** Relit les « lus » enregistrés (une autre page du site a pu lire des messages) et éteint les pastilles périmées. */
    function resync() {
      if (!user) return;
      let fresh = {}; try { fresh = JSON.parse(store.get(storageKey()) || "{}"); } catch (_) { /* ignoré */ }
      Object.keys(fresh).forEach((k) => { if (!(lastRead[k] >= fresh[k])) lastRead[k] = fresh[k]; });
      let changed = false;
      Array.from(keys).forEach((k) => { if (lastRead[k] >= (latest[k] || 0)) { keys.delete(k); changed = true; } });
      if (changed) emit();
    }
    window.addEventListener("pageshow", resync);
    window.addEventListener("focus", resync);
    window.addEventListener("storage", (e) => { if (e.key && e.key.indexOf("motorauto_lastread_") === 0) resync(); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) resync(); });

    function start(u, firestore) {
      stop();
      user = u; db = firestore;
      try { lastRead = JSON.parse(store.get(storageKey()) || "{}"); } catch (_) { lastRead = {}; }
      watch("global", db.collection("global_chat"));
      channelsUnsub = db.collection("custom_channels").onSnapshot((snap) => {
        channels = [];
        snap.forEach((d) => channels.push({ id: d.id, name: (d.data() || {}).name || d.id }));
        channels.sort((a, b) => a.name.localeCompare(b.name, "fr"));
        loaded = true;
        const live = new Set(channels.map((c) => "chan:" + c.id));
        channels.forEach((c) => watch("chan:" + c.id, db.collection("custom_channels").doc(c.id).collection("messages")));
        unsubs.forEach((unsub, key) => {
          if (key.startsWith("chan:") && !live.has(key)) { unsub(); unsubs.delete(key); keys.delete(key); }
        });
        emit();
      }, (err) => console.warn("Liste des canaux indisponible :", err.message));
    }

    function stop() {
      unsubs.forEach((u) => u());
      unsubs.clear();
      if (channelsUnsub) { channelsUnsub(); channelsUnsub = null; }
      keys.clear(); channels = []; loaded = false; user = null; activeKey = null;
      Object.keys(latest).forEach((k) => delete latest[k]);
      emit();
    }

    return {
      start, stop, markRead, watch,
      setActive(key) { activeKey = key; if (key) markRead(key); },
      lastRead: (k) => lastRead[k] || 0,
      has: (k) => keys.has(k),
      count: () => keys.size,
      channels: () => channels.slice(),
      loaded: () => loaded,
      onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
    };
  })();


  // ------------------------------------------------------------- notifications
  // users/{uid}/notifications/{id} : réponses, mentions, messages privés, décisions sur les propositions.
  MA.notif = (function () {
    let user = null, db = null, unsub = null, items = [], loaded = false;
    const listeners = new Set();
    let panel = null, anchor = null, badge = null;
    const api = { activeLink: null };

    const likeOf = (n) => (/#\/post\/[^/]+\/c/.test(n.link || "") ? "aime ton commentaire" : /#\/post\//.test(n.link || "") ? "aime ton post" : "aime ta voiture");
    const typeLabel = (n) => {
      const who = n.from || "Un pilote";
      if (n.type === "reply") return `${who} t'a répondu`;
      if (n.type === "mention") return `${who} t'a mentionné`;
      if (n.type === "dm") return `Message de ${who}`;
      if (n.type === "follow") return `${who} s'est abonné à toi`;
      if (n.type === "role") return "Grade d'administrateur";
      if (n.type === "like") return `${who} ${likeOf(n)}`;
      if (n.type === "comment") return `${who} a commenté`;
      if (n.type === "event") return `${who} participe à ta sortie`;
      if (n.type === "maint") return "Rappel d'entretien";
      if (n.type === "mute") return "Modération";
      if (n.type === "game") return "Jeu MOTORAUTO";
      if (n.type === "suggestion") return "MOTORAUTO";
      return n.from || "MOTORAUTO";
    };
    // pastille de la notification : émoji classique
    const EMOJI = { reply: "💬", mention: "📣", dm: "✉️", suggestion: "✅", follow: "👋", role: "🛡️", like: "❤️", comment: "💬", event: "📍", maint: "🔧", mute: "🔇", game: "🎁" };
    function ago(ms) {
      const s = Math.max(1, Math.round((Date.now() - ms) / 1000));
      if (s < 60) return "à l'instant";
      if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
      if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
      return `il y a ${Math.floor(s / 86400)} j`;
    }
    const unreadCount = () => items.filter((n) => !n.read).length;
    let extra = { count: 0, html: "" };   // « nouveautés » : ajoutées en tête du panneau par js/news.js
    function setExtra(o) { extra = { count: Number(o && o.count) || 0, html: (o && o.html) || "" }; updateBadge(); if (panel && !panel.hidden) renderPanel(); }

    function updateBadge() {
      const c = unreadCount() + extra.count;
      if (!badge) return;
      badge.textContent = c > 9 ? "9+" : String(c);
      badge.hidden = c === 0;
      if (anchor) anchor.setAttribute("aria-label", c ? `Notifications (${c} non lues)` : "Notifications");
    }
    function emit() {
      updateBadge();
      if (panel && !panel.hidden) renderPanel();
      listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    }

    const when = (x) => (x && x.createdAt && x.createdAt.toMillis ? x.createdAt.toMillis() : 0);
    function start(u, firestore) {
      stop();
      user = u; db = firestore;
      if (anchor) anchor.hidden = false;
      if (window.MAPush) window.MAPush.loadPrefs(u.uid).then(() => { if (loaded) emit(); });
      const allowed = (n) => !window.MAPush || window.MAPush.allows(n.type);
      unsub = db.collection("users").doc(u.uid).collection("notifications").orderBy("createdAt", "desc").limit(30).onSnapshot((snap) => {
        const fresh = [];
        // un nouveau message privé réécrit la même ligne (« modified ») : il doit prévenir aussi
        if (loaded) snap.docChanges().forEach((ch) => { const x = ch.doc.data({ serverTimestamps: "estimate" }), old = items.find((y) => y.id === ch.doc.id); if (ch.type === "added" || (ch.type === "modified" && !x.read && (!old || when(old) !== when(x)))) fresh.push(Object.assign({ id: ch.doc.id }, ch.doc.data({ serverTimestamps: "estimate" }))); });
        items = snap.docs.map((d) => Object.assign({ id: d.id }, d.data({ serverTimestamps: "estimate" }))).filter(allowed);
        loaded = true;
        // déjà en train de lire la conversation concernée : inutile de notifier
        items.filter((n) => !n.read && api.activeLink && n.link === api.activeLink).forEach((n) => markRead(n.id));
        emit();
        fresh.filter((n) => allowed(n) && !n.read && !(api.activeLink && n.link === api.activeLink)).slice(0, 3)
          .forEach((n) => { if (window.MANotifBanner) window.MANotifBanner.show(n, typeLabel(n), () => go(n)); else MA.toast(`${typeLabel(n)}${n.text ? " : " + n.text : ""}`, "ok"); });
      }, (err) => console.warn("Notifications indisponibles :", err.message));
    }
    function stop() {
      if (unsub) { unsub(); unsub = null; }
      items = []; loaded = false; user = null;
      if (anchor) anchor.hidden = true;
      if (panel) panel.hidden = true;
      emit();
    }

    function markRead(id) {
      const n = items.find((x) => x.id === id);
      if (!n || n.read || !db || !user) return;
      n.read = true; emit();
      db.collection("users").doc(user.uid).collection("notifications").doc(id).update({ read: true }).catch(() => {});
    }
    function markAllRead() {
      const unread = items.filter((n) => !n.read);
      if (!unread.length || !db || !user) return;
      const batch = db.batch();
      unread.forEach((n) => { n.read = true; batch.update(db.collection("users").doc(user.uid).collection("notifications").doc(n.id), { read: true }); });
      emit();
      batch.commit().catch(() => {});
    }

    // suppression avec « Annuler » pendant 5 s : on garde les données pour les réécrire si besoin
    let undoBuf = null, undoTimer = null;
    const raw = (n) => { const o = Object.assign({}, n); delete o.id; return o; };
    function armUndo(list) {
      undoBuf = list; clearTimeout(undoTimer);
      undoTimer = setTimeout(() => { undoBuf = null; if (panel && !panel.hidden) renderPanel(); }, 5000);
    }
    function undo() {
      if (!undoBuf || !db || !user) return;
      const list = undoBuf, batch = db.batch(), uid = user.uid; undoBuf = null; clearTimeout(undoTimer);
      list.forEach((n) => batch.set(db.collection("users").doc(uid).collection("notifications").doc(n.id), raw(n)));
      list.forEach((n) => { if (!items.some((x) => x.id === n.id)) items.push(n); });
      items.sort((a, b) => ((b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : 0) - (a.createdAt && a.createdAt.toMillis ? a.createdAt.toMillis() : 0)));
      emit();
      batch.commit().catch(() => {});
    }
    function remove(id) {
      const i = items.findIndex((x) => x.id === id);
      if (i < 0 || !db || !user) return;
      const gone = items.splice(i, 1); armUndo(gone); emit();
      db.collection("users").doc(user.uid).collection("notifications").doc(id).delete().catch(() => {});
    }
    function removeMany(ids) {
      if (!db || !user) return;
      const set = new Set(ids), gone = items.filter((x) => set.has(x.id)); if (!gone.length) return;
      const batch = db.batch(), uid = user.uid;
      gone.forEach((n) => batch.delete(db.collection("users").doc(uid).collection("notifications").doc(n.id)));
      items = items.filter((x) => !set.has(x.id)); armUndo(gone); emit();
      batch.commit().catch(() => {});
    }
    function removeAll() {
      if (!items.length || !db || !user) return;
      const batch = db.batch(), uid = user.uid, gone = items.slice();
      items.forEach((n) => batch.delete(db.collection("users").doc(uid).collection("notifications").doc(n.id)));
      items = []; armUndo(gone); emit();
      batch.commit().catch(() => {});
    }

    // envoi d'une notification à un autre pilote (id fixe = une seule ligne par expéditeur, pour les messages privés)
    function send(targetUid, payload, docId) {
      if (!db || !user || !targetUid || targetUid === user.uid) return Promise.resolve();
      const col = db.collection("users").doc(targetUid).collection("notifications");
      const data = {
        type: payload.type, fromUid: user.uid, from: String(payload.from || "Pilote").slice(0, 40),
        text: String(payload.text || "").slice(0, 120), link: String(payload.link || "").slice(0, 200),
        read: false, createdAt: window.MAFB.FieldValue.serverTimestamp()
      };
      const p = docId ? col.doc(docId).set(data) : col.add(data);
      return p.catch((e) => console.warn("Notification non envoyée :", e.message));
    }

    // écrites par un autre pilote : elles ne mènent jamais hors du site ; seules celles du jeu et de l'administration peuvent ouvrir une autre adresse
    const FROM_PILOT = ["reply", "mention", "dm", "follow", "like", "comment", "event"];
    function go(n) {
      markRead(n.id);
      closePanel();
      const link = MA.inLink(n.link) || (!FROM_PILOT.includes(n.type) && /^https:\/\//i.test(n.link || "") ? n.link : "");
      if (!link) return;
      const [page, hash] = link.split("#");
      const here = location.pathname.split("/").pop() || "index.html";
      if (page === "chat.html" && here !== "chat.html") { location.hash = "#/chat" + (hash ? "/" + hash : ""); return; }
      if (hash !== undefined && page === here) { location.hash = "#" + hash; return; }
      location.href = link;
    }

    // phrase lisible : « pseudo a envoyé : « message » »
    const VERB = { reply: "t'a répondu", mention: "t'a mentionné", dm: "a envoyé", follow: "s'est abonné à toi", like: "aime ta voiture", comment: "a commenté", event: "participe à ta sortie" };
    function headline(n) {
      const who = MA.esc(n.from || "Un pilote");
      if (VERB[n.type]) return `<b>${who}</b> ${n.type === "like" ? likeOf(n) : VERB[n.type]}${n.type === "dm" && n.text ? " :" : ""}`;
      return `<b>${MA.esc(typeLabel(n))}</b>`;
    }
    const hueOf = (str) => { let h = 0; for (const c of String(str || "?")) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
    function avatarOf(n) {
      const sys = !n.fromUid || n.from === "MOTORAUTO" || ["maint", "role", "mute", "game", "suggestion"].includes(n.type);
      const ini = sys ? MA.LOGO : MA.esc(String(n.from || "?").trim().charAt(0).toUpperCase() || "?");
      const src = sys || !window.MANotifBanner ? undefined : window.MANotifBanner.peek(n.fromUid), ok = src !== undefined;
      return `<span class="notif-av ${sys ? "sys" : ok ? "pic" : ""}" ${sys ? "" : `data-nu="${ok ? "" : MA.esc(n.fromUid)}" style="--h:${hueOf(n.from)}"`}>${ok ? photo(src) : ini}<i class="notif-badge-ico emo">${EMOJI[n.type] || "🔔"}</i></span>`;
    }
    MA.LOGO = '<svg class="notif-logo" viewBox="-105 -92 210 210" aria-hidden="true" focusable="false"><use href="#ma-rotor-p"/></svg>';
    const photo = (src) => (window.MAApp && window.MAApp.ctx ? window.MAApp.ctx().avatarImg(src, "notif-pic") : "");
    /** photos de profil : lues une fois par pilote, posées sans redessiner la liste (l'initiale attend à leur place) */
    function pictures() {
      if (!window.MANotifBanner) return; const by = new Map(); panel.querySelectorAll('[data-nu]:not([data-nu=""])').forEach((e) => { const u = e.dataset.nu; if (!by.has(u)) by.set(u, []); by.get(u).push(e); });
      by.forEach((els, u) => window.MANotifBanner.pic(u).then((src) => els.forEach((e) => { if (!e.isConnected || !e.dataset.nu) return; const h = photo(src); if (!h) return; e.dataset.nu = ""; e.classList.add("pic"); e.firstChild.remove(); e.insertAdjacentHTML("afterbegin", h); })).catch(() => {}));
    }
    function dayLabel(ms) {
      const d = new Date(ms), t = new Date(); t.setHours(0, 0, 0, 0);
      const diff = Math.round((t - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
      if (diff <= 0) return "Aujourd'hui";
      if (diff === 1) return "Hier";
      return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    }
    // regroupe les notifications de même nature le même jour (« A, B et 3 autres aiment ta voiture »)
    const GROUPABLE = { like: 1, follow: 1, event: 1 };
    const msOf = (n) => (n.createdAt && n.createdAt.toMillis ? n.createdAt.toMillis() : Date.now());
    function grouped() {
      const out = [], idx = {};
      items.forEach((n) => {
        if (!GROUPABLE[n.type]) { out.push(Object.assign({}, n, { _ids: [n.id], _froms: [n.from] })); return; }
        const key = n.type + "|" + (n.type === "follow" ? "" : (n.link || "")) + "|" + dayLabel(msOf(n));
        if (idx[key] === undefined) { idx[key] = out.length; out.push(Object.assign({}, n, { _ids: [n.id], _froms: [n.from] })); return; }
        const g = out[idx[key]]; g._ids.push(n.id); if (n.from && !g._froms.includes(n.from)) g._froms.push(n.from); if (!n.read) g.read = false;
      });
      return out;
    }
    function groupHead(n) {
      const f = (n._froms || []).filter(Boolean);
      if (!n._ids || n._ids.length < 2 || !VERB[n.type]) return null;
      const verb = { like: likeOf(n).replace("aime", "aiment"), follow: "se sont abonnés à toi", event: "participent à ta sortie" }[n.type];
      const names = f.slice(0, 2).map((x) => "<b>" + MA.esc(x) + "</b>"), rest = n._ids.length - names.length;
      return names.join(", ") + (rest > 0 ? " et " + rest + " autre" + (rest > 1 ? "s" : "") : "") + " " + verb;
    }
    let only = "all";   // filtre du panneau : tout, ou seulement ce qui n'est pas lu
    const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
    function renderPanel() {
      const trash = window.MAIcons ? window.MAIcons.svg("trash", 18) : "×", nu = unreadCount(), all = grouped(), rows = only === "new" ? all.filter((n) => !n.read) : all, days = [];
      rows.forEach((n) => { const ms = msOf(n), d = dayLabel(ms); if (!days.length || days[days.length - 1].d !== d) days.push({ d, l: [] }); days[days.length - 1].l.push(n); });
      const row = (n) => `<div class="notif-row ${n.read ? "" : "unread"}">
          <button type="button" class="notif-item ${n.read ? "" : "unread"}" data-nid="${MA.esc(n.id)}" data-ids="${n._ids.map(MA.esc).join(",")}">
            ${avatarOf(n)}
            <span class="notif-body"><span class="notif-line">${groupHead(n) || headline(n)}</span>${n.text && n._ids.length < 2 ? `<span class="notif-text">${MA.esc(n.text)}</span>` : ""}
              <time>${n.createdAt && n.createdAt.toMillis ? ago(msOf(n)) : ""}</time></span>
          </button>
          <button type="button" class="notif-del" data-del="${MA.esc(n.id)}" data-ids="${n._ids.map(MA.esc).join(",")}" aria-label="Supprimer cette notification" title="Supprimer">${X}</button>
        </div>`;
      const empty = only === "new" ? `<div class="notif-empty"><b>Tout est lu</b><small>Aucune notification en attente.</small></div>` : extra.html ? "" : `<div class="notif-empty"><b>Rien pour l'instant</b><small>Tu seras prévenu ici quand quelqu'un te répond, te mentionne ou t'écrit.</small></div>`;
      panel.innerHTML = `<div class="notif-head"><h2>Notifications</h2><button type="button" class="notif-clear" ${items.length ? "" : "disabled"} aria-label="Tout effacer" title="Tout effacer">${trash}</button></div>
        <div class="notif-tools"><button type="button" class="fx-chip${only === "all" ? " on" : ""}" data-notif-f="all" aria-pressed="${only === "all"}">Toutes</button><button type="button" class="fx-chip${only === "new" ? " on" : ""}" data-notif-f="new" aria-pressed="${only === "new"}">Non lues${nu ? ` <em>${nu}</em>` : ""}</button><button type="button" class="notif-all" ${nu ? "" : "disabled"}>Tout lire</button></div>
        <div class="notif-list">${only === "all" ? extra.html : ""}${days.map((g) => `<section><h3 class="notif-day">${MA.esc(g.d)}</h3><div class="notif-card">${g.l.map(row).join("")}</div></section>`).join("") || empty}</div>
        <a class="notif-foot" href="${/(^|\/)(index\.html)?$/.test(location.pathname) ? "" : "index.html"}#/nouveautes">Toutes les nouveautés</a>${undoBuf ? `<div class="notif-undo" role="status"><span>${undoBuf.length > 1 ? undoBuf.length + " notifications supprimées" : "Notification supprimée"}</span><button type="button" class="notif-undo-btn">Annuler</button></div>` : ""}`;
      pictures();
    }
    function placePanel() {
      const r = anchor.getBoundingClientRect();
      const narrow = window.innerWidth < 600;
      panel.style.top = Math.round(r.bottom + 10) + "px";
      panel.style.right = narrow ? "0.6rem" : Math.max(8, Math.round(window.innerWidth - r.right - 4)) + "px";
      panel.style.left = narrow ? "0.6rem" : "auto";
    }
    function openPanel() { only = "all"; renderPanel(); placePanel(); panel.hidden = false; anchor.setAttribute("aria-expanded", "true"); }
    function closePanel() { if (panel) panel.hidden = true; if (anchor) anchor.setAttribute("aria-expanded", "false"); }

    function mount(btn) {
      anchor = btn; badge = btn.querySelector(".notif-badge");
      btn.hidden = !user;
      panel = document.createElement("div");
      panel.className = "notif-panel"; panel.hidden = true; panel.dataset.noIcons = ""; panel.dataset.noicons = ""; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Notifications");
      document.body.appendChild(panel);
      btn.setAttribute("aria-haspopup", "dialog"); btn.setAttribute("aria-expanded", "false");
      btn.addEventListener("click", (e) => { e.stopPropagation(); panel.hidden ? openPanel() : closePanel(); });
      panel.addEventListener("click", (e) => {
        e.stopPropagation();
        const nf = e.target.closest("[data-notif-f]"); if (nf) { only = nf.dataset.notifF; renderPanel(); return; }
        if (e.target.closest(".notif-all")) { markAllRead(); return; }
        if (e.target.closest(".notif-clear")) { removeAll(); return; }
        if (e.target.closest(".notif-undo-btn")) { undo(); return; }
        const del = e.target.closest(".notif-del"); if (del) { removeMany((del.dataset.ids || del.dataset.del).split(",")); return; }
        if (e.target.closest("a[href]")) { closePanel(); return; }
        const it = e.target.closest(".notif-item");
        if (it) { const ids = (it.dataset.ids || it.dataset.nid).split(","); ids.slice(1).forEach(markRead); const n = items.find((x) => x.id === it.dataset.nid); if (n) go(n); }
      });
      // tactile : glisser une notification vers la gauche pour la supprimer
      let sw = null;
      panel.addEventListener("touchstart", (e) => {
        const row = e.target.closest(".notif-row"); if (!row || e.touches.length !== 1) return;
        sw = { row, x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, lock: null };
      }, { passive: true });
      panel.addEventListener("touchmove", (e) => {
        if (!sw) return;
        const dx = e.touches[0].clientX - sw.x, dy = e.touches[0].clientY - sw.y;
        if (sw.lock === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) sw.lock = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
        if (sw.lock !== "x") return;
        sw.dx = Math.min(0, dx); sw.row.style.transition = "none"; sw.row.style.transform = `translateX(${sw.dx}px)`; sw.row.style.opacity = String(Math.max(.35, 1 - Math.abs(sw.dx) / 260));
      }, { passive: true });
      const endSwipe = () => {
        if (!sw) return; const s = sw; sw = null;
        s.row.style.transition = "transform .2s, opacity .2s";
        if (s.lock === "x" && s.dx < -90) {
          s.row.style.transform = "translateX(-110%)"; s.row.style.opacity = "0";
          const dl = s.row.querySelector(".notif-del"), ids = (dl.dataset.ids || dl.dataset.del).split(","); setTimeout(() => removeMany(ids), 180);
        } else { s.row.style.transform = ""; s.row.style.opacity = ""; }
      };
      panel.addEventListener("touchend", endSwipe); panel.addEventListener("touchcancel", endSwipe);
      // toucher ailleurs ferme le panneau ; en capture, pour que le menu et la recherche (qui arrêtent le clic) le ferment aussi
      document.addEventListener("click", (e) => { if (!panel.hidden && !panel.contains(e.target) && !anchor.contains(e.target)) closePanel(); }, true);
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePanel(); });
      window.addEventListener("resize", () => { if (!panel.hidden) placePanel(); }, { passive: true });
      updateBadge();
    }

    Object.assign(api, { start, stop, mount, setExtra, send, markRead, markAllRead, remove, removeAll, unreadCount, items: () => items.slice(), onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); } });
    return api;
  })();

  // ------------------------------------------------------------- sourdine (modération)
  // mutes/{uid} : { untilMs, perma, reason, byName } — écrit par un admin, lu par le pilote concerné.
  MA.mute = (function () {
    let rec = null;
    const api = {
      async load(db, user) {
        rec = null;
        if (!user) return;
        try { const d = await db.collection("mutes").doc(user.uid).get(); rec = d.exists ? d.data() : null; } catch (e) { rec = null; }
      },
      clear() { rec = null; },
      active() { return !!rec && (!!rec.perma || Number(rec.untilMs) > Date.now()); },
      message() {
        if (!api.active()) return "";
        const until = rec.perma ? "jusqu'à nouvel ordre" : "jusqu'au " + new Date(Number(rec.untilMs)).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
        return "Tu es en sourdine " + until + (rec.reason ? " (" + String(rec.reason).slice(0, 140) + ")" : "") + ". Tu peux lire, mais pas publier.";
      }
    };
    return api;
  })();
  window.MAMute = MA.mute;

  // pseudo -> jeton de mention (@Jean_Dupont) et inversement
  MA.mentionToken = (name) => String(name || "").trim().replace(/\s+/g, "_");
  MA.parseMentions = (text) => {
    const out = new Set();
    String(text || "").replace(/(^|[\s(])@([\p{L}\p{N}_.-]{2,24})/gu, (_, __, tok) => { out.add(tok.replace(/[.-]+$/, "").toLowerCase()); return ""; });
    return Array.from(out).slice(0, 4);
  };

  // ------------------------------------------------ images cassées -> image de secours
  document.addEventListener("error", (e) => {
    const t = e.target;
    if (!t || t.tagName !== "IMG" || !t.dataset.fallback) return;
    const fb = t.dataset.fallback === "avatar" ? MA.FALLBACK_AVATAR : MA.FALLBACK_CAR;
    delete t.dataset.fallback; // évite une boucle si l'image de secours échoue aussi
    t.src = fb;
  }, true);


  // ------------------------------------------------ grilles de tuiles (2 colonnes sur téléphone)
  // Une tuile qui se retrouve seule sur sa ligne prend toute la largeur : jamais de trou à côté d'une tuile.
  let hubQueued = false;
  function fixHubGrids() {
    hubQueued = false;
    document.querySelectorAll(".hub-grid").forEach((g) => {
      let col = 0, prev = null; const wide = new Set();
      [...g.children].forEach((t) => {
        if (t.classList.contains("hub-feature") || t.classList.contains("hub-full")) { if (col === 1 && prev) wide.add(prev); col = 0; prev = null; return; }
        col ^= 1; prev = t;
        if (col === 0) prev = null;
      });
      if (col === 1 && prev) wide.add(prev);
      [...g.children].forEach((t) => { if (t.classList.contains("hub-wide") !== wide.has(t)) t.classList.toggle("hub-wide"); });   // on n'écrit que ce qui change
    });
  }
  new MutationObserver(() => { if (!hubQueued) { hubQueued = true; requestAnimationFrame(fixHubGrids); } })
    .observe(document.documentElement, { childList: true, subtree: true });
  fixHubGrids();

})();
