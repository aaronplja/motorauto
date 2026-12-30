/**
 * MOTORAUTO — listes de choix : toucher un <select> ouvre une fenêtre du site au lieu de la liste du téléphone ou de l'ordinateur.
 * Le <select> reste dans la page et garde sa valeur : le code qui l'écoute reçoit « input » puis « change », comme avant.
 */
(function () {
  "use strict";
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
  const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  let pop = null, from = null;
  const plain = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function nameOf(s) {
    if (s.getAttribute("aria-label")) return s.getAttribute("aria-label");
    const l = (s.id && document.querySelector('label[for="' + CSS.escape(s.id) + '"]')) || s.closest("label"); if (!l) return T("Choisir");
    const c = l.cloneNode(true); c.querySelectorAll("select, input, small, svg").forEach((e) => e.remove()); return c.textContent.trim() || T("Choisir");
  }
  function close() { if (!pop) return; const p = pop, f = from; pop = from = null; p.remove(); if (f && f.isConnected) f.focus({ preventScroll: true }); }
  function open(s) {
    close(); from = s; const p = document.createElement("div"), long = s.options.length > 12; p.className = "dc-pop sp-pop"; p.setAttribute("role", "dialog"); p.setAttribute("aria-modal", "true");
    const win = document.createElement("div"); win.className = "dc-win"; win.innerHTML = `<button type="button" class="dc-x" aria-label="${T("Fermer")}">${X}</button><h2></h2>${long ? `<input type="search" class="sp-q" placeholder="${T("Rechercher")}" aria-label="${T("Rechercher")}">` : ""}<div class="sp-l" role="listbox"></div>`;
    const title = nameOf(s), l = win.querySelector(".sp-l"); win.querySelector("h2").textContent = title; p.setAttribute("aria-label", title); let grp = null;
    Array.from(s.options).forEach((o, i) => {
      const g = o.parentElement.tagName === "OPTGROUP" ? o.parentElement : null; if (g && g !== grp) { const b = document.createElement("b"); b.textContent = g.label; l.appendChild(b); } grp = g;
      const b = document.createElement("button"), on = i === s.selectedIndex; b.type = "button"; b.dataset.i = i; b.disabled = o.disabled; b.hidden = o.hidden; b.setAttribute("role", "option"); b.setAttribute("aria-selected", String(on)); if (s.hasAttribute("data-no-i18n")) b.dataset.noI18n = "";
      const t = document.createElement("span"); t.textContent = o.textContent.trim(); b.appendChild(t); if (on) b.insertAdjacentHTML("beforeend", TICK); l.appendChild(b);
    });
    p.appendChild(win); document.body.appendChild(p); pop = p;
    const cur = l.querySelector('[aria-selected="true"]') || l.querySelector("button"); if (cur) { l.scrollTop = cur.offsetTop - l.offsetTop - 60; cur.focus({ preventScroll: true }); }
    p.addEventListener("click", (e) => {
      e.stopPropagation(); if (e.target === p || e.target.closest(".dc-x")) { close(); return; }
      const b = e.target.closest("[data-i]"); if (!b) return; const i = Number(b.dataset.i), sel = from, was = sel.selectedIndex; close();
      if (i !== was) { sel.selectedIndex = i; sel.dispatchEvent(new Event("input", { bubbles: true })); sel.dispatchEvent(new Event("change", { bubbles: true })); }
    });
    const q = win.querySelector(".sp-q"); if (q) q.addEventListener("input", (e) => { e.stopPropagation(); const v = plain(q.value.trim()); l.querySelectorAll("button").forEach((b) => { b.hidden = !!v && !plain(b.textContent).includes(v); }); });
    p.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key === "Tab") { const f = Array.from(p.querySelectorAll("button:not([hidden]):not(:disabled), input")), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return; e.preventDefault(); const b = Array.from(l.querySelectorAll("button:not([hidden]):not(:disabled)")), i = b.indexOf(document.activeElement), n = b[Math.max(0, Math.min(b.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))]; if (n) n.focus();
    });
  }
  const mine = (t) => { const s = t && t.closest && t.closest("select"); return s && !s.multiple && !(s.size > 1) && !s.disabled ? s : null; };
  document.addEventListener("mousedown", (e) => { if (e.button === 0 && mine(e.target)) e.preventDefault(); }, true);
  document.addEventListener("click", (e) => { const s = mine(e.target); if (s && !pop) { e.preventDefault(); open(s); } }, true);
  document.addEventListener("keydown", (e) => { const s = !pop && mine(e.target); if (s && (e.key === "Enter" || e.key === " " || (e.altKey && e.key === "ArrowDown"))) { e.preventDefault(); open(s); } }, true);
  window.addEventListener("hashchange", close);
})();
