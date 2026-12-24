/**
 * MOTORAUTO — porte d'entrée du chat (seul fichier du chat présent dans le bundle principal).
 * Le chat lui-même (js/chat/tk-*.js) se charge à la demande : juste après la connexion quand le navigateur est au repos, dès que le doigt
 * s'approche de l'onglet Chat, ou à l'arrivée sur #/chat. Il fait partie de la page du site : plus de page dans la page.
 */
(function () {
  "use strict";
  const de = document.documentElement;
  const load = () => (window.MALazy ? window.MALazy.load("chat") : Promise.resolve());
  const idle = (fn) => (window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 6000 }) : setTimeout(fn, 3000));
  ["pointerdown", "pointerenter", "touchstart"].forEach((t) => document.addEventListener(t, (e) => { if (e.target.closest && e.target.closest('[data-nav="chat"], [data-touch="chat"], a[href^="#/chat"]')) load(); }, { passive: true, capture: true }));
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    document.addEventListener("ma:auth", () => { if (ctx.user) setTimeout(() => idle(load), 2500); });
    document.addEventListener("ma:route", (e) => { const on = !!e.detail && e.detail.name === "chat"; de.classList.toggle("on-chat", on); if (!on) de.classList.remove("chat-conv", "chat-kb"); });
    ctx.Router.register("chat", { enter: () => { load().then(() => { if (window.MALazy && !window.MATalk) { const l = document.getElementById("tk-load"); if (l) l.textContent = "Chargement impossible : vérifie ta connexion, puis reviens sur le chat."; } }); } });
  });
})();
