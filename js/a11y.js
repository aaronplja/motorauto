/**
 * MOTORAUTO — accessibilité & fluidité : animations (Complet / Fluide / Réduit), taille du texte, contraste renforcé.
 * Réglages gardés dans le navigateur (localStorage) et appliqués dès le chargement ; choix dans Réglages › Langue et confort (js/settings-look.js).
 */
(function () {
  "use strict";
  const K = "motorauto_a11y";
  const read = () => { try { return JSON.parse(localStorage.getItem(K) || "{}"); } catch (_) { return {}; } };
  const write = (v) => { try { localStorage.setItem(K, JSON.stringify(v)); } catch (_) { /* ignoré */ } };
  const auto = () => {
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return "reduced";
    // « Fluide » par défaut partout : même rendu, mais le flou est allégé pendant le défilement (« Complet » reste choisissable dans Réglages › Langue et confort)
    return "smooth";
  };
  const SIZES = { normal: 100, grand: 112.5, "tres-grand": 125 };
  function apply() {
    const p = read(), de = document.documentElement;
    de.setAttribute("data-anim", p.anim && p.anim !== "auto" ? p.anim : auto());
    de.style.fontSize = (SIZES[p.text] || 100) + "%";
    if (p.contrast) de.setAttribute("data-contrast", "high"); else de.removeAttribute("data-contrast");
  }
  apply();
  // croix : tout bouton dont le texte est un simple « × » reçoit l'icône dessinée (centrée quelle que soit la police)
  (function () {
    const X = "×✕✖✗";
    const fix = (el) => {
      if (!el || el.nodeType !== 1) return;
      const list = el.matches && el.matches("button, [role=button]") ? [el] : [];
      if (el.querySelectorAll) el.querySelectorAll("button, [role=button]").forEach((b) => list.push(b));
      list.forEach((b) => {
        if (b.classList.contains("x-drawn") || b.children.length) return;
        const t = (b.textContent || "").trim();
        if (t.length === 1 && X.indexOf(t) >= 0) { b.classList.add("x-drawn"); if (!b.getAttribute("aria-label") && !b.title) b.setAttribute("aria-label", "Fermer"); }
      });
    };
    let q = [], raf = 0;
    const flush = () => { raf = 0; const l = q; q = []; l.forEach(fix); };
    new MutationObserver((ms) => { ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1) q.push(n); })); if (q.length && !raf) raf = requestAnimationFrame(flush); }).observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener("DOMContentLoaded", () => fix(document.body));
  })();
  window.MAA11y = { apply, get: read, set: (k, v) => { const p = read(); p[k] = v; write(p); apply(); } };
})();
