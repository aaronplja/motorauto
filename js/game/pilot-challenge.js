/**
 * MOTORAUTO — profil d'un autre pilote : prépare « Proposer un échange » (ouvre les échanges avec lui), affiché dans le menu « ⋯ » du profil
 * (js/social/profile-menu.js). Aucune lecture Firestore ici.
 */
(function () {
  "use strict";
  let C = null;
  function render() {
    const m = /^#\/pilote\/([^/?#]+)/.exec(location.hash), old = document.getElementById("pub-challenge"), uid = m ? decodeURIComponent(m[1]) : "", anchor = document.getElementById("pub-actions");
    if (!uid || !C.user || C.user.uid === uid || !anchor) { if (old) old.remove(); return; }
    const box = old || document.createElement("div");
    if (!old) { box.id = "pub-challenge"; box.hidden = true; anchor.appendChild(box); }
    box.innerHTML = `<a href="#/jouer/echanges" data-trade-with="${C.esc(uid)}">🔄 Proposer un échange</a>`;
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx; window.addEventListener("hashchange", () => setTimeout(render, 450)); document.addEventListener("ma:auth", () => setTimeout(render, 450)); setTimeout(render, 900);
  });
})();
