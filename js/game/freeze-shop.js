/**
 * MOTORAUTO — boutique : « Gel de série ». Un gel protège ta série de visites (il s'utilise tout seul le premier jour raté).
 * 1 gel offert chaque mois ; on peut aussi en acheter en cristaux (le prix et le stock maximum viennent du moteur de jeu).
 * Le serveur vérifie tout (stock, cristaux) ; ce fichier ne fait qu'afficher et appeler « buyFreeze ».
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
  function html() {
    if (freezes === null) loadFreezes();
    const known = freezes !== null, d = doc(), n = freezes || 0, full = n >= G.FREEZE_MAX, lack = !!d && d.dust < G.FREEZE_COST && !full;
    return `<section class="cg-block cg-freeze" id="shop-freeze" aria-label="${T("Gel de série")}">
      <header class="cg-bh"><h3>❄️ ${T("Gel de série")}</h3><span class="cg-sub">${T("1 gel offert chaque mois")}</span></header>
      <div class="ssn-freeze"><span class="ssn-ice" aria-hidden="true">❄</span><div><b>${known ? n : "…"} / ${G.FREEZE_MAX} ${T("en stock")}</b>
        <small>${T("Un gel protège ta série de visites : il s'utilise tout seul le premier jour raté.")}</small></div>
        <button type="button" class="cta-btn btn-ghost${lack ? " lack" : ""}" data-shop-freeze ${full || busy || !known ? "disabled" : ""}>${full ? T("Stock plein") : T("Acheter") + " · " + G.FREEZE_COST + " " + T("cristaux")}</button></div></section>`;
  }
  /** met à jour le bloc déjà affiché (le bloc lui-même est écrit par la boutique, dans cards.js) */
  function refresh() {
    const cur = document.getElementById("shop-freeze"); if (!cur) return;
    if (!C || !C.user) { cur.remove(); return; }
    cur.outerHTML = html();
  }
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
  window.MA.register("Freeze", { html });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    document.addEventListener("ma:auth", () => { freezes = null; });
    document.addEventListener("click", (e) => { if (e.target.closest("[data-shop-freeze]")) buy(); });
  });
})();
