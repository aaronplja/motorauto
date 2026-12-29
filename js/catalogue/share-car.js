/**
 * MOTORAUTO — envoyer une fiche ou une carte dans le chat : même fenêtre que pour les posts et les packs (js/social/share-sheet.js).
 * Le message contient carId / carName / carImage (et cardRarity pour une carte) ; le chat l'affiche comme une carte cliquable.
 *   MAShareCar.open(id)  fiche   ·   MAShareCar.open(id, { card, rarity })  carte
 */
(function () {
  "use strict";
  let C = null;
  function open(id, o) {
    if (!C.requireLogin()) return;
    const card = o && o.card, car = card || C.carsById.get(id); if (!car) return;
    const m = String(car.model || ""), b = String(car.brand || ""), name = m.toLowerCase().startsWith(b.toLowerCase() + " ") ? m : (b + " " + m).trim();
    window.MAShareSheet.open({ kind: "car", card: !!card, id: car.id, name, img: car.image || "", sub: card ? o.rarity : [car.stats && car.stats.power ? car.stats.power + " ch" : "", car.years].filter(Boolean).join(" · "),
      msg: Object.assign({ carId: car.id, carName: name.slice(0, 120), carImage: String(car.image || "").slice(0, 500) }, card ? { cardRarity: String(o.rarity || "Carte").slice(0, 30) } : {}) });
  }
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-action=share-car-chat]"); if (b) open(b.dataset.id); });
  window.MAShareCar = { open };
  (window.MAModules = window.MAModules || []).push(function (ctx) { C = ctx; });
})();
