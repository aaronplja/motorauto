/**
 * MOTORAUTO — carte du jour offerte (une COMMUNE gratuite par jour) : état, demande au serveur et révélation.
 * Le serveur vérifie tout. L'affichage dans la Boutique est fait par js/game/shop.js.
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  if (!G) return;
  let C = null, busy = false;
  const M = () => window.MACards;

  /** la carte offerte aujourd'hui : on la retrouve dans l'historique (entrée « gift » datée d'aujourd'hui) */
  function todayGiftId(doc) {
    const today = G.dayKey(), h = doc.hist || {}; let best = "", bt = 0;
    Object.keys(h).forEach((id) => (h[id].e || []).forEach((x) => { if (x && x[1] === "gift" && x[0] > bt && G.dayKey(x[0]) === today) { bt = x[0]; best = id; } }));
    return best;
  }
  /** état de la carte offerte, dessiné par la page Boutique (js/game/shop.js) */
  function state(doc) { const done = doc.dcDay === G.dayKey(); return { done, busy, id: done ? todayGiftId(doc) : "" }; }
  /** la carte obtenue, offerte ou achetée : même mise en scène qu'un pack (js/game/cards.js) */
  const reveal = (r, bought) => { const c = r.card || {}; return M().unveil({ id: c.id, fresh: bought || c.fresh, dust: c.dust, title: "Carte du jour" }); };
  window.MADayCard = { state, bought: (id) => reveal({ card: { id } }, true) };
  async function claim() {
    if (busy || !C.requireLogin()) return;
    busy = true;
    try { const r = await window.MAGameAPI.call("claimDayCard"); M().applyDoc(r.doc); reveal(r); }
    catch (e) { C.toast(e.message || "Impossible de récupérer la carte.", "err"); }
    finally { busy = false; if (M().redraw) M().redraw(); }
  }
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("[data-daycard]")) { e.preventDefault(); claim(); } });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
  });
})();
