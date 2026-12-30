/**
 * MOTORAUTO — chat : assemblage. Adresses #/chat (liste) et #/chat/<conversation>, actions sur un message, fenêtres, lecture des vocaux, clavier du téléphone.
 * Téléphone : la liste est une page normale ; la conversation glisse par-dessus, en plein écran. Ordinateur : les deux côte à côte.
 */
(function () {
  "use strict";
  const K = window.MATalkKit, MA = window.MA, esc = MA.esc, T = K.T, de = document.documentElement;
  const $ = (id) => document.getElementById(id), wide = () => matchMedia("(min-width: 1000px)").matches;

  // ------------------------------------------------------------------ menu d'actions (feuille du bas sur téléphone, petit menu sur ordinateur)
  let menu = null, ghost = 0;
  K.menu = { open: openMenu, list: (title, l) => sheet(`<h2>${esc(title)}</h2><div class="tk-ml">${l.map((x, i) => `<button type="button" data-i="${i}" data-no-i18n>${esc(x[0])}</button>`).join("")}</div>`, (b) => l[Number(b.dataset.i)][1]()), close: closeMenu };
  function sheet(html, run, at) {
    closeMenu(); const m = document.createElement("div"); m.className = "tk-menu"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.innerHTML = `<div class="tk-mbox" data-no-icons data-noicons>${html}</div>`; if (K.view.room) K.bg.skin(m); document.body.appendChild(m); menu = m; ghost = Date.now();
    const b = m.firstElementChild; if (at && wide()) { m.classList.add("pop"); const w = b.offsetWidth, h = b.offsetHeight; b.style.left = Math.max(10, Math.min(innerWidth - w - 10, at.x)) + "px"; b.style.top = Math.max(10, Math.min(innerHeight - h - 10, at.y)) + "px"; }
    requestAnimationFrame(() => m.classList.add("on"));
    m.addEventListener("click", (e) => { if (Date.now() - ghost < 350 && !wide()) return; const x = e.target.closest("button"); if (x) { closeMenu(); run(x); } else if (e.target === m) closeMenu(); }); return m;
  }
  function closeMenu() { const m = menu; if (!m) return; menu = null; m.classList.remove("on"); m.inert = true; setTimeout(() => m.remove(), 220); }
  function openMenu(id, el, ev) {
    const r = K.view.room, m = r && r.msgs.get(id); if (!m) return; const mine = m.uid === K.me(), c = r.c, mineR = (e) => ((m.reactions || {})[e] || []).includes(K.me()), it = (k, ico, l, cls) => `<button type="button" class="${cls || ""}" data-do="${k}">${ico}<span>${T(l)}</span></button>`, box = el.getBoundingClientRect();
    sheet(`<div class="tk-mr">${K.EMO.map((e) => `<button type="button" data-do="r" data-emo="${e}" class="${mineR(e) ? "on" : ""}" aria-label="${e}">${e}</button>`).join("")}</div><div class="tk-ml">${it("reply", K.ic.reply, "Répondre")}${m.text ? it("copy", K.ic.copy, "Copier le texte") : ""}${c.type === "club" && K.staff(c) ? it("pin", K.ic.pin, "Épingler") : ""}${mine ? "" : it("pilot", K.ic.user, "Voir le profil") + it("report", K.ic.flag, "Signaler") + it("block", K.ic.block, "Bloquer ce pilote")}${mine || K.staff(c) ? it("del", K.ic.trash, "Supprimer", "bad") : ""}</div>`, async (b) => {
      const a = b.dataset.do;
      if (a === "r") r.react(id, b.dataset.emo); else if (a === "reply") K.write.reply(id); else if (a === "pin") K.view.pin(id, true); else if (a === "pilot") K.C.Router.go("/pilote/" + encodeURIComponent(m.uid)); else if (a === "report") report(r, id, m);
      else if (a === "copy") { try { await navigator.clipboard.writeText(m.text); MA.toast(T("Texte copié."), "ok"); } catch (_) { MA.toast(T("Copie impossible."), "err"); } }
      else if (a === "del") { if (await MA.confirm(T("Supprimer ce message pour tout le monde ?"), { ok: T("Supprimer") })) r.remove(id); }
      else if (a === "block" && window.MABlocks && await MA.confirm(T("Bloquer ce pilote ?") + "\n" + T("Tu ne verras plus ses messages. Tu peux le débloquer depuis son profil."), { ok: T("Bloquer") })) { await window.MABlocks.toggle(m.uid); MA.toast(T("Pilote bloqué."), "ok"); }
    }, ev ? { x: ev.clientX, y: ev.clientY } : { x: box.left + 60, y: box.top + 10 });
  }

  // ------------------------------------------------------------------ fenêtres : signalement, nouveau canal, nouveau message, photo
  function dialog(cls, html, label) {
    const d = document.createElement("div"); d.className = "ma-confirm tk-dlg " + cls; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", label); d.innerHTML = `<div class="ma-confirm-box">${html}</div>`; const prev = document.activeElement; document.body.appendChild(d);
    const key = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } }, close = () => { document.removeEventListener("keydown", key, true); d.remove(); if (prev && prev.focus && !matchMedia("(pointer: coarse)").matches) prev.focus({ preventScroll: true }); };
    document.addEventListener("keydown", key, true); d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-x]")) close(); }); d.shut = close; return d;
  }
  function report(r, id, m) {
    const d = dialog("", `<h2>${T("Signaler ce message")}</h2><blockquote data-no-i18n>${esc(String(K.snippet(m)).slice(0, 200))}</blockquote><form><label class="input-stack"><span>${T("Motif")}</span><select>${[["insulte", "Insultes / harcèlement"], ["spam", "Spam / publicité"], ["illegal", "Contenu choquant ou illégal"], ["perso", "Informations personnelles"], ["autre", "Autre"]].map(([v, l]) => `<option value="${v}">${T(l)}</option>`).join("")}</select></label><label class="input-stack"><span>${T("Précisions (facultatif)")}</span><textarea rows="3" maxlength="200"></textarea></label><div class="ma-confirm-actions"><button type="button" class="cta-btn btn-ghost" data-x>${T("Annuler")}</button><button type="submit" class="cta-btn fill-btn">${T("Envoyer")}</button></div></form>`, T("Signaler ce message"));
    K.bg.skin(d);
    d.querySelector("form").addEventListener("submit", async (e) => { e.preventDefault(); const b = d.querySelector("[type=submit]"); if (b.disabled) return; b.disabled = true; try { await r.report(id, d.querySelector("select").value, d.querySelector("textarea").value); d.shut(); MA.toast(T("Merci, le signalement a été transmis à l'administrateur."), "ok"); } catch (x) { b.disabled = false; MA.toast(T(x.code === "permission-denied" ? "Tu as déjà signalé ce message." : "Envoi impossible."), "err"); } });
  }
  function newChannel() {
    const d = dialog("", `<h2>${T("Nouveau canal")}</h2><form><label class="input-stack"><span>${T("Nom du canal")}</span><input type="text" maxlength="30" required></label><div class="ma-confirm-actions"><button type="button" class="cta-btn btn-ghost" data-x>${T("Annuler")}</button><button type="submit" class="cta-btn fill-btn">${T("Créer le canal")}</button></div></form>`, T("Nouveau canal")); d.querySelector("input").focus();
    d.querySelector("form").addEventListener("submit", async (e) => { e.preventDefault(); const name = d.querySelector("input").value.trim().slice(0, 30), id = K.C.normalize(name).replace(/\s+/g, "-").replace(/[^a-z0-9_-]/g, ""); if (!id || MA.unread.channels().some((c) => c.id === id)) { MA.toast(T(id ? "Ce canal existe déjà." : "Nom de canal invalide."), "err"); return; } try { await K.C.db.collection("custom_channels").doc(id).set({ name, createdAt: K.C.FieldValue.serverTimestamp() }); d.shut(); MA.toast(T("Canal créé."), "ok"); K.C.Router.go("/chat/channel/" + encodeURIComponent(id)); } catch (_) { MA.toast(T("Envoi impossible."), "err"); } });
  }
  async function dropChannel(id) {
    if (!K.C.isAdmin || !await MA.confirm(T("Supprimer définitivement ce canal et tous ses messages ?"), { ok: T("Supprimer") })) return;
    try { const col = K.C.db.collection("custom_channels").doc(id).collection("messages"); for (;;) { const s = await col.limit(400).get(); if (s.empty) break; const b = K.C.db.batch(); s.docs.forEach((d) => b.delete(d.ref)); await b.commit(); } await K.C.db.collection("custom_channels").doc(id).delete(); MA.toast(T("Canal supprimé."), "ok"); } catch (_) { MA.toast(T("Suppression impossible."), "err"); }
  }
  function newMessage() {
    const d = dialog("tk-pick", `<button type="button" class="dc-x" data-x aria-label="${T("Fermer")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><h2>${T("Nouveau message")}</h2><label class="tk-search">${K.ic.search}<input type="search" autocomplete="off" placeholder="${T("Chercher un pilote")}" aria-label="${T("Chercher un pilote")}"></label><div class="tk-rows"></div>`, T("Nouveau message"));
    const l = d.querySelector(".tk-rows"), i = d.querySelector("input"); l.innerHTML = `<p class="tk-zero"><span class="ma-load" aria-hidden="true"></span></p>`;
    const draw = () => { const n = K.C.normalize(i.value.trim()), p = K.people().filter((x) => !n || K.C.normalize(x.username).includes(n)); l.innerHTML = p.slice(0, 80).map(K.pilotRow).join("") || `<p class="tk-zero">${T("Aucun pilote trouvé.")}</p>`; };
    K.allPilots().then(draw); i.addEventListener("input", draw); d.addEventListener("click", (e) => { if (e.target.closest(".tk-row")) d.shut(); }); if (wide()) i.focus();
  }
  function lightbox(src) {
    const o = document.createElement("div"); o.className = "lightbox tk-lb"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true"); o.setAttribute("aria-label", T("Photo en grand")); o.innerHTML = `<button type="button" class="lightbox-x" aria-label="${T("Fermer")}"></button><img src="${esc(src)}" alt=""><a class="cta-btn fill-btn" href="${esc(src)}" target="_blank" rel="noopener">${T("Ouvrir l'originale")}</a>`; document.body.appendChild(o);
    const key = (e) => { if (e.key === "Escape") { e.stopPropagation(); shut(); } }, shut = () => { document.removeEventListener("keydown", key, true); o.remove(); }; document.addEventListener("keydown", key, true); o.addEventListener("click", (e) => { if (!e.target.closest("a, img")) shut(); });
  }

  // ------------------------------------------------------------------ vocaux : un seul lecteur pour tout le chat
  const au = { a: null, el: null };
  K.stopVoice = () => { if (au.a) au.a.pause(); if (au.el) { au.el.classList.remove("on"); au.el.querySelector("button").innerHTML = K.ic.play; } au.el = null; };
  function playVoice(el) {
    if (!au.a) { au.a = new Audio(); au.a.preload = "none"; const tick = () => { if (!au.el) return; const d = Number(au.el.dataset.ms) / 1000 || au.a.duration || 1; au.el.style.setProperty("--v", Math.min(100, (au.a.currentTime / d) * 100) + "%"); au.el.querySelector("small").textContent = K.sec(Math.max(0, d - au.a.currentTime) * 1000); }; au.a.addEventListener("timeupdate", tick); au.a.addEventListener("ended", () => { const e = au.el; K.stopVoice(); if (e) { e.style.setProperty("--v", "0%"); e.querySelector("small").textContent = K.sec(Number(e.dataset.ms)); } }); au.a.addEventListener("error", () => { if (au.el) { K.stopVoice(); MA.toast(T("Vocal illisible sur cet appareil."), "err"); } }); }
    if (au.el === el && !au.a.paused) { K.stopVoice(); return; } const same = au.a.src === el.dataset.src; K.stopVoice(); au.el = el; if (!same) au.a.src = el.dataset.src; el.classList.add("on"); el.querySelector("button").innerHTML = K.ic.pause; au.a.play().catch(() => K.stopVoice());
  }

  // ------------------------------------------------------------------ clics
  async function tradeDo(b) {
    const a = b.dataset.do, box = b.parentNode; box.querySelectorAll("button").forEach((x) => { x.disabled = true; });
    try { const r = await window.MAGameAPI.call(a === "cancel" ? "cancelTrade" : "respondTrade", a === "cancel" ? { id: b.dataset.id } : { id: b.dataset.id, accept: a === "yes" }); if (r && r.ok === false) MA.toast(r.message || T("Échange impossible."), "err"); else MA.toast(T(a === "yes" ? "Échange réalisé : les cartes sont dans ta collection." : a === "no" ? "Proposition refusée." : "Proposition annulée."), "ok"); } catch (e) { MA.toast(e.message || T("Action impossible."), "err"); box.querySelectorAll("button").forEach((x) => { x.disabled = false; }); }
  }
  function click(e) {
    const b = e.target.closest("[data-tk]"); if (!b) return; const a = b.dataset.tk, r = K.view.room, id = b.closest(".tk-m") ? b.closest(".tk-m").dataset.id : "";
    if (a === "back") back(); else if (a === "new") newMessage(); else if (a === "chan-new") newChannel(); else if (a === "chan-del") { e.preventDefault(); e.stopPropagation(); dropChannel(b.dataset.id); }
    else if (!r) return; else if (a === "who") K.C.Router.go((r.c.type === "club" ? "/club/" : "/pilote/") + encodeURIComponent(r.c.id)); else if (a === "bg") K.bg.open(r.key, b.closest(".tk-room")); else if (a === "find") K.view.find(); else if (a === "down") K.view.toEnd(true); else if (a === "retry") { r.start(); K.view.draw(r); }
    else if (a === "pilot") K.C.Router.go("/pilote/" + encodeURIComponent(b.dataset.uid)); else if (a === "photo") lightbox(b.dataset.src); else if (a === "react") r.react(id, b.dataset.emo); else if (a === "menu") openMenu(id, b.closest(".tk-m")); else if (a === "voice") playVoice(b.parentNode); else if (a === "trade") tradeDo(b);
    else if (a === "battle") { if (window.MABattleLive) window.MABattleLive.watch(b.dataset.id); } else if (a === "goto") K.view.jump(b.dataset.id); else if (a === "unpin") K.view.pin(b.dataset.id, false);
    else if (a === "pack") window.MAPosts.sheet(b.dataset.name || "Pack", `<div class="tk-packv po-cards">${b.dataset.cards.split(",").map((c) => `<div class="po-card">${window.MAPosts.cardEl(c)}</div>`).join("")}</div>`);
    else if (a === "quote") { const me = r.msgs.get(id), l = r.list().filter((m) => m.uid === b.dataset.uid && m.id !== id && K.at(m) <= K.at(me) && String(K.snippet(m)).startsWith(b.dataset.q)); if (l.length) K.view.jump(l[l.length - 1].id); else MA.toast(T("Ce message est plus ancien."), "err"); }
  }

  // ------------------------------------------------------------------ navigation
  let listY = 0, swift = false, live = false, outT = 0;
  const app = () => $("tk");
  const back = () => K.C.Router.back("/chat");
  window.addEventListener("popstate", (e) => { swift = !!e.hasUAVisualTransition; }, true);   // geste « retour » du navigateur : il joue déjà son animation
  function show(c) {
    // toutes les écritures d'abord, une seule mise en page ensuite : l'ouverture ne saccade pas
    const was = K.view.room, a = app(), fresh = !was || !a.classList.contains("conv"); clearTimeout(outT); if (!was) listY = window.scrollY; keys.start();
    de.classList.add("chat-conv"); if (fresh) { a.classList.toggle("swift", swift || !live); a.classList.add("conv"); } swift = false;
    const r = K.view.open(c); K.list.active = r.key; K.list.draw(); if (fresh) { void a.offsetWidth; a.classList.add("go"); }
    MA.unread.setActive(r.key); MA.notif.activeLink = K.link(c); MA.notif.items().filter((n) => !n.read && n.link === K.link(c)).forEach((n) => MA.notif.markRead(n.id));
  }
  function hide(now) {
    if (!K.view.room && !app().classList.contains("conv")) return; keys.stop(); const a = app(), y = listY; a.classList.toggle("swift", swift || !!now); swift = false; a.classList.remove("go"); de.classList.remove("chat-conv"); K.view.close(); K.list.active = ""; MA.unread.setActive(null); MA.notif.activeLink = null; K.list.draw();
    clearTimeout(outT); outT = setTimeout(() => a.classList.remove("conv", "swift"), now ? 0 : 340); if (!now && !wide()) { window.scrollTo(0, y); requestAnimationFrame(() => window.scrollTo(0, y)); }
  }
  async function enter(p) {
    if (!K.C.user) return; build(); if (session !== K.me()) begin(); const c = K.parse(p && p.sub);
    if (!c) { const come = !live; hide(come); live = true; if (come) K.list.arrive(); return; }
    if (c.type === "private") { if (c.id === K.me()) { MA.toast(T("Tu ne peux pas t'écrire à toi-même."), "err"); K.C.Router.go("/chat", { replace: true }); return; } if (!K.pilots.has(c.id)) K.pilot(c.id).then((x) => { if (!x && K.convsReady && !K.convs.has(c.id) && K.view.room && K.view.room.c.id === c.id) { MA.toast(T("Ce pilote est introuvable."), "err"); K.C.Router.go("/chat", { replace: true }); } }); }
    const come = !live; show(c); live = true; if (come && wide()) K.list.arrive();
  }
  function leavePage() { if (K.view.room) hide(true); closeMenu(); live = false; }

  // ------------------------------------------------------------------ clavier du téléphone
  // La conversation est fixe et occupe tout l'écran ; seule la zone de saisie remonte, de la hauteur réelle du clavier (--kb). Dès que le doigt se lève
  // du champ, on la remonte de la dernière hauteur connue AVANT que le clavier ne s'ouvre : iOS voit le champ déjà au-dessus et ne décale pas la page.
  // S'il la décale quand même, la conversation est ramenée exactement sur la zone visible.
  const keys = (function () {
    const vv = window.visualViewport, LS = "ma_kbh", fit = de.classList.contains("kb-resize"); let on = false, kb = 0, pre = 0, t = 0, peak = 0;
    const room = () => K.view.el, stored = () => { try { const v = parseInt(localStorage.getItem(LS), 10); return v > 150 && v < 600 ? v : 0; } catch (_) { return 0; } };
    const set = (v) => { if (v === kb) return; kb = v; room().style.setProperty("--kb", v + "px"); de.classList.toggle("chat-kb", v > 0); };
    /** Android : la page a déjà rétréci au-dessus du clavier, il reste à retirer la marge basse prévue pour la barre du téléphone */
    const typed = () => { if (fit && !kb) de.classList.toggle("chat-kb", on && peak - innerHeight > 120 && document.activeElement === K.write.input()); };
    const pan = () => { const y = on && vv && vv.offsetTop > 0 ? Math.round(vv.offsetTop) : 0; room().style.setProperty("--pan", y + "px"); };
    function measure() {
      if (!on || !vv || wide()) return; pan(); typed(); const raw = Math.max(0, Math.round(innerHeight - vv.height * (vv.scale || 1))); if (raw >= innerHeight * .7) return;
      if (raw > 80) { clearTimeout(pre); pre = 0; clearTimeout(t); t = setTimeout(() => { set(raw + 6); try { localStorage.setItem(LS, String(raw)); } catch (_) { /* ignoré */ } }, kb ? 60 : 0); }
      else if (!pre) { clearTimeout(t); t = setTimeout(() => { if (!pre) set(0); }, 40); }
    }
    function lift() { if (kb || !vv || fit) return; set((stored() || Math.round(innerHeight * .38)) + 6); clearTimeout(pre); pre = setTimeout(() => { pre = 0; measure(); }, 900); }
    // PWA iPhone : après la fermeture du clavier, la hauteur de la page peut rester trop courte ; on force un nouveau calcul
    function settle() { if (!on) return; pan(); if (vv && innerHeight - vv.height > 80) return; if (window.scrollY !== listY && !wide()) window.scrollTo(0, listY); if (peak - innerHeight > 4) { const s = document.createElement("div"); s.style.cssText = "position:fixed;top:0;left:0;width:1px;height:100%;visibility:hidden"; document.body.appendChild(s); void s.offsetHeight; s.remove(); } }
    function bind() {
      const ta = K.write.input(); let x = 0, y = 0, moved = false, native = false; if (vv) { vv.addEventListener("resize", measure); vv.addEventListener("scroll", measure); } window.addEventListener("resize", () => { peak = Math.max(peak, innerHeight); measure(); }); window.addEventListener("orientationchange", () => setTimeout(() => { peak = innerHeight; measure(); }, 500));
      ta.addEventListener("touchstart", (e) => { const p = e.touches[0]; x = p.clientX; y = p.clientY; moved = false; }, { passive: true }); ta.addEventListener("touchmove", (e) => { const p = e.touches[0]; if (Math.abs(p.clientX - x) > 10 || Math.abs(p.clientY - y) > 10) moved = true; }, { passive: true });
      ta.addEventListener("touchend", (e) => { if (native || moved || !e.cancelable || document.activeElement === ta || wide()) return; e.preventDefault(); lift(); ta.focus({ preventScroll: true }); setTimeout(() => { if (document.activeElement !== ta) { native = true; clearTimeout(pre); pre = 0; set(0); } }, 400); });
      ta.addEventListener("blur", () => { clearTimeout(pre); pre = 0; [60, 300, 700].forEach((d) => setTimeout(() => { if (document.activeElement !== ta) { measure(); settle(); } }, d)); });
      room().addEventListener("scroll", () => { room().scrollTop = 0; });   // iOS fait parfois défiler le conteneur lui-même
    }
    return { bind, start() { on = true; peak = Math.max(peak, innerHeight); measure(); }, stop() { on = false; typed(); clearTimeout(pre); pre = 0; clearTimeout(t); const a = document.activeElement; if (a && K.view.el && K.view.el.contains(a)) a.blur(); set(0); pan(); } };
  })();

  // ------------------------------------------------------------------ démarrage
  let built = false, session = "";
  function build() {
    if (built) return; built = true; const a = app(); a.innerHTML = `<aside class="tk-side" aria-label="${T("Conversations")}"></aside><section class="tk-room" aria-label="${T("Conversation")}"></section><div class="tk-blank"><svg viewBox="-105 -105 210 210" aria-hidden="true"><use href="#ma-rotor-p"/></svg><b>${T("Choisis une discussion")}</b><p>${T("Tes messages s'affichent ici.")}</p></div>`;
    K.list.mount(a.querySelector(".tk-side")); K.view.mount(a.querySelector(".tk-room")); keys.bind(); a.addEventListener("click", click);
    document.addEventListener("keydown", (e) => { if (e.key !== "Escape" || !K.view.room || !de.classList.contains("on-chat") || document.querySelector(".ma-confirm:not(.ma-ghost), .lightbox:not(.ma-ghost), .modal-layer.active, .me-layer")) return; if (menu) closeMenu(); });
    document.addEventListener("visibilitychange", () => { const r = K.view.room; if (!document.hidden && r) { MA.unread.setActive(r.key); r.markSeen(); } else if (document.hidden) MA.unread.setActive(null); });
    MA.unread.onChange(() => { const r = K.view.room; if (r && r.c.type === "channel" && MA.unread.loaded() && !MA.unread.channels().some((c) => c.id === r.c.id)) { MA.toast(T("Ce canal n'existe plus."), "err"); K.C.Router.go("/chat", { replace: true }); } });
  }
  function begin() { session = K.me(); K.reset(); K.watchConvs(); K.loadClubs(); }

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    K.C = ctx; window.MATalk = { room: () => K.view.room };
    const auth = () => { if (ctx.user) { if (session !== K.me()) begin(); } else if (session) { if (built && K.view.room) hide(true); session = ""; K.reset(); } };
    document.addEventListener("ma:auth", auth); auth();
    document.addEventListener("ma:route", (e) => { if (built && e.detail && e.detail.name !== "chat" && live) leavePage(); });
    ctx.Router.register("chat", { enter });
  });
})();
