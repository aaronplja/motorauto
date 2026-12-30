/**
 * MOTORAUTO — met en pause les animations sans fin qui ne sont pas à l'écran (batterie et fluidité).
 * Après chaque changement de page, on relève les éléments dont une animation tourne sans fin ; la classe « an-off » les arrête tant qu'ils sont hors de vue.
 */
(function () {
  "use strict";
  if (!("IntersectionObserver" in window) || !document.getAnimations) return;
  const seen = new WeakSet(), io = new IntersectionObserver((l) => l.forEach((e) => { if (e.target.isConnected) e.target.classList.toggle("an-off", !e.isIntersecting); else io.unobserve(e.target); }), { rootMargin: "120px" });
  let t = 0;
  function look() {
    document.getAnimations().forEach((a) => {
      const f = a.effect, el = f && f.target; if (!el || seen.has(el) || !(a instanceof CSSAnimation) || f.getTiming().iterations !== Infinity) return;
      if (el.closest(".app-header, .mobile-touch-bar, #boot-splash")) return;   // les barres ne sont jamais touchées
      seen.add(el); io.observe(el);
    });
  }
  const soon = () => { clearTimeout(t); t = setTimeout(look, 1500); };
  document.addEventListener("ma:route", soon); document.addEventListener("ma:auth", soon); window.addEventListener("scroll", soon, { passive: true });
})();
