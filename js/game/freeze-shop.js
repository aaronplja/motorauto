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
    loading = false; inject();
  }
  function html() {
    const d = doc(), n = freezes || 0, full = n >= G.FREEZE_MAX, lack = !!d && d.dust < G.FREEZE_COST && !full;
    return `<section class="cg-block cg-freeze" id="shop-freeze" data-sig="${n}:${d ? d.dust : 0}:${busy ? 1 : 0}" aria-label="${T("Gel de série")}">
      <header class="cg-bh"><h3>❄️ ${T("Gel de série")}</h3><span class="cg-sub">${T("1 gel offert chaque mois")}</span></header>
      <div class="ssn-freeze"><span class="ssn-ice" aria-hidden="true">❄</span><div><b>${n} / ${G.FREEZE_MAX} ${T("en stock")}</b>
        <small>${T("Un gel protège ta série de visites : il s'utilise tout seul le premier jour raté.")}</small></div>
        <button type="button" class="cta-btn btn-ghost${lack ? " lack" : ""}" data-shop-freeze ${full || busy ? "disabled" : ""}>${full ? T("Stock plein") : T("Acheter") + " · " + G.FREEZE_COST + " " + T("cristaux")}</button></div></section>`;
  }
  function inject() {
    if (!C || !C.user || freezes === null) return;
    const root = document.getElementById("cards-root"); if (!root) return;
    const anchor = root.querySelector("#shop-themed") || root.querySelector('details[data-acc="packs"]'); if (!anchor) return;
    const cur = root.querySelector("#shop-freeze"), h = html();
    if (cur) { const sig = /data-sig="([^"]*)"/.exec(h)[1]; if (cur.dataset.sig === sig) return; cur.outerHTML = h; return; }
    anchor.insertAdjacentHTML("beforebegin", h);
  }
  async function buy() {
    if (busy) return; busy = true; inject();
    try {
      const r = await window.MAGameAPI.call("buyFreeze");
      freezes = typeof r.freezes === "number" ? r.freezes : freezes;
      if (r.doc && window.MACards.applyDoc) window.MACards.applyDoc(r.doc);
      C.toast("❄ " + T("Gel de série acheté."), "ok");
    } catch (e) { C.toast(e.message, "err"); }
    busy = false; inject();
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    let q = 0;
    new MutationObserver(() => { if (q) return; q = requestAnimationFrame(() => { q = 0; if (!document.getElementById("shop-freeze") && document.querySelector('#cards-root details[data-acc="packs"]')) { if (freezes === null) loadFreezes(); else inject(); } else inject(); }); }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener("ma:auth", () => { freezes = null; });
    document.addEventListener("click", (e) => { if (e.target.closest("[data-shop-freeze]")) buy(); });
  });
})();
