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
  // ---- affichage sur le profil public
  async function paint(uid) {
    const bio = document.getElementById("pub-profile-bio"); if (!bio || !uid) return;
    const old = document.getElementById("pub-extra"); if (old) old.remove();
    const d = await get(uid);
    if (document.getElementById("pub-extra") || !(d.dreamCar || d.firstCar || d.city)) return;
    const rows = [["", "Voiture de rêve", d.dreamCar], ["", "Première voiture", d.firstCar], ["", "Ville", d.city]].filter((r) => r[2]);
    const el = document.createElement("dl"); el.id = "pub-extra"; el.className = "pub-extra";
    el.innerHTML = rows.map((r) => `<div><dt>${T(r[1])}</dt><dd>${esc(r[2])}</dd></div>`).join("");
    bio.insertAdjacentElement("afterend", el);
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
