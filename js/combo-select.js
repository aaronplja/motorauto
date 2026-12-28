/**
 * MOTORAUTO — remplit <datalist id="circuit-names"> avec les circuits du monde (champ « Circuit » du formulaire de chrono).
 */
(function () {
  "use strict";
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), m = window.MACircuits;
  if (!m || document.getElementById("circuit-names")) return;
  const dl = document.createElement("datalist"); dl.id = "circuit-names";
  dl.innerHTML = m.list.map((c) => `<option value="${esc(c.name)}">${esc(c.country)}</option>`).join("");
  document.body.appendChild(dl);
})();
