/**
 * MOTORAUTO — cadres et titres d'un pilote, débloqués ou non (onglet Badges de js/social/carac.js). Données : cosmetics/{uid} et collections_public/{uid}, lisibles par tous.
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  if (!G) return;
  let C = null;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const avatarSrc = () => { const im = document.getElementById("pub-profile-avatar"); return im ? im.getAttribute("src") || "" : ""; };
  const frameTile = (id, f, on, equipped, uid) => {
    const av = avatarSrc();
    return `<div class="ph-tile ${on ? "on" : "off"}${equipped ? " eq" : ""}" title="${esc(on ? T(f.name) : T(window.MACosm.req("f", id)))}">
      <span class="ph-av ${G.frameCls(id)}" style="${G.frameVars(id)}">${av ? `<img src="${esc(av)}" alt="" data-fallback="avatar">` : "<i></i>"}</span>
      <b>${esc(T(f.name))}</b><small>${equipped ? T("Équipé") : on ? T("Débloqué") : esc(T(window.MACosm.req("f", id)))}</small></div>`;
  };
  const titleTile = (id, t, on, equipped) => `<div class="ph-tile ph-t ${on ? "on" : "off"}${equipped ? " eq" : ""}" title="${esc(on ? T(t.name) : T(window.MACosm.req("t", id)))}">
      <span class="cosm-title ph-title">${esc(T(t.name))}</span><small>${equipped ? T("Équipé") : on ? T("Débloqué") : esc(T(window.MACosm.req("t", id)))}</small></div>`;

  /** collection de cadres et de titres d'un pilote, pour l'onglet Badges de js/social/carac.js */
  async function html(uid) {
    const M = window.MACosm, MG = window.MAGame; if (!M || !MG || !C) return ""; let doc = {};
    try { await Promise.all([M.load([uid]), MG.loadAll(false)]); const s = await C.db.collection("collections_public").doc(uid).get(); if (s.exists) doc = s.data(); } catch (_) { /* partiel */ }
    const eq = M.get(uid) || {}, all = (l, k) => Object.keys(l).map((id) => [id, M.unlocked(k, id, uid, doc)]).sort((a, b) => b[1] - a[1]), fr = all(G.FRAMES, "f"), ti = all(G.TITLES, "t"), n = (l) => `<small data-no-i18n>${l.filter((x) => x[1]).length} / ${l.length}</small>`;
    return `<section class="cr-s"><h3>${T("Cadres d'avatar")}${n(fr)}</h3><div class="ph-grid">${fr.map(([id, on]) => frameTile(id, G.FRAMES[id], on, eq.frame === id, uid)).join("")}</div></section>
      <section class="cr-s"><h3>${T("Titres")}${n(ti)}</h3><div class="ph-grid ph-grid-t">${ti.map(([id, on]) => titleTile(id, G.TITLES[id], on, eq.title === id)).join("")}</div></section>`;
  }
  window.MAHonors = { html };
  (window.MAModules = window.MAModules || []).push((ctx) => { C = ctx; });
})();
