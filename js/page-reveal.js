/**
 * MOTORAUTO — apparition échelonnée du contenu à chaque changement de page.
 * Au moment du changement, les blocs déjà présents reçoivent une classe (rv1 : sections, rv2 : cartes) et un délai ;
 * ce que le réseau ajoute ensuite n'est pas animé, ce qui évite tout clignotement.
 */
(function () {
  "use strict";
  const SKIP = /overlay|sheet|modal|skip-link/i;
  let last = "", goT = 0;
  const tag = (el, cls, i, base, step) => {
    if (el.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE)$/.test(el.tagName) || el.hidden || (SKIP.test(el.className || "") && !/page-wrap|vehicle-sheet/.test(el.className))) return false;
    el.classList.add(cls); el.style.setProperty("--rvd", (base + Math.min(i, 5) * step) + "ms"); return true;
  };
  document.addEventListener("ma:route", (ev) => {
    const pg = document.querySelector(".page.page-on");
    if (!pg || pg.id === "page-chat") return;
    // écran = bloc + onglet + fiche : Cartes, Boutique, Plus… partagent le même bloc mais sont bien des écrans différents ; un simple filtre dans l'adresse n'en est pas un
    const p = (ev.detail && ev.detail.params) || {}, key = [pg.id, p.tab, p.id, p.key, p.uid].join("|");
    if (key === last) return;
    last = key;
    if (pg.id === "public-profile-modal") return;                // profil : ses blocs arrivent du réseau, voir js/social/profile-reveal.js
    pg.querySelectorAll(".rv1, .rv2").forEach((e) => e.classList.remove("rv1", "rv2"));
    // un bloc déjà à l'écran (Cartes ↔ Boutique ↔ Plus) ne rejoue pas son animation tout seul : on la coupe, on force un calcul, on la rend
    const panels = pg.querySelectorAll(".tab-panel:not([hidden])"); panels.forEach((e) => { e.style.animation = "none"; }); pg.classList.remove("rv-go");
    void pg.offsetWidth;
    panels.forEach((e) => { e.style.animation = ""; }); pg.classList.add("rv-go"); clearTimeout(goT); goT = setTimeout(() => pg.classList.remove("rv-go"), 1000);   // rv-go : cascade des tuiles, à l'arrivée seulement
    let i = 0;
    Array.prototype.forEach.call(pg.children, (c) => {
      if (!tag(c, "rv1", i, 40, 60)) return;
      i++; let j = 0;
      Array.prototype.forEach.call(c.children, (g) => { if (j < 8 && tag(g, "rv2", j, 110, 50)) j++; });
    });
  });

  // ------------------------------------------------------------------ changements dans la page : onglets, filtres, vue grille / grande, pages de résultats
  const calm = () => document.documentElement.dataset.anim === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** le contenu qui vient de changer remonte en douceur */
  function rise(list) {
    if (calm()) return;
    Array.from(list).filter((e) => e && e.animate && e.offsetWidth).slice(0, 8).forEach((e, i) => e.animate([{ opacity: 0, transform: "translate3d(0, 12px, 0)" }, { opacity: 1, transform: "none" }], { duration: 340, delay: i * 40, easing: "cubic-bezier(.22, .9, .3, 1)", fill: "backwards" }));
  }
  const all = (sel) => document.querySelectorAll(".page.page-on " + sel);
  /** [bouton touché, blocs à faire remonter] ; « button » : chaque page porte aussi data-page, sinon tout clic dans le catalogue refaisait apparaître la grille */
  const VIEWS = [
    ["[data-fx-k], [data-fx-view], button[data-page], button[data-gpage], .pagination-bar button", () => all(":is(#vehicles-grid, #tcg-grid, .x-grid)")],
    ["[data-x-tab]", () => all("#x-body")], ["[data-x-box]", () => all("#x-body .x-rows")],
    [".qz-tabs button", () => all("#quizgame-root > :not(.qz-tabs)")], ["[data-fz-tab]", () => all(".fz2 .bq-s:nth-child(n+2)")],
    ["[data-bq-kind]", () => all(".bq-grid")], ["[data-rar-pick], [data-rar-back], [data-akind]", () => all("#cg-mine")], ["[data-cr]", () => all("#club-rankbox .cl-card")]
  ];
  document.addEventListener("click", (e) => {
    const t = e.target && e.target.closest ? e.target : null; if (!t) return;
    const v = VIEWS.find((x) => t.closest(x[0])), b = v && t.closest(v[0]);
    if (!b || !b.closest(".page.page-on") || b.disabled || b.getAttribute("aria-selected") === "true" || b.getAttribute("aria-pressed") === "true") return;   // déjà choisi : rien ne change
    requestAnimationFrame(() => rise(v[1]()));
  }, true);
})();
