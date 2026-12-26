/**
 * MOTORAUTO — ce que l'administration laisse dans les pages publiques : journal des actions, sourdine depuis un profil, compteur de vues des fiches.
 *   car_views/{carId}   { n }                          (compteur +1)
 *   mutes/{uid}         { untilMs, perma, reason, by, byName, createdAt }
 *   admin_log/{auto}    { by, byName, action, target, targetName, detail, createdAt }
 * Les écrans d'administration sont dans js/admin/bo-*.js (chargés à la demande).
 */
(function () {
  "use strict";
  let C = null;
  const SS = { get: (k) => { try { return sessionStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (_) { /* ignoré */ } } };
  // cache court des grosses lectures de l'admin (pilotes, chronos, catalogue) : évite de les relire à chaque écran
  const _cache = new Map();
  window.MAAdminCache = {
    get(key, fn, ttl) {
      const hit = _cache.get(key), t = Date.now();
      if (hit && t - hit.at < (ttl || 90000)) return hit.p;
      const p = Promise.resolve().then(fn); _cache.set(key, { at: t, p });
      p.catch(() => _cache.delete(key));
      return p;
    },
    clear() { _cache.clear(); }
  };

  // ---------------------------------------------------------------- journal
  window.MALog = {
    async log(action, o) {
      if (!C || !C.user || !C.isAdmin) return;
      o = o || {};
      try {
        await C.db.collection("admin_log").add({
          by: C.user.uid, byName: C.pilotName().slice(0, 40), action: String(action).slice(0, 40),
          target: String(o.target || "").slice(0, 120), targetName: String(o.targetName || "").slice(0, 80), detail: String(o.detail || "").slice(0, 200),
          createdAt: C.FieldValue.serverTimestamp()
        });
      } catch (e) { console.warn("Journal : écriture impossible :", e.message); }
    }
  };

  // ---------------------------------------------------------------- compteur de vues
  function countCarView(car) {
    const k = "ma_view_" + car.id;
    if (SS.get(k)) return;
    SS.set(k, "1");
    C.db.collection("car_views").doc(car.id).set({ n: C.FieldValue.increment(1) }, { merge: true }).catch(() => {});
  }

  // ---------------------------------------------------------------- sourdine
  let muteTarget = null;
  function openMute(uid, name) {
    muteTarget = { uid, name };
    document.getElementById("mute-who").textContent = "Pilote : " + name;
    document.getElementById("mute-reason").value = "";
    C.openModal(document.getElementById("mute-modal"));
  }
  const DUR = { "1h": 3600e3, "24h": 86400e3, "7d": 7 * 86400e3, "30d": 30 * 86400e3 };
  async function submitMute(e) {
    e.preventDefault();
    if (!C.isAdmin || !muteTarget) return;
    const d = document.getElementById("mute-dur").value, reason = document.getElementById("mute-reason").value.trim().slice(0, 140);
    const perma = d === "perma";
    try {
      await C.db.collection("mutes").doc(muteTarget.uid).set({
        untilMs: perma ? 4102444800000 : Date.now() + DUR[d], perma, reason, by: C.user.uid, byName: C.pilotName().slice(0, 40), createdAt: C.FieldValue.serverTimestamp()
      });
      window.MALog.log("mute", { target: muteTarget.uid, targetName: muteTarget.name, detail: (perma ? "définitive" : d) + (reason ? " — " + reason : "") });
      C.MA.notif.send(muteTarget.uid, { type: "mute", from: "MOTORAUTO", text: "Tu as été mis en sourdine" + (reason ? " : " + reason : "."), link: "index.html" });
      C.toast(muteTarget.name + " est en sourdine.", "ok");
      C.closeModal(document.getElementById("mute-modal"));
    } catch (err) { C.toast("Sourdine impossible : " + err.message + " (règles Firestore publiées ?)", "err"); }
  }
  function decorateProfile(uid) {
    const host = document.getElementById("pub-src");   // affiché dans le menu « ⋯ » du profil
    if (!host) return;
    let b = document.getElementById("pub-mute-btn");
    const show = C.isAdmin && C.user && uid !== C.user.uid && !C.MA.admins.has(uid);
    if (!show) { if (b) b.hidden = true; return; }
    if (!b) { b = document.createElement("button"); b.type = "button"; b.id = "pub-mute-btn"; b.className = "cta-btn btn-ghost compact-btn mute-btn"; b.textContent = "Mettre en sourdine"; host.appendChild(b); b.addEventListener("click", () => openMute(b.dataset.uid, b.dataset.name)); }
    b.hidden = false; b.dataset.uid = uid;
    b.dataset.name = (document.getElementById("pub-profile-name").textContent || "Pilote").trim();
  }

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    document.addEventListener("ma:car-rendered", (e) => countCarView(e.detail.car));
    // accès à l'administration depuis le garage (le bouton de l'en-tête est masqué sur petit écran)
    document.addEventListener("ma:auth", (e) => {
      const host = document.querySelector("#garage-modal .page-head-actions");
      if (!host) return;
      let a = document.getElementById("garage-admin-link");
      if (e.detail.isAdmin && !a) { a = document.createElement("a"); a.id = "garage-admin-link"; a.className = "cta-btn btn-ghost compact-btn"; a.href = "#/admin"; a.textContent = "🛡 Administration"; host.prepend(a); }
      else if (!e.detail.isAdmin && a) a.remove();
    });
    ctx.Router.register("pilot", { enter: (p) => { setTimeout(() => decorateProfile(p.uid), 400); } });
    document.addEventListener("click", (e) => {
      const t = e.target.closest("[data-mod]");
      if (!t) return;
      e.stopPropagation();
      if (t.dataset.mod === "mute") openMute(t.dataset.uid, t.dataset.name);
    }, true);
    document.getElementById("mute-form").addEventListener("submit", submitMute);
  });
})();
