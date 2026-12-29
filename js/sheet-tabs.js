/**
 * MOTORAUTO — onglets en pastilles : une rangée de pastilles, une seule partie affichée à la fois.
 *   • MA.panels(clé, [[id, libellé, html], …]) : balisage des onglets (page d'une marque) ; la partie choisie est retenue par clé pendant la visite ;
 *   • fiche voiture : les sections (Histoire, Palmarès, Moteurs, Rivales, Avis…) sont regroupées après le rendu et se lisent à la suite.
 * Le doigt passe d'une partie à l'autre en glissant (js/sheet-swipe.js).
 */
(function () {
  "use strict";
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const T = (s) => (window.MAI18n && window.MAI18n.t ? window.MAI18n.t(s) : s);
  const last = {};
  const bar = (key, list, on) => `<div class="fx-quick pn-b" role="tablist" data-no-swipe data-pn-key="${esc(key)}">${list.map((x) => `<button type="button" class="fx-chip${x[0] === on ? " on" : ""}" role="tab" id="pn-${esc(key)}-${esc(x[0])}" data-sheet-tab="${esc(x[0])}" aria-selected="${x[0] === on}">${esc(T(x[1]))}</button>`).join("")}</div>`;
  const first = (key, list) => (list.some((x) => x[0] === last[key]) ? last[key] : list[0][0]);
  function panels(key, list) {
    const l = list.filter((x) => x && x[2]); if (!l.length) return ""; const on = first(key, l);
    return `<div class="pn">${bar(key, l, on)}${l.map((x) => `<section class="pn-p" role="tabpanel" aria-labelledby="pn-${esc(key)}-${esc(x[0])}" data-pn="${esc(x[0])}"${x[0] === on ? "" : " hidden"}>${x[2]}</section>`).join("")}</div>`;
  }
  if (window.MA) window.MA.panels = panels;
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(".pn-b [data-sheet-tab]"); if (!b) return;
    const root = b.closest(".pn"), id = b.dataset.sheetTab; last[b.parentNode.dataset.pnKey] = id;
    b.parentNode.querySelectorAll("[data-sheet-tab]").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-selected", String(on)); });
    root.querySelectorAll(":scope > .pn-p").forEach((p) => { p.hidden = p.dataset.pn !== id; });
    const box = b.parentNode, l = b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2; box.scrollTo({ left: Math.max(0, l), behavior: "smooth" });
  });

  // ------------------------------------------------------------ fiche voiture
  // chaque titre de section porte data-part="…" (js/app.js, js/social/social.js, js/data/data-track.js) : indépendant de la langue affichée
  const PARTS = [["histoire", "Histoire"], ["palmares", "Palmarès"], ["moteurs", "Moteurs"], ["rivales", "Rivales"], ["avis", "Avis"], ["photos", "Photos"], ["chrono", "Chrono"], ["plus", "Plus"]];
  const partOf = (el) => el.dataset.part || (el.firstElementChild && el.firstElementChild.dataset.part) || "";
  function build() {
    const body = document.querySelector("#vehicle-detail-content .sheet-core-body"); if (!body || body.dataset.acc) return;
    body.dataset.acc = "1";
    const by = new Map(); let cur = null;
    Array.from(body.children).forEach((el) => {
      const t = partOf(el); if (t) { cur = t; if (!by.has(cur)) by.set(cur, []); }
      if (cur) by.get(cur).push(el);
    });
    const list = PARTS.filter((p) => by.has(p[0])).map((p) => [p[0], p[1]]); if (!list.length) return;
    body.classList.add("pn", "sheet-tabbed"); body.insertAdjacentHTML("afterbegin", `<nav class="fx-quick fv-go" aria-label="${esc(T("Parties de la fiche"))}">${list.map((x) => `<button type="button" class="fx-chip" data-fv-go="${x[0]}">${esc(T(x[1]))}</button>`).join("")}</nav>`);
    list.forEach(([id]) => {   // tout se lit à la suite, comme un article ; les pastilles emmènent à une partie
      const s = document.createElement("section"); s.className = "pn-p"; s.dataset.pn = id;
      by.get(id).forEach((e) => s.appendChild(e)); body.appendChild(s);
    });
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-fv-go]"), s = b && b.closest(".pn").querySelector(`:scope > [data-pn="${b.dataset.fvGo}"]`); if (!s) return;
    s.scrollIntoView({ block: "start", behavior: document.documentElement.dataset.anim === "reduced" ? "auto" : "smooth" });
  });
  // tout de suite après les modules qui complètent la fiche (avis, générations) : rien ne bouge ensuite à l'écran
  document.addEventListener("ma:car-rendered", () => setTimeout(build, 0));
})();
