/**
 * MOTORAUTO — menu du profil : feuille qui monte du bas, ouverte par le bouton à droite du nom (sur la bannière).
 *   mon profil (roue crantée) : Réglages · Personnaliser le profil · Modifier ma bannière · Couleur de ma page · Cadres et titres · Caractéristiques
 *   profil visité (⋯)         : Caractéristiques · Proposer un échange · Bloquer · (admin) Nommer admin, Mettre en sourdine
 * Chaque ligne déclenche le bouton d'origine, gardé caché dans #pub-src : son fonctionnement ne change pas.
 */
(function () {
  "use strict";
  let layer = null, back = null;
  const $ = (id) => document.getElementById(id);
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const IC = (n) => (window.MAEmoji ? window.MAEmoji.icon(n) : "");   // dessins communs : js/emoji-icons.js
  const ICO = {
    cog: IC("gear"),
    pen: IC("pencil"),
    img: IC("picture"),
    medal: IC("medal"),
    pal: IC("palette"),
    bar: IC("chart"),
    card: IC("cards"),
    swap: IC("refresh"),
    ban: IC("ban"),
    shield: IC("shield"),
    mute: IC("mute")
  };
  const own = () => { const p = $("public-profile-modal"); return !!(p && p.classList.contains("is-own")); };
  /** [icône, élément d'origine, libellé, danger] ; une ligne n'apparaît que si son bouton d'origine est disponible */
  function items() {
    const ok = (el) => (el && !el.hidden ? el : null), txt = (el) => (el ? el.textContent.trim() : "");
    const st = $("pub-carac-btn");
    if (own()) return [["cog", $("pub-settings-btn"), T("Réglages")], ["pen", $("pub-edit-btn"), T("Personnaliser le profil")], ["img", $("pub-banner-btn"), T("Modifier ma bannière")], ["pal", { click: () => window.MA.pageColor.open() }, T("Couleur de ma page")], ["medal", $("pub-cadres-btn"), T("Cadres et titres")], ["bar", st, T("Caractéristiques")], ["card", { click: () => window.MAPilotCard && window.MAPilotCard.open() }, T("Partager ma carte de pilote")]];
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
  document.addEventListener("click", (e) => { if (!e.target.closest) return; if (e.target.closest("#pub-menu-btn")) open(); else if (e.target.closest("[data-pfl-edit]")) $("pub-edit-btn").click(); });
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
