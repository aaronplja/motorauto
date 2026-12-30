/**
 * MOTORAUTO — apparition du profil : les blocs montent l'un après l'autre, comme sur les autres pages.
 * Leur contenu vient du réseau : chaque bloc attend d'être prêt (avec une limite de temps) avant de se montrer, toujours dans l'ordre,
 * si bien que rien ne saute ni ne clignote. Un profil déjà affiché une fois se montre tout de suite.
 */
(function () {
  "use strict";
  const STEP = 70, HERO_MAX = 1200, TINT_MAX = 700, BLOCK_MAX = 1800;
  let shown = "", run = 0;
  const $ = (id) => document.getElementById(id);
  const calm = () => document.documentElement.dataset.anim === "reduced" || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const me = () => { try { const u = window.MAApp && window.MAApp.ctx().user; return u ? u.uid : ""; } catch (_) { return ""; } };
  function ready(el, uid, t, pg) {
    const head = pg.dataset.puid === uid;
    if (el.classList.contains("fv-hero")) return t > HERO_MAX || (head && (!window.MAProfileExtra || window.MAProfileExtra.ready(uid)) && (t > TINT_MAX || pg.classList.contains("tint")));   // sa couleur est prête : la page n'en change pas sous les yeux
    if (el.id === "pilot-garage") return t > BLOCK_MAX || (head && uid !== me()) || (!el.hidden && !!el.innerHTML);
    if (el.classList.contains("fv-body")) { const c = document.querySelector("#pub-carac-ring b"); return t > BLOCK_MAX || (!!c && /\d/.test(c.textContent)); }
    return true;
  }
  document.addEventListener("ma:route", (e) => {
    const r = e.detail, pg = $("public-profile-modal");
    if (!pg || r.name !== "pilot") { shown = ""; run++; return; }
    if (shown === r.params.uid) return;
    shown = r.params.uid;
    const my = ++run, uid = shown, t0 = performance.now(), list = Array.from(pg.querySelector(".page-wrap").children);
    list.forEach((x) => x.classList.remove("pf-in", "pf-wait"));
    if (calm()) return;
    list.forEach((x) => x.classList.add("pf-wait"));
    let i = 0;
    (function next() {
      if (my !== run) { list.forEach((x) => x.classList.remove("pf-wait")); return; }
      if (i >= list.length) return;
      const el = list[i];
      if (!ready(el, uid, performance.now() - t0, pg)) { setTimeout(next, 40); return; }
      el.classList.remove("pf-wait"); el.classList.add("pf-in"); i++;
      setTimeout(() => el.classList.remove("pf-in"), 900);   // une actualisation du tableau de bord ne rejoue pas l'animation
      if (el.hidden || !el.offsetHeight) next(); else setTimeout(next, STEP);
    })();
  });
})();
