/** MOTORAUTO — page « À propos » : chiffres du site, comptés dans le catalogue chargé (ADD-110). */
(function () {
  "use strict";
  let C = null;
  async function fill() {
    if (!C) return; try { await C.catReady; } catch (_) { /* catalogue de secours */ }
    const cars = C.cars || [], put = (id, n) => { const e = document.getElementById(id); if (e && n) e.textContent = n.toLocaleString(document.documentElement.lang || "fr"); };
    put("about-cars", cars.length); put("about-engines", cars.reduce((n, c) => n + (c.phases || []).reduce((m, p) => m + (p.engines || []).length, 0), 0)); put("about-brands", new Set(cars.map((c) => c.group || c.brand).filter(Boolean)).size);
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) { C = ctx; ctx.Router.register("about", { enter: fill }); if (ctx.Router.is("about")) fill(); });
})();
