/**
 * MOTORAUTO — modules chargés à la demande (voir LAZY dans scripts/build.js).
 *   • admin : seulement pour les administrateurs (dès que la connexion les reconnaît, ou en arrivant sur #/admin) ;
 *   • quiz  : l'extension du quiz (Survie, Mes erreurs, Proposer) à l'arrivée sur la page quiz.
 * Pendant le chargement, la page concernée affiche un squelette. En mode développement (sans build), window.MA_LAZY n'existe pas et rien ne change.
 */
(function () {
  "use strict";
  const LZ = window.MA_LAZY;
  if (!LZ) return;
  const jobs = {}; let loaded = false;
  const SKEL = '<div class="skel-wrap lazy-skel" aria-hidden="true"><span class="skel skel-line w60"></span><span class="skel skel-block"></span><span class="skel skel-line w80"></span><span class="skel skel-block"></span></div>';
  let ctx = null, ran = null;   // ran : modules déjà lancés (chacun une seule fois, même si deux groupes se chargent en même temps)
  // un module chargé plus tard a manqué « connexion connue », « page affichée »… : on lui rejoue le dernier de chaque
  const LAST = { "ma:auth": null, "ma:route": null, "ma:data": null }, EAGER = new Set(["home", "welcome", "car", "catalog", "cathub", "closed", "notfound"]);
  Object.keys(LAST).forEach((t) => document.addEventListener(t, (e) => { LAST[t] = e; }, true));
  let heard = [], routes = [], undo = null;
  function rec(on) {
    if (!on) { if (undo) undo(); undo = null; return; } if (undo) return;
    const add = document.addEventListener, R = window.Router, reg = R && R.register;
    document.addEventListener = function (t, f, o) { if (t in LAST && typeof f === "function") heard.push([t, f]); return add.call(document, t, f, o); };
    if (R) R.register = (n, d) => { routes.push([n, d]); return reg(n, d); };
    undo = () => { delete document.addEventListener; if (R) R.register = reg; };
  }
  function replay() {
    const h = heard, rs = routes, r = window.Router && window.Router.current && window.Router.current(); heard = []; routes = [];
    h.forEach(([t, f]) => { if (LAST[t]) try { f.call(document, LAST[t]); } catch (e) { console.error("Module différé :", e); } });
    if (r) rs.forEach(([n, d]) => { if (n === r.name && d.enter) Promise.resolve().then(() => d.enter(r.params, { pageChanged: true, route: r })).catch((e) => console.error("Module différé :", e)); });
  }
  const hostOf = { admin: () => document.getElementById("bo-view"), quiz: () => document.getElementById("quizgame-root") };

  function skel(name, on) {
    const host = hostOf[name] && hostOf[name](); if (!host) return;
    const old = host.querySelector(":scope > .lazy-skel");
    if (on && !old && !host.children.length) host.insertAdjacentHTML("beforeend", SKEL);
    else if (!on && old) old.remove();
  }
  /** charge un groupe une seule fois, lance ses modules (comme au démarrage) puis rejoue la page courante s'il le faut */
  function load(name) {
    if (!LZ[name]) return Promise.resolve();
    if (jobs[name]) return jobs[name];
    skel(name, true);
    jobs[name] = new Promise((resolve) => {
      const mods = (window.MAModules = window.MAModules || []); if (!ran) ran = new Set(mods);   // ceux du démarrage sont déjà lancés
      const s = document.createElement("script"); s.src = LZ[name]; s.async = true;
      s.onload = () => {
        skel(name, false);
        const c = ctx || (window.MAApp && window.MAApp.ctx && window.MAApp.ctx());
        if (name === "later") rec(1);
        mods.filter((fn) => !ran.has(fn)).forEach((fn) => { ran.add(fn); try { fn(c); } catch (e) { console.error("Module différé :", e); } });
        if (name === "later") { rec(0); loaded = true; replay(); }
        const r = window.Router && window.Router.current && window.Router.current();
        if (r && ((name === "admin" && (r.name === "admin" || r.name === "pilot")) || (name === "quiz" && r.name === "quizgame") || (name === "chat" && r.name === "chat"))) window.Router.refresh();
        if (name === "detail") document.dispatchEvent(new CustomEvent("ma:data"));
        resolve();
      };
      s.onerror = () => { skel(name, false); delete jobs[name]; resolve(); };
      document.head.appendChild(s);
    });
    return jobs[name];
  }
  /** cette page a-t-elle besoin des modules « later » ? (js/router.js attend alors leur arrivée) */
  const need = (route) => !loaded && !EAGER.has(route);
  window.MALazy = { load, need, rec };
  (window.MAModules = window.MAModules || []).push(function (c) {
    ctx = c;
    const check = () => {
      const r = window.Router && window.Router.current && window.Router.current();
      if (c.isAdmin) load("later").then(() => { load("proed"); load("admin"); load("quiz"); });
      else if (r && r.name === "quizgame") load("quiz");
    };
    document.addEventListener("ma:auth", check);
    document.addEventListener("ma:route", (e) => {
      const n = e.detail && e.detail.name;
      if (n === "quizgame") load("quiz");
      else if (n === "admin" && c.isAdmin) load("admin");
    });
    // le reste du site arrive dès que la première page est affichée ; un visiteur sur la page de bienvenue n'en a pas besoin
    const rest = () => { const r = window.Router && window.Router.current && window.Router.current(); if (!r || (r.name === "welcome" && !c.user)) return; (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(() => load("later"), { timeout: 2500 }); };
    document.addEventListener("ma:auth", () => setTimeout(rest, 700)); document.addEventListener("ma:route", () => setTimeout(rest, 1200)); document.addEventListener("pointerdown", rest, { passive: true });
    check();
  });
})();
