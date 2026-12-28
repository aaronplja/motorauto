/**
 * MOTORAUTO — notifications push (Firebase Cloud Messaging) + installation du site (PWA).
 *   push_tokens/{id}   { uid, token, ua, createdAt }   un document par appareil
 *   notif_prefs/{uid}  { dm, mention, reply, follow, like, comment, event, game, maint }  préférences (true par défaut)
 * Le serveur (Cloud Function pushOnNotification) envoie la notification à chaque appareil, selon les préférences.
 */
(function () {
  "use strict";
  const KINDS = [
    ["dm", "Messages privés", "Quand un pilote t'écrit"],
    ["mention", "Mentions", "Quand on te mentionne dans le salon"],
    ["reply", "Réponses", "Quand on répond à ton message"],
    ["follow", "Nouveaux abonnés", "Quand un pilote s'abonne à toi"],
    ["like", "J'aime", "Quand on aime ta voiture"],
    ["comment", "Commentaires", "Quand on commente ta voiture"],
    ["game", "Jeu", "Échanges, défis, cartes spéciales, concours"],
    ["maint", "Entretien", "Rappels d'entretien de ta voiture"],
    ["trade", "Échanges de cartes", "Proposition d'échange reçue, acceptée ou refusée"],
    ["contest", "Concours photo", "Ouverture du concours du mois"],
    ["season", "Fin de saison", "Rappel 3 jours avant la fin de la saison"],
    ["daily", "Rappel du jour", "Chaque soir si tu n'as pas pris ton pack ou ta roue (désactivé par défaut)"]
  ];
  const CAT = { reply: "reply", mention: "mention", dm: "dm", follow: "follow", like: "like", comment: "comment", event: "event", maint: "maint", game: "game", trade: "trade", contest: "contest", season: "season", daily: "daily" };
  let C = null, prefs = null, deferredInstall = null, dnd = { on: false, from: "22:00", to: "08:00" };
  const TOKEN_KEY = "motorauto_push_token";
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (_) { /* ignoré */ } };
  const db = () => window.MAFB.db;

  // ------------------------------------------------------------------ préférences
  async function loadPrefs(uid) {
    prefs = {}; KINDS.forEach(([k]) => { prefs[k] = k !== "daily"; });
    dnd = { on: false, from: "22:00", to: "08:00" };
    try { const d = await db().collection("notif_prefs").doc(uid).get(); if (d.exists) { const x = d.data(); KINDS.forEach(([k]) => { if (k === "daily") prefs[k] = x[k] === true; else if (x[k] === false) prefs[k] = false; }); dnd = { on: x.dnd === true, from: /^\d\d:\d\d$/.test(x.dndFrom) ? x.dndFrom : "22:00", to: /^\d\d:\d\d$/.test(x.dndTo) ? x.dndTo : "08:00" }; } } catch (_) { /* règles non publiées : tout activé */ }
    return prefs;
  }
  async function setPref(uid, kind, on) {
    prefs = prefs || {}; prefs[kind] = on;
    await savePrefs(uid);
  }
  async function setPrefs(uid, map) { prefs = Object.assign({}, prefs, map); await savePrefs(uid); }
  /** « Ne pas déranger » : pas de notification sur l'appareil pendant la plage (la cloche du site continue de se remplir). */
  async function setDnd(uid, patch) {
    dnd = Object.assign({}, dnd, patch); await savePrefs(uid);
  }
  async function savePrefs(uid) {
    const data = {}; KINDS.forEach(([k]) => { data[k] = k === "daily" ? (prefs || {})[k] === true : (prefs || {})[k] !== false; });
    data.dnd = dnd.on === true; data.dndFrom = dnd.from; data.dndTo = dnd.to;
    data.updatedAt = window.MAFB.FieldValue.serverTimestamp();
    await db().collection("notif_prefs").doc(uid).set(data);
  }
  const allows = (type) => !prefs || !CAT[type] || prefs[CAT[type]] !== false;

  // ------------------------------------------------------------------ push
  const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !!(window.firebase && firebase.messaging && firebase.messaging.isSupported && firebase.messaging.isSupported());
  const standalone = () => (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const nat = () => (window.MANative && window.MANative.isNative ? window.MANative : null);
  function state() {
    if (nat()) return nat().pushState();
    if (!window.MA_VAPID_KEY) return "noconfig";
    if (isIOS() && !standalone()) return "ios-install";
    if (!supported()) return "unsupported";
    if (Notification.permission === "denied") return "denied";
    return lsGet(TOKEN_KEY) && Notification.permission === "granted" ? "on" : "off";
  }
  async function enable(user) {
    if (nat()) return nat().pushEnable(user);
    if (!window.MA_VAPID_KEY) throw new Error("Clé VAPID manquante (voir js/push-config.js).");
    if (!supported()) throw new Error("Ce navigateur ne gère pas les notifications push.");
    const perm = await Notification.requestPermission();
    if (perm !== "granted") throw new Error("Autorisation refusée : active-la dans les réglages du navigateur.");
    const reg = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
    await navigator.serviceWorker.ready;
    const token = await firebase.messaging().getToken({ vapidKey: window.MA_VAPID_KEY, serviceWorkerRegistration: reg });
    if (!token) throw new Error("Impossible d'obtenir l'identifiant de cet appareil.");
    await db().collection("push_tokens").doc(token.slice(-60).replace(/[^\w-]/g, "_")).set({ uid: user.uid, token, ua: navigator.userAgent.slice(0, 160), createdAt: window.MAFB.FieldValue.serverTimestamp() });
    lsSet(TOKEN_KEY, token); return token;
  }
  async function disable() {
    const token = lsGet(TOKEN_KEY);
    try { if (token) { await db().collection("push_tokens").doc(token.slice(-60).replace(/[^\w-]/g, "_")).delete(); if (window.firebase && firebase.messaging) await firebase.messaging().deleteToken().catch(() => {}); } } finally { lsSet(TOKEN_KEY, null); }
  }
  /** installation du site (Android / ordinateur) */
  async function install() { if (!deferredInstall) return false; deferredInstall.prompt(); const r = await deferredInstall.userChoice; deferredInstall = null; return r && r.outcome === "accepted"; }
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstall = e; document.dispatchEvent(new CustomEvent("ma:install-ready")); });
  window.addEventListener("appinstalled", () => { deferredInstall = null; });

  const docId = (token) => token.slice(-60).replace(/[^\w-]/g, "_");
  /** retire cet appareil du pilote connecté (à appeler AVANT la déconnexion) : il ne recevra plus ses notifications */
  async function release() {
    const token = lsGet(TOKEN_KEY); if (!token || !window.MAFB) return;
    try { await db().collection("push_tokens").doc(docId(token)).delete(); } catch (_) { /* déjà supprimé */ }
    lsSet(TOKEN_KEY, null);
  }
  /** appareil déjà autorisé : on renouvelle l'identifiant et on le rattache au pilote connecté (sans rien demander) */
  async function refresh(user) {
    if (nat()) return nat().pushRefresh(user);
    if (!user || !window.MA_VAPID_KEY || !supported() || Notification.permission !== "granted") return;
    try {
      const reg = await navigator.serviceWorker.register("/firebase-messaging-sw.js"); await navigator.serviceWorker.ready;
      const token = await firebase.messaging().getToken({ vapidKey: window.MA_VAPID_KEY, serviceWorkerRegistration: reg });
      if (!token) return;
      const ref = db().collection("push_tokens").doc(docId(token)), snap = await ref.get().catch(() => null);
      if (!snap || !snap.exists || snap.data().uid !== user.uid || lsGet(TOKEN_KEY) !== token)
        await ref.set({ uid: user.uid, token, ua: navigator.userAgent.slice(0, 160), createdAt: window.MAFB.FieldValue.serverTimestamp() });
      lsSet(TOKEN_KEY, token);
    } catch (_) { /* réseau / règles : on réessaiera à la prochaine visite */ }
  }

  // ------------------------------------------------------------------ invitation (une seule fois par appareil)
  const ASKED = "motorauto_push_asked";
  function closeAsk() { const b = document.getElementById("push-ask"); if (b) b.remove(); }
  function showAsk(user, kind) {
    if (document.getElementById("push-ask")) return;
    if (document.body.dataset.page === "welcome") { askTimer = setTimeout(() => showAsk(user, kind), 8000); return; }   // jamais pendant l'inscription
    lsSet(ASKED, String(Date.now()));
    const box = document.createElement("aside");
    box.id = "push-ask"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Activer les notifications");
    const ios = kind === "ios";
    box.className = "nudge";
    box.innerHTML = (ios ? '<span class="nudge-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M12 7v7M8.8 10.5h6.4M11 18.5h2"/></svg></span>' : '<span class="nudge-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7z"/><path d="M10 20.2a2.2 2.2 0 0 0 4 0"/></svg></span>') + "<b>" + (ios ? "Installe MOTORAUTO pour être prévenu" : "Active les notifications") + "</b><p>" +
      (ios ? "Touche le bouton Partager de Safari puis « Sur l\u2019écran d\u2019accueil ». Ouvre ensuite le site depuis son icône pour activer les notifications."
           : "Messages privés, réponses, j'aime, échanges de cartes et défis : tu es prévenu tout de suite.") + "</p>" +
      '<div class="nudge-act">' + (ios ? "" : '<button type="button" class="cta-btn fill-btn" data-push-yes>Activer</button>') + '<button type="button" class="cta-btn btn-ghost" data-push-no>' + (ios ? "Compris" : "Plus tard") + "</button></div>";
    document.body.appendChild(box);
    box.addEventListener("click", async (e) => {
      if (e.target.closest("[data-push-no]")) { closeAsk(); return; }
      if (e.target.closest("[data-push-yes]")) {
        closeAsk();
        try { await enable(user); if (C && C.toast) C.toast("Notifications activées sur cet appareil 🔔", "ok"); }
        catch (err) { if (C && C.toast) C.toast(err.message || "Activation impossible.", "err"); }
      }
    });
  }
  let askTimer = 0;
  function onAuth(user) {
    clearTimeout(askTimer); closeAsk();
    if (!user) return;
    if (nat()) {
      if (lsGet("ma_native_push") === "granted") refresh(user);
      else if (!lsGet(ASKED) && lsGet("ma_native_push") !== "denied") askTimer = setTimeout(() => { if (!lsGet(ASKED) && document.visibilityState === "visible") showAsk(user, "web"); }, 6000);
      return;
    }
    if (typeof Notification !== "undefined" && Notification.permission === "granted") { refresh(user); return; }
    if (lsGet(ASKED) || !window.MA_VAPID_KEY) return;
    if (typeof Notification === "undefined" || Notification.permission === "denied") return;
    const st = state();
    if (st !== "off" && st !== "ios-install") return;
    askTimer = setTimeout(() => { if (!lsGet(ASKED) && document.visibilityState === "visible") showAsk(user, st === "ios-install" ? "ios" : "web"); }, 6000);
  }

  window.MAPush = { release, refresh, KINDS, state, enable, disable, install, canInstall: () => !!deferredInstall, standalone, isIOS, loadPrefs, setPref, setPrefs, setDnd, dnd: () => dnd, allows, prefs: () => prefs };
  document.addEventListener("ma:auth", (e) => { const u = e.detail && e.detail.user; if (u) loadPrefs(u.uid); else prefs = null; onAuth(u || null); });
  // enregistre le service worker (site installable) dès que possible, sans demander d'autorisation
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) window.addEventListener("load", () => { navigator.serviceWorker.register("/firebase-messaging-sw.js").catch(() => {}); });
  (window.MAModules = window.MAModules || []).push(function (ctx) { C = ctx; if (ctx.user) loadPrefs(ctx.user.uid); });
})();
