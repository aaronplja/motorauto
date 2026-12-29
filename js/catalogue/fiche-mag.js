/**
 * MOTORAUTO — fiche voiture façon magazine :
 *   • la page prend la couleur de la photo (calculée sur l'appareil ; si la photo refuse la lecture, on garde la couleur du thème) ;
 *   • on passe à la voiture suivante en glissant sur la photo ou le titre, avec la pastille « Suivante » ou les flèches du clavier.
 * L'ordre est celui de la liste d'où l'on vient (filtres du catalogue compris), sinon celui de la marque, par année.
 */
(function () {
  "use strict";
  let C = null, from = "", list = [], going = 0, busy = false;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const calm = () => document.documentElement.dataset.anim === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = () => document.querySelector("#vehicle-detail-content > .fv-m");
  const page = () => document.getElementById("vehicle-modal");
  const shown = () => { const r = C && C.Router.current(); return r && r.name === "car" ? C.carsById.get(r.params.id) : null; };

  // ------------------------------------------------------------------ couleur
  const colors = new Map();
  const lin = (v) => (v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4));
  const rgb = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
  const lum = (c) => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
  const hsl = (h, s, l) => `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${(l * 100).toFixed(1)}%)`;
  /** teinte dominante d'une image : le centre compte plus que les bords, les gris ne comptent pas */
  function hueOf(im) {
    const n = 48, cv = document.createElement("canvas"); cv.width = cv.height = n;
    const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n).data, bin = new Array(36).fill(0), sat = new Array(36).fill(0); let all = 0, col = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4, r = d[i] / 255, v = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, v, b), mn = Math.min(r, v, b), c = mx - mn, w = Math.exp(-(((x / n - .5) / .3) ** 2 + ((y / n - .54) / .24) ** 2) / 2); all += w;
      if (c < .13) continue;
      const h = (mx === r ? ((v - b) / c + 6) % 6 : mx === v ? (b - r) / c + 2 : (r - v) / c + 4) * 60, k = Math.floor(h / 10) % 36, p = w * c * c; bin[k] += p; sat[k] += p * Math.min(1, c * 1.35); col += w;
    }
    let best = 0, top = -1; for (let k = 0; k < 36; k++) { const v = bin[k] + .6 * (bin[(k + 1) % 36] + bin[(k + 35) % 36]); if (v > top) { top = v; best = k; } }
    if (col / all < .035) return { h: 205, s: .1 };   // photo en noir et blanc ou voiture grise : un gris bleuté discret
    const a = bin[(best + 35) % 36], b = bin[best], c = bin[(best + 1) % 36], t = a + b + c || 1;
    return { h: (best * 10 + 5 + (c - a) / t * 10 + 360) % 360, s: Math.max(.38, Math.min(.74, (sat[best] / (b || 1)) + .12)) };
  }
  function tones(o) {
    let l = .44, d = .6; while (l > .1 && 1.05 / (lum(rgb(o.h, o.s, l)) + .05) < 6.6) l -= .01;   // assez foncé pour du texte sur fond clair
    while (d < .92 && (lum(rgb(o.h, o.s, d)) + .05) / .062 < 7.6) d += .01;   // assez clair pour du texte sur fond sombre
    return { l: hsl(o.h, o.s, l), d: hsl(o.h, o.s, d), c: hsl(o.h, Math.min(.8, o.s * 1.1), .5) };
  }
  const load = (src, cors) => new Promise((res) => { const i = new Image(); if (cors) i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  /** photo d'un autre site : si l'appareil a gardé une copie sans autorisation de lecture, on la redemande une fois */
  const read = (src) => { const far = new URL(src, location.href).origin !== location.origin; return load(src, far).then((i) => i || (far ? load(src + (src.includes("?") ? "&" : "?") + "c=1", true) : null)); };
  /** couleurs d'une photo, ou null ; une seule lecture par photo et par visite */
  function colorOf(src) {
    if (!src) return Promise.resolve(null);
    if (!colors.has(src)) colors.set(src, read(src).then((im) => { try { return im ? tones(hueOf(im)) : null; } catch (_) { return null; } }).then((c) => { colors.set(src, c); return c; }));
    return Promise.resolve(colors.get(src));
  }
  const paint = (c) => { const p = page(); if (!p) return; p.classList.toggle("tint", !!c); [["--fv-l", "l"], ["--fv-d", "d"], ["--fv-c", "c"]].forEach((k) => (c ? p.style.setProperty(k[0], c[k[1]]) : p.style.removeProperty(k[0]))); };
  const srcOf = (car) => (car ? C.safeUrl((car.images && car.images[0]) || car.image) || "" : "");
  function tint(car) {
    const src = srcOf(car), now = colors.get(src); if (now && !now.then) { paint(now); return; }
    paint(null); colorOf(src).then((c) => { const s = shown(); if (s && s.id === car.id) paint(c); });
  }

  // ------------------------------------------------------------------ voiture suivante
  const y0 = (c) => (c.yearRange ? c.yearRange[0] : 9999);
  function around(car, dir) {
    if (!list.some((c) => c.id === car.id)) {
      const cat = from === "catalog" && C.filteredCars ? C.filteredCars() : [];
      list = cat.length > 1 && cat.some((c) => c.id === car.id) ? cat : C.cars.filter((c) => c.group === car.group).sort((a, b) => y0(a) - y0(b));
      if (list.length < 2 || !list.some((c) => c.id === car.id)) list = C.cars.slice();
    }
    const i = list.findIndex((c) => c.id === car.id); return i < 0 || list.length < 2 ? null : list[(i + dir + list.length) % list.length];
  }
  function pill(car) {
    const box = document.querySelector("[data-fv-nx]"), a = around(car, -1), b = around(car, 1); if (!box || !b) return;
    const ico = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
    box.innerHTML = `<button type="button" class="fv-pv" data-fv-to="-1" aria-label="${T("Voiture précédente")}" title="${C.esc(a.model)}">${ico("M15 5l-7 7 7 7")}</button><button type="button" class="fv-nb" data-fv-to="1" aria-label="${T("Voiture suivante")}" title="${C.esc(b.model)}"><img src="${C.esc(srcOf(b) || window.MA.FALLBACK_CAR)}" alt="" decoding="async" data-fallback="car"><span>${T("Suivante")}</span>${ico("M9 5l7 7-7 7")}</button>`;
    setTimeout(() => { const s = shown(); if (s && s.id === car.id) [a, b].forEach((c) => { const u = srcOf(c); if (u) { load(u); colorOf(u); } }); }, 700);   // prêtes avant le geste
  }
  function to(dir, dx) {
    const car = shown(), next = car && !busy ? around(car, dir) : null, el = root(); if (!next || !el) { settle(el, dx); return; }
    const go = () => { going = dir; busy = false; C.Router.go("/voiture/" + encodeURIComponent(next.id), { replace: true }); };   // « Retour » ramène à la liste, pas aux voitures traversées
    if (calm()) { go(); return; }
    busy = true; el.getAnimations().forEach((a) => a.cancel());
    const an = el.animate([{ transform: `translate3d(${dx || 0}px, 0, 0)`, opacity: 1 }, { transform: `translate3d(${-dir * 38}%, 0, 0)`, opacity: 0 }], { duration: 150, easing: "ease-in", fill: "forwards" }); an.finished.then(go, go);
  }
  const settle = (el, dx) => { if (!el) return; el.style.transform = ""; if (dx && !calm()) el.animate([{ transform: `translate3d(${dx}px, 0, 0)` }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.2, .9, .3, 1)" }); };

  // le doigt : sur la photo (au bout de la série s'il y en a plusieurs), le titre et les chiffres
  let g = null;
  document.addEventListener("touchstart", (e) => {
    g = null; const t = e.target, el = root(); if (!el || busy || e.touches.length !== 1 || !t.closest) return;
    if (!t.closest(".fv-m .fv-hero") || t.closest(".gallery-strip, .fv-acts, .slide-arrow")) return;
    const p = e.touches[0]; if (p.clientX < 24 || p.clientX > innerWidth - 24) return;   // le bord de l'écran appartient au « retour » du téléphone
    const sl = t.closest("[data-slides]"), i = sl ? Math.round(sl.scrollLeft / Math.max(1, sl.clientWidth)) : 0;
    g = { x: p.clientX, y: p.clientY, at: Date.now(), dx: 0, on: false, prev: !sl || i === 0, next: !sl || i === sl.children.length - 1, el };
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!g) return; const p = e.touches[0], dx = p.clientX - g.x, dy = p.clientY - g.y;
    if (e.touches.length > 1) { settle(g.el, g.dx); g = null; return; }
    if (!g.on) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { g = null; return; } if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.4) return; if (dx < 0 ? !g.next : !g.prev) { g = null; return; } g.on = true; }
    g.dx = dx * .55; if (!calm()) g.el.style.transform = `translate3d(${g.dx}px, 0, 0)`;
  }, { passive: true });
  const end = (ok) => { if (!g) return; const k = g; g = null; if (!k.on) return; k.el.style.transform = ""; const real = k.dx / .55, fast = Math.abs(real) / Math.max(1, Date.now() - k.at) > .45; if (ok && (Math.abs(real) > 90 || (fast && Math.abs(real) > 40))) to(real < 0 ? 1 : -1, k.dx); else settle(k.el, k.dx); };
  document.addEventListener("touchend", () => end(true), { passive: true });
  document.addEventListener("touchcancel", () => end(false), { passive: true });
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-fv-to]"); if (b) to(Number(b.dataset.fvTo)); });
  document.addEventListener("keydown", (e) => {
    if ((e.key !== "ArrowRight" && e.key !== "ArrowLeft") || e.altKey || e.metaKey || e.ctrlKey || !root() || !shown() || /input|textarea|select/i.test((e.target || {}).tagName || "") || !page().contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2))) return;
    to(e.key === "ArrowRight" ? 1 : -1);
  });

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    document.addEventListener("ma:route", (e) => { const n = e.detail && e.detail.name; if (n !== "car") { from = n || ""; list = []; paint(null); } });
    document.addEventListener("ma:car-rendered", (e) => {
      const car = e.detail.car, d = going, el = root(); going = 0; tint(car); pill(car);
      if (d && el && !calm()) el.animate([{ transform: `translate3d(${d * 30}%, 0, 0)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.2, .85, .25, 1)" });
    });
  });
})();
