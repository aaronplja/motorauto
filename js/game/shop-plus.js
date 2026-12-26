/**
 * MOTORAUTO — carte du jour offerte (une COMMUNE gratuite par jour) : état, demande au serveur et fenêtre de révélation.
 * Le serveur vérifie tout. L'affichage dans la Boutique est fait par js/game/shop.js.
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  if (!G) return;
  let C = null, busy = false;
  const M = () => window.MACards, T = (s) => (window.MAI18n && window.MAI18n.t ? window.MAI18n.t(s) : s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /** la carte offerte aujourd'hui : on la retrouve dans l'historique (entrée « gift » datée d'aujourd'hui) */
  function todayGiftId(doc) {
    const today = G.dayKey(), h = doc.hist || {}; let best = "", bt = 0;
    Object.keys(h).forEach((id) => (h[id].e || []).forEach((x) => { if (x && x[1] === "gift" && x[0] > bt && G.dayKey(x[0]) === today) { bt = x[0]; best = id; } }));
    return best;
  }
  /** état de la carte offerte, dessiné par la page Boutique (js/game/shop.js) */
  function state(doc) { const done = doc.dcDay === G.dayKey(); return { done, busy, id: done ? todayGiftId(doc) : "" }; }
  /** fenêtre au centre de l'écran (jamais en plein écran) : la carte obtenue, offerte ou achetée */
  function reveal(r, bought) {
    const c = r.card || {}, car = M().cardObj(c.id); if (!car) return false;
    const old = document.querySelector(".dc-pop"); if (old) old.remove();
    const back = document.activeElement, o = document.createElement("div"); o.className = "dc-pop";
    o.innerHTML = `<div class="dc-win" role="dialog" aria-modal="true" aria-labelledby="dc-t"><button type="button" class="dc-x" data-x aria-label="${T("Fermer")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>
      <h2 id="dc-t">${T(bought ? "Carte du jour achetée !" : "Ta carte du jour")}</h2><div class="dc-card">${M().cardHtml(car, { owned: true, count: 1, lv: 1 })}</div>
      <p class="dc-n">${esc(car.brand + " " + String(car.model).replace(/\s*\(.*$/, ""))}</p>
      <p class="dc-s">${bought || c.fresh ? T("Nouvelle dans ta collection !") : T("Déjà possédée : +") + (Number(c.dust) || 0) + " " + T("cristaux")}</p>
      <button type="button" class="cta-btn fill-btn" data-x>${T("Super")}</button></div>`;
    document.body.appendChild(o);
    const close = () => { o.remove(); document.removeEventListener("keydown", k, true); if (back && back.isConnected && back.focus) back.focus(); };
    const k = (e) => {
      if (e.key === "Escape") { e.stopPropagation(); close(); }
      else if (e.key === "Tab") { const f = o.querySelectorAll("button[data-x]"), n = document.activeElement === f[0] ? 1 : 0; e.preventDefault(); f[n].focus(); }
    };
    document.addEventListener("keydown", k, true);
    o.addEventListener("click", (e) => { e.stopPropagation(); if (e.target === o || e.target.closest("[data-x]")) close(); });   // toucher la carte n'ouvre rien d'autre derrière
    o.querySelector(".cta-btn[data-x]").focus({ preventScroll: true });
    return true;
  }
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
