/**
 * MOTORAUTO — bouton flottant « Pack du jour » : visible sur les pages (sauf son propre profil, qui a déjà le bouton dynamique)
 * tant que le pack gratuit du jour n'a pas été ouvert. Il ne touche pas aux barres du site.
 */
(function () {
  "use strict";
  let C = null, btn = null;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const icon = () => (window.MAEmoji ? window.MAEmoji.html("🎁") : "🎁");
  function show(on) {
    if (!on) { if (btn) btn.hidden = true; return; }
    if (!btn) { btn = document.createElement("a"); btn.id = "fab-pack"; btn.className = "fab-pack"; btn.href = "#/jouer/boutique"; btn.setAttribute("aria-label", T("Ouvrir mon pack du jour")); btn.innerHTML = icon() + "<span>" + T("Pack du jour") + "</span>"; document.body.appendChild(btn); }
    btn.hidden = false;
  }
  function tick() {
    const h = location.hash, own = !!(C && C.user && (h.startsWith("#/pilotes") || h === "#/pilote/" + encodeURIComponent(C.user.uid)));
    const ae = document.activeElement, typing = ae && (/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) || ae.isContentEditable);
    // jamais par-dessus un formulaire : pages de saisie (réglages, contact, admin), champ en cours d'édition ou fenêtre ouverte
    const skip = !C || !C.user || own || /^#\/(jouer|reglages|contact|admin|chat|garage\/voitures)/.test(h) || typing || document.body.classList.contains("modal-open");
    if (skip || !window.MACards || !window.MAGame) return show(false);
    const doc = window.MACards.mine(); if (!doc) return show(false);
    show(doc.lastPack !== window.MAGame.day());
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) { C = ctx; setInterval(() => { if (!document.hidden) tick(); }, 4000); window.addEventListener("hashchange", () => setTimeout(tick, 50)); });
})();
