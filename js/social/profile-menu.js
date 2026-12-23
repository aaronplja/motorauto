/**
 * MOTORAUTO — menu du profil : feuille qui monte du bas, ouverte par le bouton à droite du nom (sur la bannière).
 *   mon profil (roue crantée) : Réglages · Personnaliser le profil · Modifier ma bannière · Cadres et titres · Caractéristiques
 *   profil visité (⋯)         : Caractéristiques · Proposer un échange · Bloquer · (admin) Nommer admin, Mettre en sourdine
 * Chaque ligne déclenche le bouton d'origine, gardé caché dans #pub-src : son fonctionnement ne change pas.
 */
(function () {
  "use strict";
  let layer = null, back = null;
  const $ = (id) => document.getElementById(id);
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ICO = {
    cog: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2.200"/><circle cx="8" cy="17" r="2.200"/>',
    pen: '<path d="M4 20l1-4.500L16.500 4a2.100 2.100 0 0 1 3 3L8 18.500z"/><path d="M14.500 6l3 3"/>',
    img: '<rect x="3" y="5" width="18" height="14" rx="2.500"/><circle cx="8.500" cy="10" r="1.700"/><path d="M4 17l5-4.500 3.500 3 3-2.500 4.500 4"/>',
    medal: '<path d="M8 3l4 7 4-7"/><circle cx="12" cy="15" r="6"/><path d="M12 12.500l.9 1.700 1.900.3-1.400 1.300.3 1.900-1.700-.9-1.700.9.3-1.900-1.400-1.300 1.900-.3z"/>',
    bar: '<path d="M18 20V10M12 20V4M6 20v-6"/>',
    swap: '<path d="M4 8h14l-3.500-3.500M20 16H6l3.500 3.500"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="M5.700 5.700l12.600 12.600"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.400 8.400 8 9 4.600-.6 8-4 8-9V6z"/>',
    mute: '<path d="M11 5 6 9H3v6h3l5 4zM16 9.500l5 5M21 9.500l-5 5"/>'
  };
  const own = () => { const p = $("public-profile-modal"); return !!(p && p.classList.contains("is-own")); };
  /** [icône, élément d'origine, libellé, danger] ; une ligne n'apparaît que si son bouton d'origine est disponible */
  function items() {
    const ok = (el) => (el && !el.hidden ? el : null), txt = (el) => (el ? el.textContent.trim() : "");
    const st = $("pub-stats-btn");
    if (own()) return [["cog", $("pub-settings-btn"), T("Réglages")], ["pen", $("pub-edit-btn"), T("Personnaliser le profil")], ["img", $("pub-banner-btn"), T("Modifier ma bannière")], ["medal", $("pub-cadres-btn"), T("Cadres et titres")], ["bar", st, T("Caractéristiques")]];
    const bl = ok($("pub-block-btn")), ad = ok($("pub-admin-btn")), mu = ok($("pub-mute-btn"));
    return [["bar", st, T("Caractéristiques")], ["swap", document.querySelector("#pub-challenge [data-trade-with]"), T("Proposer un échange")], ["ban", bl, txt(bl), 1], ["mute", mu, txt(mu), 1], ["shield", ad, txt(ad)]].filter((x) => x[1]);
  }
  function open() {
    if (layer) return;
    const list = items(), name = own() ? T("Mon profil") : ($("pub-profile-name").firstChild || {}).textContent || T("Pilote");
    back = document.activeElement;
    layer = document.createElement("div"); layer.className = "pe-layer pm-layer"; layer.setAttribute("role", "dialog"); layer.setAttribute("aria-modal", "true"); layer.setAttribute("aria-label", T("Options du profil"));
    layer.innerHTML = `<div class="pe-sheet me-sheet pm-sheet"><span class="pm-grip" aria-hidden="true"></span><div class="pe-head"><h2>${esc(name)}</h2><button type="button" class="pe-x" data-pm-close aria-label="${T("Fermer")}">×</button></div>
      <div class="pm-list">${list.map((x, i) => `<button type="button" class="me-row${x[3] ? " danger" : ""}" data-pm="${i}"><span class="me-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[x[0]]}</svg></span><span class="me-label">${esc(x[2])}</span><i class="me-chev" aria-hidden="true">›</i></button>`).join("")}</div></div>`;
    layer.addEventListener("click", (e) => {
      const b = e.target.closest("[data-pm]");
      if (b) { const el = list[Number(b.dataset.pm)][1]; close(); if (el) setTimeout(() => el.click(), 60); return; }
      if (e.target === layer || e.target.closest("[data-pm-close]")) close();
    });
    document.body.appendChild(layer); document.body.style.overflow = "hidden";
    const f = layer.querySelector(".me-row"); if (f) f.focus({ preventScroll: true });
  }
  function close() {
    if (!layer) return;
    layer.remove(); layer = null; document.body.style.overflow = "";
    if (back && back.focus) try { back.focus({ preventScroll: true }); } catch (_) { /* rien */ }
  }
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("#pub-menu-btn")) open(); });
  document.addEventListener("keydown", (e) => {
    if (!layer) return;
    if (e.key === "Escape") { e.stopPropagation(); close(); return; }
    if (e.key !== "Tab") return;
    const f = Array.from(layer.querySelectorAll("button")), a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }, true);
  window.addEventListener("hashchange", close);
  // nom long : la taille du texte s'adapte avant de passer à la ligne
  (window.MAModules = window.MAModules || []).push(function () {
    const n = $("pub-profile-name"); if (!n) return;
    const fit = () => { const f = n.firstChild, l = (f ? f.textContent : "").trim().length; n.classList.toggle("mid", l > 14 && l <= 24); n.classList.toggle("long", l > 24); };
    new MutationObserver(fit).observe(n, { childList: true, characterData: true, subtree: true }); fit();
  });
})();
