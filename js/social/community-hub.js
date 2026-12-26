/**
 * MOTORAUTO — menus en tuiles de la Communauté et des Classements, présentés comme ceux de « Jeux ».
 */
(function () {
  "use strict";
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  /** tuile illustrée (dessin dans js/game/hub-art.js, couleurs du thème) ; sans dessin : l'ancienne icône */
  const tile = (href, ico, title, sub, cls, key) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && A[key] ? `<a class="hub-tile hub-art-tile hub-art-s ${cls || ""}" href="${href}">${A[key]()}<span class="hub-txt"><b>${T(title)}</b><small>${T(sub)}</small></span></a>` : `<a class="hub-tile ${cls || ""}" href="${href}"><i class="hub-ico" aria-hidden="true">${ico}</i><b>${T(title)}</b><small>${T(sub)}</small></a>`; };
  const SV = (d) => `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const IC = (n) => SV(window.MAEmoji ? window.MAEmoji.icon(n) : "");
  const I = { membres: IC("people"), garages: IC("home"), clubs: IC("shield"), classement: IC("trophy") };
  const HUBS = {
    apercu: () => `<div class="hub-grid hub-grid-main">
      ${tile("#/communaute/pilotes", I.membres, "Membres", "Retrouve les pilotes.", "", "membres")}
      ${tile("#/communaute/voitures", I.garages, "Garages", "Les voitures des pilotes.", "", "garages")}
      ${tile("#/clubs", I.clubs, "Clubs", "Rejoins un club.", "", "clubs")}
      ${tile("#/classement", I.classement, "Classement", "Chronos et records.", "", "classement")}
    </div>`,
    classements: () => `<div class="hub-grid hub-grid-main">
      ${tile("#/classement/chronos", "⏱️", "Chronos", "Meilleurs temps.", "", "chronos")}
      ${tile("#/classement/circuits", "🏁", "Circuits", "Circuits et records.", "", "circuits")}
      ${tile("#/classement/voitures", "🚘", "Modèles", "Voitures préférées.", "", "modeles")}
      ${tile("#/classement/pilotes", "🏆", "Pilotes", "XP et niveau.", "", "pilotes")}
      ${tile("#/classement/collection", "🎴", "Cartes", "Collectionneurs.", "", "cartes")}
    </div>`
  };
  function draw() { Object.keys(HUBS).forEach((k) => { const el = document.getElementById("comm-hub-" + k); if (el) el.innerHTML = HUBS[k](); }); }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    ctx.Router.register("community", { enter: (p) => { document.body.dataset.commTab = p.tab || ""; if (p.tab === "apercu") draw(); } });
    ctx.Router.register("leaderboard", { enter: (p) => { if (p.tab === "apercu") draw(); } });
  });
})();
