/**
 * MOTORAUTO — fiches façon magazine : voiture, marque et moteur partagent la même présentation.
 *   • la page prend la couleur de la photo (calculée sur l'appareil ; si la photo refuse la lecture, on garde la couleur du thème) ;
 *   • on passe à la suivante en glissant sur la photo ou le titre, avec la pastille « Suivante » ou les flèches du clavier.
 * Voiture : dans l'ordre de la liste d'où l'on vient (filtres compris), sinon celui de la marque, par année.
 * Marque, moteur, circuit, club, voiture de pilote et frise : window.MAFicheMag.hero(…) dessine le haut de page, .show(…) pose couleur et navigation.
 */
(function () {
  "use strict";
  let C = null, K = null, from = "", list = [], going = 0, busy = false;   // K : la fiche affichée { key, page, src, words, near(sens) → { path, src, title } }
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const calm = () => document.documentElement.dataset.anim === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const page = () => (K ? document.getElementById(K.page) : null);
  const root = () => { const p = page(); return p && p.classList.contains("page-on") ? p.querySelector(".fv-m") : null; };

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
    const s = Math.min(.82, o.s * 1.15), h2 = o.h + (o.s < .2 ? 0 : 34); let l2 = .5; while (l2 > .1 && 1.05 / (lum(rgb(h2 % 360, s, l2)) + .05) < 6.6) l2 -= .01;
    // g : le dégradé de la courbe, trois teintes voisines ; p : la fin du panneau sur ordinateur, assez foncée pour du texte blanc
    return { l: hsl(o.h, o.s, l), d: hsl(o.h, o.s, d), c: hsl(o.h, s, .5), g: `linear-gradient(96deg, ${hsl((o.h + 330) % 360, s, .4)}, ${hsl(o.h, s, .5)} 46%, ${hsl(h2 % 360, s, .62)})`, p: hsl(h2 % 360, s, l2) };
  }
  // ---- couleurs choisies par un pilote pour sa page (js/social/page-color.js) : { a: "#…", b: "#…" ou "", dir: angle }
  const HEX = /^#[0-9a-f]{6}$/i, toRgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16) / 255), css = (c) => "#" + c.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
  const mix = (c, t, k) => c.map((v) => v + (t - v) * k), against = (c, t) => { const x = lum(c), y = t ? 1 : .0056; return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  /** la couleur telle quelle si le texte (blanc ou presque noir) s'y lit, sinon à peine foncée ou éclaircie */
  const until = (c, white, min) => { let v = c; for (let i = 0; i < 40 && against(v, white) < min; i++) v = mix(v, white ? 0 : 1, .06); return v; };
  function custom(o) {
    if (!o || !HEX.test(o.a || "")) return null; const a = toRgb(o.a), b = HEX.test(o.b || "") ? toRgb(o.b) : a, dir = (Number(o.dir) || 0) + "deg";
    const need = (w) => Math.max(0, 4.6 - against(a, w)) + Math.max(0, 4.6 - against(b, w)), white = need(1) <= need(0), q = until(a, white, 4.6), p = until(b, white, 4.6);
    // l et d : la même couleur, en texte sur fond clair et sur fond sombre
    return { l: css(until(a, 1, 6.6)), d: css(until(a, 0, 8)), c: css(a), g: `linear-gradient(96deg, ${css(a)}, ${css(b)})`, p: css(p), q: css(q), o: white ? "#ffffff" : "#121110", a: dir, gp: `linear-gradient(${dir}, ${css(a)}, ${css(b)})` };
  }
  const load = (src, cors) => new Promise((res) => { const i = new Image(); if (cors) i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  /** photo d'un autre site : si l'appareil a gardé une copie sans autorisation de lecture, on la redemande une fois */
  const read = (src) => { const far = new URL(src, location.href).origin !== location.origin; return load(src, far).then((i) => i || (far ? load(src + (src.includes("?") ? "&" : "?") + "c=1", true) : null)); };
  /** couleurs d'une photo, ou null ; une seule lecture par photo et par visite */
  const TK = "ma_tones"; let known = {}; try { known = JSON.parse(localStorage.getItem(TK) || "{}") || {}; } catch (_) { known = {}; }
  Object.keys(known).forEach((u) => { const v = known[u]; if (Array.isArray(v) && isFinite(v[0]) && isFinite(v[1])) colors.set(u, tones({ h: v[0], s: v[1] })); });   // photos déjà vues : la bonne couleur dès l'arrivée
  const keep = (src, o) => { delete known[src]; known[src] = [Math.round(o.h), Math.round(o.s * 100) / 100]; const k = Object.keys(known); k.slice(0, Math.max(0, k.length - 80)).forEach((x) => delete known[x]); try { localStorage.setItem(TK, JSON.stringify(known)); } catch (_) { /* stockage indisponible */ } };
  function colorOf(src) {
    if (!src) return Promise.resolve(null);
    if (!colors.has(src)) colors.set(src, read(src).then((im) => { try { if (!im) return null; const o = hueOf(im); keep(src, o); return tones(o); } catch (_) { return null; } }).then((c) => { colors.set(src, c); return c; }));
    return Promise.resolve(colors.get(src));
  }
  const paint = (p, c) => { if (!p) return; p.classList.toggle("tint", !!c); p.classList.toggle("pcol", !!(c && c.gp)); [["--fv-q", "q"], ["--fv-o", "o"], ["--fv-a", "a"], ["--fv-gp", "gp"], ["--fv-l", "l"], ["--fv-d", "d"], ["--fv-c", "c"], ["--fv-g", "g"], ["--fv-p", "p"]].forEach((k) => (c && c[k[1]] ? p.style.setProperty(k[0], c[k[1]]) : p.style.removeProperty(k[0]))); };
  const srcOf = (car) => (car ? C.safeUrl((car.images && car.images[0]) || car.image) || "" : "");
  function tint() {
    const k = K, p = page(), my = k.own ? custom(k.own()) : null; if (my) { paint(p, my); return; } if (k.hue != null) { paint(p, tones({ h: k.hue, s: .55 })); return; } const now = colors.get(k.src); if (now && !now.then) { paint(p, now); return; }
    paint(p, null); colorOf(k.src).then((c) => { if (K === k) paint(p, c); });
  }

  // ------------------------------------------------------------------ suivante, précédente
  const y0 = (c) => (c.yearRange ? c.yearRange[0] : 9999);
  function around(car, dir) {
    if (!list.some((c) => c.id === car.id)) {
      const cat = from === "catalog" && C.filteredCars ? C.filteredCars() : [];
      list = cat.length > 1 && cat.some((c) => c.id === car.id) ? cat : C.cars.filter((c) => c.group === car.group).sort((a, b) => y0(a) - y0(b));
      if (list.length < 2 || !list.some((c) => c.id === car.id)) list = C.cars.slice();
    }
    const i = list.findIndex((c) => c.id === car.id); return i < 0 || list.length < 2 ? null : list[(i + dir + list.length) % list.length];
  }
  function pill() {
    const k = K, r = root() || document, box = r.querySelector("[data-fv-nx]"), a = k.near(-1), b = k.near(1); if (!box || !a || !b) return;
    const ico = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
    box.innerHTML = `<button type="button" class="fv-pv" data-fv-to="-1" aria-label="${T(k.words[0])}" title="${C.esc(a.title)}">${ico("M15 5l-7 7 7 7")}</button><button type="button" class="fv-nb" data-fv-to="1" aria-label="${T(k.words[1])}" title="${C.esc(b.title)}">${b.art ? `<i class="fv-nart" aria-hidden="true">${b.art}</i>` : `<img ${b.plan ? 'class="plan" ' : ""}src="${C.esc(b.src || window.MA.FALLBACK_CAR)}" alt="" decoding="async" data-fallback="car">`}<span>${T(k.words[2] || "Suivante")}</span>${ico("M9 5l7 7-7 7")}</button>`;
    setTimeout(() => { if (K === k) [a, b].forEach((x) => { if (x.src) { load(x.src); colorOf(x.src); } }); }, 700);   // prêtes avant le geste
  }
  function to(dir, dx) {
    const next = K && !busy ? K.near(dir) : null, el = root(); if (!next || !el) { settle(el, dx); return; }
    const go = () => { going = dir; busy = false; C.Router.go(next.path, { replace: true }); };   // « Retour » ramène à la liste, pas aux fiches traversées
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
    if ((e.key !== "ArrowRight" && e.key !== "ArrowLeft") || e.altKey || e.metaKey || e.ctrlKey || !root() || /input|textarea|select/i.test((e.target || {}).tagName || "") || !page().contains(document.elementFromPoint(innerWidth / 2, innerHeight / 2))) return;
    to(e.key === "ArrowRight" ? 1 : -1);
  });

  /** pose la couleur, la navigation et l'arrivée glissée d'une fiche qui vient d'être dessinée */
  function show(o) {
    K = o; const d = going, el = root(); going = 0; tint(); pill();
    if (d && el && !calm()) el.animate([{ transform: `translate3d(${d * 30}%, 0, 0)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 320, easing: "cubic-bezier(.2, .85, .25, 1)" });
  }
  const ICON = { star: "m12 3.500 2.600 5.300 5.900.8-4.300 4.100 1.100 5.800L12 16.700l-5.300 2.800 1.100-5.800-4.300-4.100 5.900-.8z", share: "M21 3L10.500 13.500M21 3l-6.500 18-4-7.500L3 9.500z", bell: "M6 16v-5a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500h4", car: "M4 15.500v-3l2-5h12l2 5v3zM4 12.500h16M6.500 15.500v2M17.500 15.500v2", tune: "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5", plus: "M12 5v14M5 12h14", chat: "M5 5h14a1.500 1.500 0 0 1 1.500 1.500v8a1.500 1.500 0 0 1-1.500 1.500h-7l-4.500 4v-4H5a1.500 1.500 0 0 1-1.500-1.500v-8A1.500 1.500 0 0 1 5 5z", out: "M10 4.500H6A1.500 1.500 0 0 0 4.500 6v12A1.500 1.500 0 0 0 6 19.500h4M14.500 8l4 4-4 4M18.500 12H9.500" };
  const icon = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
  /** haut de page commun. o : { src, alt, art (dessin à la place de la photo), slides (balisage de plusieurs photos), lead (balisage), title, nums: [[valeur, unité, libellé]], text, chips: [texte], acts: [[icône, libellé, attribut]], share: attribut } */
  function hero(o) {
    const e = C.esc;
    return `<section class="fv-hero"><div class="fv-cover"><div class="fv-photo${o.slides ? " multi" : ""}${o.plan ? " plan" : ""}">${o.slides ? o.slides : o.art ? `<div class="fv-art">${o.art}</div>` : `<div class="car-slides single"><img src="${e(o.src || window.MA.FALLBACK_CAR)}" alt="${e(o.alt || "")}" draggable="false" data-fallback="car"></div>`}</div></div>
      <button type="button" class="fv-sh" ${o.share} aria-label="${T("Partager")}" title="${T("Partager")}">${icon("share")}</button>
      <header class="fv-head"><p class="fv-brand">${o.lead}</p><h1 class="fv-title${String(o.title).length > 26 ? " long" : ""}" data-no-i18n>${e(o.title)}</h1>
        ${o.nums.length ? `<div class="fv-nums n${o.nums.length}" aria-label="${T("Chiffres clés")}">${o.nums.map((x) => `<div class="fv-num"><b data-no-i18n>${e(x[0])}${x[1] ? `<i>${e(x[1])}</i>` : ""}</b><small>${T(x[2])}</small></div>`).join("")}</div>` : ""}
        <div class="fv-nx" data-fv-nx></div>${o.text ? `<p class="fv-blurb">${e(o.text)}</p>` : ""}
        ${o.chips.length ? `<div class="fv-chips">${o.chips.map((x) => `<span class="fv-chip">${e(x)}</span>`).join("")}</div>` : ""}
        <div class="fv-acts a${o.acts.length}">${o.acts.map((a) => `<button type="button" class="fv-act" ${a[2]}><i>${icon(a[0])}</i><span>${T(a[1])}</span></button>`).join("")}</div></header></section>`;
  }
  /** caractéristiques : [[libellé, valeur]] */
  const facts = (l) => (l.length ? `<section class="fv-data"><dl class="fv-facts">${l.map((x) => `<div><dt>${T(x[0])}</dt><dd>${C.esc(x[1])}</dd></div>`).join("")}</dl></section>` : "");
  /** parties à lire à la suite : [[id, libellé, balisage]] ; les pastilles emmènent à chacune (js/sheet-tabs.js) */
  function body(parts) {
    const l = parts.filter((x) => x[2]);
    return `<div class="fv-body pn">${l.length > 1 ? `<nav class="fx-quick fv-go" aria-label="${T("Parties de la fiche")}">${l.map((x) => `<button type="button" class="fx-chip" data-fv-go="${x[0]}">${T(x[1])}</button>`).join("")}</nav>` : ""}${l.map((x) => `<section class="pn-p" data-pn="${x[0]}"><h2 class="sheet-section-head">${T(x[1])}</h2>${x[2]}</section>`).join("")}</div>`;
  }
  async function share(title, path) {
    const url = location.origin + location.pathname + "#" + path; if (navigator.share) { try { await navigator.share({ title: title + " | MOTORAUTO", url }); } catch (_) { /* fenêtre fermée */ } return; }
    try { await navigator.clipboard.writeText(url); C.toast("Lien copié.", "ok"); } catch (_) { C.toast(url); }
  }
  window.MA.register("FicheMag", { hero, facts, body, show, share, custom, paint, retint: () => { if (K) tint(); }, from: () => from });   // window.MAFicheMag

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx; const MINE = { car: "vehicle-modal", brand: "page-brand", engine: "page-engine", circuit: "page-circuit", commcar: "page-commcar", club: "page-club", timeline: "page-timeline", pilot: "public-profile-modal" };
    document.addEventListener("ma:route", (e) => { const n = e.detail && e.detail.name, k = K; if (!MINE[n] || n === "pilot") { from = n || ""; list = []; } if (k && MINE[n] !== k.page) { paint(page(), null); const cv = document.getElementById("pub-cover"); if (cv) delete cv.dataset.tint; K = null; if (n === "car") from = ""; } });
    document.addEventListener("ma:car-rendered", (e) => {
      const car = e.detail.car; show({ key: car.id, page: "vehicle-modal", src: srcOf(car), words: ["Voiture précédente", "Voiture suivante"], near: (d) => { const c = around(car, d); return c && { path: "/voiture/" + encodeURIComponent(c.id), src: srcOf(c), title: c.model }; } });
    });
  });
})();
