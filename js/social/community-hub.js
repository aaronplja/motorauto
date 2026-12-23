/**
 * MOTORAUTO — menus en tuiles de la Communauté et des Classements, présentés comme ceux de « Jeux ».
 */
(function () {
  "use strict";
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  /** tuile illustrée (dessin dans js/game/hub-art.js, couleurs du thème) ; sans dessin : l'ancienne icône */
  const tile = (href, ico, title, sub, cls, key) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && A[key] ? `<a class="hub-tile hub-art-tile hub-art-s ${cls || ""}" href="${href}">${A[key]()}<span class="hub-txt"><b>${T(title)}</b><small>${T(sub)}</small></span></a>` : `<a class="hub-tile ${cls || ""}" href="${href}"><i class="hub-ico" aria-hidden="true">${ico}</i><b>${T(title)}</b><small>${T(sub)}</small></a>`; };
  const SV = (d) => `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const I = {
    fil: SV('<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 8h3v9a2 2 0 0 1-2 2"/><path d="M8 9h5M8 13h5"/>'),
    membres: SV('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.6"/><path d="M17 14.2c2.6.2 4.5 2 4.5 5"/>'),
    garages: SV('<path d="M3 10l9-7 9 7v11H3z"/><path d="M8 21v-7h8v7M8 17.5h8"/>'),
    clubs: SV('<path d="M12 3l8 3v6c0 4.5-3.4 7.8-8 9-4.6-1.2-8-4.5-8-9V6z"/>'),
    classement: SV('<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3 3 0 0 0 7 10.5M17 6h3v1.5a3 3 0 0 1-3 3M12 14v4M8.5 20h7"/>')
  };
  const HUBS = {
    apercu: () => `<div class="hub-grid hub-grid-main">
      ${tile("#/communaute/fil", I.fil, "Fil", "L'actualité des pilotes.", "", "fil")}
      ${tile("#/communaute/pilotes", I.membres, "Membres", "Retrouve les pilotes.", "", "membres")}
      ${tile("#/communaute/voitures", I.garages, "Garages", "Les voitures des pilotes.", "", "garages")}
      ${tile("#/clubs", I.clubs, "Clubs", "Rejoins un club.", "", "clubs")}
      ${tile("#/classement", I.classement, "Classement", "Chronos et records.", "", "classement")}
    </div>`,
    classements: () => `<div class="hub-grid hub-grid-main">
      ${tile("#/classement/chronos", "⏱️", "Chronos", "Meilleurs temps.", "", "classement")}
      ${tile("#/classement/circuits", "🏁", "Circuits", "Circuits et records.", "", "circuits")}
      ${tile("#/classement/voitures", "🚘", "Modèles", "Voitures préférées.", "", "vehicules")}
      ${tile("#/classement/pilotes", "🏆", "Pilotes", "XP et niveau.", "", "membres")}
      ${tile("#/classement/collection", "🎴", "Cartes", "Collectionneurs.", "", "boutique")}
    </div>`
  };
  function draw() { Object.keys(HUBS).forEach((k) => { const el = document.getElementById("comm-hub-" + k); if (el) el.innerHTML = HUBS[k](); }); }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    ctx.Router.register("community", { enter: (p) => { document.body.dataset.commTab = p.tab || ""; if (p.tab === "apercu") draw(); } });
    ctx.Router.register("leaderboard", { enter: (p) => { if (p.tab === "apercu") draw(); } });
  });
})();
