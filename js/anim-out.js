/**
 * MOTORAUTO — animation de fermeture. Beaucoup de fenêtres sont retirées de la page d'un coup (element.remove()) : elles disparaissaient sans transition.
 * Ici, une copie inerte de la fenêtre retirée est jouée en sortie (fondu, la feuille redescend) puis effacée. Le code qui ferme n'a rien à faire.
 * Les fenêtres qui ont déjà leur propre sortie (classe « on » retirée avant) sont laissées tranquilles.
 */
(function () {
  "use strict";
  const SEL = '[role="dialog"], [role="alertdialog"], .ac-sheet, .pe-layer, .sty, .fz-overlay, .duel-sheet, .nudge, .ma-confirm, .dc-pop', OWN = ".guide-ov, .tcg-overlay, .me-layer, #spotlight, #report-sheet";
  const calm = () => document.documentElement.dataset.anim === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!window.MutationObserver || !Element.prototype.animate) return;
  function leave(n) {
    const g = n.cloneNode(true); g.classList.add("ma-ghost"); g.inert = true; g.setAttribute("aria-hidden", "true"); g.removeAttribute("role"); g.removeAttribute("id");
    g.querySelectorAll("[id]").forEach((e) => e.removeAttribute("id")); g.querySelectorAll("video, audio, iframe, script").forEach((e) => e.remove());
    document.body.appendChild(g);
    const box = g.querySelector(".pe-sheet, .ac-card, .ma-confirm-box, .dc-win, .sty-card") || (g.matches(".nudge") ? g : null), ease = "cubic-bezier(.4, 0, 1, 1)";
    if (box && box !== g) box.animate([{ transform: "none" }, { transform: g.matches(".pe-layer") && innerWidth < 720 ? "translateY(100%)" : "translateY(14px) scale(.96)" }], { duration: 210, easing: ease, fill: "forwards" });
    const a = g.animate(g === box ? [{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 26px" }] : [{ opacity: 1 }, { opacity: 0 }], { duration: 210, easing: ease, fill: "forwards" }), end = () => g.remove();
    a.onfinish = end; a.oncancel = end; setTimeout(end, 600);
  }
  function start() {
    new MutationObserver((ms) => {
      if (calm() || document.hidden) return; const added = [], gone = [];
      ms.forEach((m) => { m.addedNodes.forEach((n) => added.push(n)); m.removedNodes.forEach((n) => { if (n.nodeType === 1 && !n.isConnected) gone.push(n); }); });
      gone.forEach((n) => {
        if (n.classList.contains("ma-ghost") || !n.matches(SEL) || n.hidden || (n.matches(OWN) && !n.classList.contains("on"))) return;
        const k = n.classList[0]; if (k && added.some((x) => x.nodeType === 1 && x.classList.contains(k) && !x.classList.contains("ma-ghost"))) return;   // remplacée aussitôt par une autre : pas de double fondu
        leave(n);
      });
    }).observe(document.body, { childList: true });
  }
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();
