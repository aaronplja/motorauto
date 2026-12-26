/**
 * MOTORAUTO — petites aides partagées par les pages de la communauté (dates relatives, ouverture d'un profil).
 * L'ancien fil d'actualité de la communauté a été retiré : le fil des posts est sur l'accueil (js/social/posts.js).
 */
(function () {
  "use strict";
  const tsMs = (t) => (t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : typeof t === "number" ? t : Date.now());
  function ago(ms) {
    const s = Math.max(1, Math.round((Date.now() - ms) / 1000));
    if (s < 60) return "à l'instant";
    if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
    if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
    if (s < 86400 * 30) return `il y a ${Math.floor(s / 86400)} j`;
    return new Date(ms).toLocaleDateString("fr-FR");
  }
  window.MACommunity = { ago, tsMs };
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    document.addEventListener("click", (e) => { const t = e.target.closest("[data-ev=\"profile\"]"); if (t) ctx.openProfile(t.dataset.uid); });
  });
})();
