/**
 * MOTORAUTO — profil enrichi : voiture de rêve, première voiture, ville.
 *   profile_extra/{uid} { dreamCar, firstCar, city, updatedAt }  — lisible par tous, modifiable par son propriétaire.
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
  const ICO = { dream: ico('<path d="M12 3.500l2.600 5.300 5.900.900-4.200 4.100 1 5.800L12 16.900l-5.300 2.700 1-5.800L3.500 9.700l5.900-.900z"/>'), first: ico('<circle cx="8" cy="15.500" r="4.500"/><path d="M11.300 12.200L20 3.500M16.500 7l3 3"/>'), city: ico('<path d="M12 21s7-6.300 7-11.500a7 7 0 0 0-14 0C5 14.700 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>') };
  // ---- affichage sur le profil public
  async function paint(uid) {
    const box = document.getElementById("pub-facts"); if (!box || !uid) return;
    const wipe = () => box.querySelectorAll("[data-x]").forEach((n) => n.remove()), my = box.dataset.uid = uid; wipe();
    const d = await get(uid); if (box.dataset.uid !== my) return; wipe();
    [["dream", "Voiture de rêve", d.dreamCar], ["first", "Première voiture", d.firstCar], ["city", "Ville", d.city]].filter((r) => r[2])
      .forEach((r) => box.insertAdjacentHTML("beforeend", `<div data-x><dt>${ICO[r[0]]}<span>${T(r[1])}</span></dt><dd data-no-i18n>${esc(r[2])}</dd></div>`));
  }
  // ---- édition : Réglages › Profil (js/settings-me.js)
  async function save(x) {
    const v = { dreamCar: clean(x.dreamCar), firstCar: clean(x.firstCar), city: clean(x.city) };
    await C.db.collection("profile_extra").doc(C.user.uid).set(Object.assign({}, v, { updatedAt: C.FieldValue.serverTimestamp() }));
    mine = v; cache.set(C.user.uid, v);
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    const load = async () => { if (C.user) { mine = Object.assign({ dreamCar: "", firstCar: "", city: "" }, await get(C.user.uid)); } else { mine = { dreamCar: "", firstCar: "", city: "" }; } };
    Promise.resolve(C.authReady).then(load); document.addEventListener("ma:auth", () => { cache.clear(); load(); });
    C.Router.register("pilot", { enter: (p) => { paint(p.uid); } });
    document.addEventListener("ma:profile-ready", (e) => paint(e.detail.uid));
  });
  window.MAProfileExtra = { get, mine: () => mine, save };
})();
