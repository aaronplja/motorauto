/**
 * MOTORAUTO — couvertures du catalogue : voitures et moteurs, dans le même style que le Magazine des marques (css/components/pages-marques.css, .bm-c).
 *   window.MA.magCard({ href, img, title, sub, brand, text, foot, fav: { id, on }, manage: attribut })
 *   « Gérer » (équipe seulement) ouvre une fenêtre : modifier, photos et suppression pour une voiture, voitures équipées pour un moteur.
 */
(function () {
  "use strict";
  const MA = window.MA, T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), nf = (n) => Number(n || 0).toLocaleString("fr-FR");
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const STAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.700 5.600 6.100.9-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100L3.200 9.500l6.100-.9z"/></svg>';
  const ctx = () => window.MAApp.ctx();
  function magCard(o) {
    const n = String(o.title).length, ini = String(o.brand || "").replace(/[^A-Za-zÀ-ÿ0-9]/g, "").slice(0, 2).toUpperCase();
    return `<article class="bm-c mg"><img src="${esc(o.img || MA.FALLBACK_CAR)}" alt="" loading="lazy" decoding="async" data-fallback="car">
      <span class="bm-top"><b class="${n > 24 ? "xl" : n > 9 ? "long" : ""}" data-no-i18n><a href="${esc(o.href)}">${esc(o.title)}</a></b>${o.sub ? `<small data-no-i18n>${esc(o.sub)}</small>` : ""}</span>
      <span class="bm-bot"><span class="bm-lr">${o.brand ? `<span class="bm-lg" data-brand="${esc(o.brand)}"><i class="brand-dot" aria-hidden="true">${esc(ini)}</i></span>` : ""}${o.manage ? `<button type="button" class="bm-mg" ${o.manage}>${T("Gérer")}</button>` : ""}</span>${o.text ? `<em>${esc(o.text)}</em>` : ""}${o.foot ? `<small data-no-i18n>${esc(o.foot)}</small>` : ""}</span>
      ${o.fav ? `<button type="button" class="bm-fv${o.fav.on ? " on" : ""}" data-action="toggle-fav" data-id="${esc(o.fav.id)}" aria-label="${T("Favori")}" title="${T("Favori")}" aria-pressed="${!!o.fav.on}">${STAR}</button>` : ""}</article>`;
  }
  const row = (attr, t, cls) => `<button type="button" class="mgp-b${cls || ""}" ${attr}>${t}<i aria-hidden="true">›</i></button>`;
  function manageCar(id) {
    const c = ctx().carsById.get(id); if (!c) return; const d = `data-id="${esc(id)}"`, A = (a, t, k) => row(`data-action="${a}" ${d}`, T(t), k);
    pop(c.brand + " " + c.model, A("edit-car", "Modifier la fiche") + A("quick-photo", "Ajouter une photo") + A("quick-photo-url", "Ajouter une photo par lien") + A("delete-car", "Supprimer", " bad"));
  }
  function manageEngine(key) {
    const it = window.MAEngines.find(key); if (!it) return; const cars = Array.from(new Map(it.cars.map((x) => [x.car.id, x.car])).values());
    const w = pop(it.label, row("data-mg-add", T("Ajouter ce moteur à une voiture")), `<h3>${T("Modifier une voiture équipée")}</h3>${cars.map((c) => row(`data-action="edit-car" data-id="${esc(c.id)}"`, `<span data-no-i18n>${esc(c.brand + " " + c.model)}</span>`)).join("")}`);
    w.querySelector("[data-mg-add]").addEventListener("click", () => window.MAEngines.openAdd(it));
  }
  function pop(title, a, b) {
    const w = window.MAShop.pop(T("Gérer"), `<h2 data-no-i18n>${esc(title)}</h2><div class="mgp">${a}${b || ""}</div>`, "mgp-pop");
    w.addEventListener("click", (e) => { if (e.target.closest(".mgp-b")) setTimeout(() => w.close(), 0); }); return w;   // le bouton agit d'abord (js/app.js), puis la fenêtre se ferme
  }
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-mg-car], [data-mg-eng]"); if (!b) return; e.preventDefault(); if (b.dataset.mgCar) manageCar(b.dataset.mgCar); else manageEngine(b.dataset.mgEng); });
  MA.magCard = magCard; MA.magFoot = (s) => [s.power ? nf(s.power) + " " + T("ch") : "", s.zero ? String(s.zero).replace(".", ",") + " s" : ""].filter(Boolean).join(" · ");
})();
