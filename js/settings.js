/**
 * MOTORAUTO — page Réglages (#/reglages) : profil, ambiance, notifications (push + catégories), carte & vie privée.
 * Le formulaire de profil et le choix d'ambiance sont les mêmes éléments qu'avant, simplement regroupés ici.
 */
(function () {
  "use strict";
  let C = null, busy = false;
  const $ = (id) => document.getElementById(id);

  function moveTheme() {
    const body = document.querySelector("#theme-modal .dialog-body"), dst = $("settings-theme");
    if (body && dst && !dst.contains(body)) { dst.appendChild(body); body.classList.add("settings-theme-body"); }
  }

  // ------------------------------------------------------------------ notifications
  function stateInfo(st) {
    return ({
      noconfig: ["⚙️", "Notifications push pas encore configurées", "L'administrateur doit coller la clé VAPID dans js/push-config.js (voir le guide). En attendant, tu reçois les notifications dans la cloche du site."],
      "ios-install": ["📲", "Installe d'abord le site sur ton iPhone", "Safari → bouton Partager → « Sur l'écran d'accueil », puis ouvre MOTORAUTO depuis l'icône : iOS n'autorise les notifications que pour les sites installés."],
      unsupported: ["🚫", "Navigateur non compatible", "Ce navigateur ne gère pas les notifications push. Essaie Chrome (Android / ordinateur) ou Safari 16.4+ avec le site installé."],
      denied: ["🔕", "Notifications bloquées", "Tu as refusé l'autorisation : réactive-la dans les réglages de ton navigateur pour ce site, puis reviens ici."],
      off: ["🔔", "Notifications désactivées sur cet appareil", "Active-les pour être prévenu d'un message même quand le site est fermé."],
      on: ["✅", "Notifications activées sur cet appareil", "Tu seras prévenu des catégories cochées ci-dessous."]
    })[st];
  }
  function renderNotifs() {
    const root = $("settings-notifs"); if (!root || !window.MAPush) return;
    if (!C.user) { root.innerHTML = `<div class="empty-note">Connecte-toi pour régler tes notifications.</div>`; return; }
    const P = window.MAPush, st = P.state(), [ico, title, text] = stateInfo(st), prefs = P.prefs() || {}, esc = C.esc;
    const action = st === "off" ? `<button type="button" class="cta-btn fill-btn compact-btn" data-push="on">Activer sur cet appareil</button>` : st === "on" ? `<button type="button" class="cta-btn btn-ghost compact-btn" data-push="off">Désactiver sur cet appareil</button><button type="button" class="cta-btn btn-ghost compact-btn" data-push="test">Envoyer un test</button>` : "";
    const install = !P.standalone() && P.canInstall() ? `<button type="button" class="cta-btn btn-ghost compact-btn" data-push="install">📲 Installer MOTORAUTO</button>` : "";
    root.innerHTML = `<section class="set-card"><div class="set-ico" aria-hidden="true">${ico}</div><div class="set-main"><h3>${esc(title)}</h3><p class="lap-meta">${esc(text)}</p><div class="set-actions">${action}${install}</div><p class="form-error" id="push-err" role="alert"></p></div></section>
      <section class="set-card col"><h3>Quelles notifications veux-tu recevoir ?</h3><p class="lap-meta">Ça s'applique à la cloche du site <b>et</b> aux notifications sur ton appareil.</p>
        <div class="set-toggles">${P.KINDS.map(([k, l, d]) => `<label class="set-toggle"><span><b>${esc(l)}</b><small>${esc(d)}</small></span><input type="checkbox" data-pref="${k}" ${prefs[k] === false ? "" : "checked"}><i class="set-sw" aria-hidden="true"></i></label>`).join("")}</div>
        <p class="lap-meta">Les messages de modération (grade, sourdine) sont toujours envoyés.</p></section>
      <section class="set-card col"><h3>🌙 Ne pas déranger</h3><p class="lap-meta">Pendant cette plage (heure de Paris), ton appareil reste silencieux. Tu retrouves tout dans la cloche du site.</p>
        <label class="set-toggle"><span><b>Activer</b><small>Aucune notification sur l'appareil pendant la plage</small></span><input type="checkbox" id="dnd-on" ${P.dnd().on ? "checked" : ""}><i class="set-sw" aria-hidden="true"></i></label>
        <div class="dnd-times"><label>De <input type="time" id="dnd-from" value="${P.dnd().from}"></label><label>à <input type="time" id="dnd-to" value="${P.dnd().to}"></label></div></section>
      <section class="set-card col"><h3>⚔️ Invitations de bataille</h3><p class="lap-meta">Quand un pilote te défie, une notification volante apparaît sur tout le site pendant 2 minutes.</p>
        <label class="set-toggle"><span><b>Notification volante</b><small>Sur cet appareil, pour ne pas rater une invitation</small></span><input type="checkbox" id="battle-alert" ${window.MABattleLive && !window.MABattleLive.alertOn() ? "" : "checked"}><i class="set-sw" aria-hidden="true"></i></label></section>`;
  }
  async function pushAction(a) {
    const err = $("push-err"); if (err) err.textContent = "";
    try {
      if (a === "on") { await window.MAPush.enable(C.user); C.toast("Notifications activées sur cet appareil 🔔", "ok"); }
      else if (a === "off") { await window.MAPush.disable(); C.toast("Notifications désactivées sur cet appareil.", "ok"); }
      else if (a === "install") { await window.MAPush.install(); }
      else if (a === "test") { await C.db.collection("users").doc(C.user.uid).collection("notifications").add({ type: "game", fromUid: C.user.uid, from: "MOTORAUTO", text: "Ceci est une notification de test ✅", link: "#/reglages/notifications", read: false, createdAt: C.FieldValue.serverTimestamp() }); C.toast("Test envoyé : il arrive dans quelques secondes.", "ok"); }
    } catch (e) { if (err) err.textContent = e.message; else C.toast(e.message, "err"); }
    renderNotifs();
  }

  // ------------------------------------------------------------------ carte & vie privée
  async function renderMap() {
    const root = $("settings-map"); if (!root) return;
    if (!C.user) { root.innerHTML = `<div class="empty-note">Connecte-toi pour régler ta présence sur la carte.</div>`; return; }
    const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), IC = (p) => `<span class="me-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg></span>`;
    const row = (href, acc, ic, t, s) => `<a class="me-row" href="${href}"${acc ? ` data-open-acc="${acc}"` : ""}>${IC(ic)}<span class="me-label"><b>${T(t)}</b><small>${T(s)}</small></span><i class="me-chev" aria-hidden="true">›</i></a>`;
    root.innerHTML = `<nav class="set-hub" aria-label="${T("Vie privée")}">${row("#/reglages/profil", "set-priv", '<path d="M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>', "Ce que les autres voient", "Garage public, abonnés, présence, e-mails")}${row("#/reglages/profil", "set-data", '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>', "Mes données", "Télécharger une copie de tes données")}${row("#/legal/confidentialite", "", '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/>', "Politique de confidentialité", "Ce que le site enregistre, et pourquoi")}${row("#/reglages/profil", "set-compte", '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', "Supprimer mon compte", "Ton profil et tes contenus sont effacés")}</nav>`;
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    moveTheme();
    ctx.Router.register("settings", {
      guard: async () => { await ctx.authReady; return ctx.user ? undefined : "/"; },
      enter: async (p) => {
        if (p.tab === "notifications") { if (window.MAPush && ctx.user) await window.MAPush.loadPrefs(ctx.user.uid); renderNotifs(); }
        else if (p.tab === "carte") renderMap();
      }
    });
    document.addEventListener("click", (e) => {   // « Vie privée » : ouvre directement le bon menu de la page Compte
      const a = e.target.closest && e.target.closest("[data-open-acc]"); if (!a) return; const k = a.dataset.openAcc;
      setTimeout(() => { const d = document.querySelector(`#page-settings [data-acc="${k}"]`); if (d) { d.open = true; d.scrollIntoView({ block: "start" }); window.scrollBy(0, -90); } }, 350);
    });
    document.addEventListener("click", async (e) => {
      const t = e.target;
      const th = t.closest && t.closest("#theme-btn"); if (th) { e.preventDefault(); e.stopImmediatePropagation(); ctx.Router.go("/reglages/ambiance"); return; }
      if (t.closest && t.closest("#settings-logout-btn")) { e.preventDefault(); const lo = document.getElementById("logout-btn"); if (lo) lo.click(); return; }
      const pa = t.closest && t.closest("[data-push]"); if (pa) { pushAction(pa.dataset.push); return; }
    }, true);
    document.addEventListener("change", async (e) => {
      const id = e.target.id;
      if (id === "battle-alert") { if (window.MABattleLive) window.MABattleLive.setAlert(e.target.checked); C.toast(e.target.checked ? "Alertes de bataille activées." : "Alertes de bataille désactivées.", "ok"); return; }
      if (id === "dnd-on" || id === "dnd-from" || id === "dnd-to") {
        const patch = id === "dnd-on" ? { on: e.target.checked } : id === "dnd-from" ? { from: e.target.value || "22:00" } : { to: e.target.value || "08:00" };
        try { await window.MAPush.setDnd(ctx.user.uid, patch); C.toast("Enregistré.", "ok"); } catch (ex) { C.toast("Enregistrement impossible : " + ex.message, "err"); }
        return;
      }
      const k = e.target.dataset && e.target.dataset.pref; if (!k) return;
      try { await window.MAPush.setPref(ctx.user.uid, k, e.target.checked); C.toast(e.target.checked ? "Notification activée." : "Notification désactivée.", "ok"); }
      catch (ex) { e.target.checked = !e.target.checked; C.toast("Enregistrement impossible : " + ex.message, "err"); }
    });
    document.addEventListener("ma:install-ready", () => { if (ctx.Router.is("settings", { tab: "notifications" })) renderNotifs(); });
  });
})();
