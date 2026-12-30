/**
 * MOTORAUTO — profil enrichi : voiture de rêve, première voiture, ville.
 *   profile_extra/{uid} { dreamCar, firstCar, city, c1, c2, cd, cb (couleurs de la page : js/social/page-color.js), updatedAt }  — lisible par tous, modifiable par son propriétaire.
 * - Édition : « Mes passions » dans Réglages › Profil et dans « Personnaliser le profil ».
 * - Affichage : sous la bio du profil public de chaque pilote. La « voiture de rêve » apparaît aussi sur « Ma carte pilote ».
 */
(function () {
  "use strict";
  let C = null, mine = { dreamCar: "", firstCar: "", city: "" };
  const T = (s) => (window.MAI18n && window.MAI18n.t ? window.MAI18n.t(s) : s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clean = (s) => String(s || "").replace(/\s+/g, " ").trim().slice(0, 60);
  const cache = new Map();
  async function get(uid) {
    if (cache.has(uid)) return cache.get(uid);
    let d = {}; try { const s = await C.db.collection("profile_extra").doc(uid).get(); d = s.exists ? s.data() : {}; } catch (_) { d = {}; }
    cache.set(uid, d); return d;
  }
  const ico = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICO = { dream: ico('<path d="M12 3.500l2.600 5.300 5.900.900-4.200 4.100 1 5.800L12 16.900l-5.300 2.700 1-5.800L3.500 9.700l5.900-.900z"/>'), first: ico('<circle cx="8" cy="15.500" r="4.500"/><path d="M11.300 12.200L20 3.500M16.500 7l3 3"/>') };
  // ---- affichage sur le profil public
  async function paint(uid) {
    const box = document.getElementById("pub-facts"); if (!box || !uid) return;
    const wipe = () => box.querySelectorAll("[data-x]").forEach((n) => n.remove()), my = box.dataset.uid = uid, city = document.getElementById("pub-city"); wipe(); if (city) city.hidden = true;
    const d = await get(uid); colors(uid); if (box.dataset.uid !== my) return; wipe(); if (city) { city.textContent = d.city || ""; city.hidden = !d.city; }
    [["dream", "Voiture de rêve", d.dreamCar], ["first", "Première voiture", d.firstCar]].filter((r) => r[2])
      .forEach((r) => box.insertAdjacentHTML("beforeend", `<div data-x><dt>${ICO[r[0]]}<span>${T(r[1])}</span></dt><dd data-no-i18n>${esc(r[2])}</dd></div>`));
  }
  // ---- couleurs choisies par le pilote pour sa page, visibles par tous
  const color = (uid) => { const d = cache.get(uid); return d && d.c1 ? { a: d.c1, b: d.c2 || "", dir: d.cd == null ? 125 : d.cd, ban: d.cb === true } : null; };
  function colors(uid) { const p = document.getElementById("public-profile-modal"), k = color(uid); if (!p || !p.classList.contains("page-on") || p.dataset.puid !== uid) return; p.classList.toggle("pgrad", !!(k && k.ban)); if (window.MAFicheMag) window.MAFicheMag.retint(); }
  /** o : { a, b, dir, ban } ou null pour revenir aux couleurs de la bannière */
  async function saveColor(o) {
    const v = { c1: o ? o.a : "", c2: o ? o.b || "" : "", cd: o ? Number(o.dir) || 0 : 125, cb: !!(o && o.ban) };
    await C.db.collection("profile_extra").doc(C.user.uid).set(Object.assign({}, v, { updatedAt: C.FieldValue.serverTimestamp() }), { merge: true });
    mine = Object.assign({}, mine, v); cache.set(C.user.uid, mine); colors(C.user.uid);
  }
  // ---- édition : Réglages › Profil (js/settings-me.js)
  async function save(x) {
    const v = { dreamCar: clean(x.dreamCar), firstCar: clean(x.firstCar), city: clean(x.city) };
    await C.db.collection("profile_extra").doc(C.user.uid).set(Object.assign({}, v, { updatedAt: C.FieldValue.serverTimestamp() }), { merge: true });
    mine = Object.assign({}, mine, v); cache.set(C.user.uid, mine);
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    const load = async () => { if (C.user) { mine = Object.assign({ dreamCar: "", firstCar: "", city: "" }, await get(C.user.uid)); } else { mine = { dreamCar: "", firstCar: "", city: "" }; } };
    Promise.resolve(C.authReady).then(load); document.addEventListener("ma:auth", () => { cache.clear(); load(); });
    C.Router.register("pilot", { enter: (p) => { paint(p.uid); } });
    document.addEventListener("ma:profile-ready", (e) => paint(e.detail.uid));
  });
  window.MAProfileExtra = { get, color, saveColor, ready: (uid) => cache.has(uid), mine: () => mine, save };
})();
