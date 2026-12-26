/**
 * MOTORAUTO — boutique : « Gel de série ». Un gel protège ta série de visites (il s'utilise tout seul le premier jour raté).
 * 1 gel offert chaque mois ; on peut aussi en acheter en cristaux (le prix et le stock maximum viennent du moteur de jeu).
 * Le serveur vérifie tout (stock, cristaux) ; ce fichier ne fait que lire l'état et appeler « buyFreeze ».
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  if (!G || !G.FREEZE_COST) return;
  let C = null, freezes = null, busy = false, loading = false;
  const T = (s) => (window.MAI18n && window.MAI18n.t ? window.MAI18n.t(s) : s);
  const doc = () => (window.MACards && window.MACards.mine && window.MACards.mine()) || null;

  async function loadFreezes() {
    if (loading || !C || !C.user || !window.MAGameAPI) return;
    loading = true;
    try { const r = await window.MAGameAPI.call("touchStreak"); freezes = typeof r.freezes === "number" ? r.freezes : 0; }
    catch (_) { freezes = 0; }
    loading = false; refresh();
  }
  /** état du gel, dessiné par la page Boutique (js/game/shop.js) */
  function state() {
    if (freezes === null) loadFreezes();
    const d = doc(), n = freezes || 0, full = n >= G.FREEZE_MAX;
    return { known: freezes !== null, n, max: G.FREEZE_MAX, cost: G.FREEZE_COST, full, busy, miss: d && !full ? Math.max(0, G.FREEZE_COST - d.dust) : 0 };
  }
  const refresh = () => { if (window.MACards && window.MACards.redraw) window.MACards.redraw(); };
  async function buy() {
    if (busy) return; busy = true; refresh();
    try {
      const r = await window.MAGameAPI.call("buyFreeze");
      freezes = typeof r.freezes === "number" ? r.freezes : freezes;
      if (r.doc && window.MACards.applyDoc) window.MACards.applyDoc(r.doc);
      C.toast("❄ " + T("Gel de série acheté."), "ok");
    } catch (e) { C.toast(e.message, "err"); }
    busy = false; refresh();
  }
  window.MA.register("Freeze", { state });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    document.addEventListener("ma:auth", () => { freezes = null; });
    document.addEventListener("click", (e) => { if (e.target.closest("[data-shop-freeze]")) buy(); });
  });
})();
