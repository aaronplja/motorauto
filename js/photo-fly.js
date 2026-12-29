/**
 * MOTORAUTO — la photo touchée grandit et devient celle de la fiche voiture ; au retour, elle reprend sa place dans la liste.
 *
 *   • une image de l'ancienne page (le « voile ») reste affichée et s'efface pendant que la photo voyage : jamais d'écran vide ;
 *   • la photo est un cadre qui a déjà la forme de la fiche (courbe comprise). Le cadre et l'image bougent uniquement par
 *     transform, calculé d'avance : le mouvement reste fluide même si la page travaille au même moment ;
 *   • l'arrivée n'est mesurée qu'une fois la page posée (liste redessinée, défilement rendu), et le tout est accroché au document.
 *
 * Marche partout où une photo mène à #/voiture/… . Rien si les animations sont réduites ou si le téléphone anime déjà le retour.
 */
(function () {
  "use strict";
  const IN = 480, OUT = 460, STEPS = 36;
  let from = null, uiBack = 0, uaBack = false, run = 0, calmed = null, veil = null, pack = null;
  const calm = () => document.documentElement.dataset.anim === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const idOf = (r) => (r && r.name === "car" ? r.params.id : "");
  const page = () => document.querySelector(".page.page-on");
  const mix = (a, b, t) => a + (b - a) * t;
  /** courbe d'accélération (.32, .72, 0, 1) : départ franc, arrivée très douce */
  function ease(x) { let lo = 0, hi = 1, t = x; const f = (p, q, u) => 3 * p * u * (1 - u) ** 2 + 3 * q * u * u * (1 - u) + u ** 3; for (let i = 0; i < 18; i++) { if (f(.32, 0, t) < x) lo = t; else hi = t; t = (lo + hi) / 2; } return f(.72, 1, t); }

  // ------------------------------------------------------------------ mesures
  const usable = (im) => { if (!im || !im.naturalWidth || getComputedStyle(im).objectFit !== "cover") return false; const r = im.getBoundingClientRect(); return r.width > 60 && r.height > 45; };
  /** ce qu'on voit vraiment d'une photo : son cadre (coupé par les blocs qui l'entourent) et l'image entière derrière ce cadre */
  function shot(im) {
    const r = im.getBoundingClientRect(), ratio = im.naturalWidth / im.naturalHeight; let x = r.left, y = r.top, X = r.right, Y = r.bottom, e = im.parentElement;
    for (let n = 0; e && n < 6; n++, e = e.parentElement) { const c = getComputedStyle(e); if (c.overflowX === "visible") continue; const b = e.getBoundingClientRect(); x = Math.max(x, b.left); y = Math.max(y, b.top); X = Math.min(X, b.right); Y = Math.min(Y, b.bottom); }
    return { src: im.currentSrc || im.src, ratio, x, y, w: X - x, h: Y - y, cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2, I: Math.max(r.width, r.height * ratio) };
  }
  const seen = (s) => { const w = Math.min(s.x + s.w, innerWidth) - Math.max(s.x, 0), h = Math.min(s.y + s.h, innerHeight) - Math.max(s.y, 0); return w > 0 && h > 0 ? (w * h) / (s.w * s.h) : 0; };

  // ------------------------------------------------------------------ voile : l'ancienne page, telle qu'elle était, posée au-dessus de la nouvelle
  /** même fond que le site : le voile est opaque, les textes des deux pages ne se mélangent jamais */
  function ground(v) {
    const b = getComputedStyle(document.body), h = getComputedStyle(document.body, "::before"), g = document.createElement("i");
    ["backgroundColor", "backgroundImage", "backgroundSize", "backgroundPosition", "backgroundRepeat"].forEach((k) => { v.style[k] = b[k]; });
    if (h.content === "none" || h.display === "none") return;
    ["left", "width", "height", "backgroundColor", "backgroundImage", "backgroundSize", "backgroundPosition", "backgroundRepeat", "opacity", "filter", "maskImage", "webkitMaskImage"].forEach((k) => { g.style[k] = h[k]; });
    g.style.position = "absolute"; g.style.top = (parseFloat(h.top) || 0) + (h.position === "fixed" ? scrollY : 0) + "px"; v.appendChild(g);
  }
  function cover(hide) {
    dropVeil(); const pg = page(); if (!pg) return; const r = pg.getBoundingClientRect(), v = document.createElement("div"), w = document.createElement("div"), c = pg.cloneNode(true);
    v.className = "ph-veil"; v.setAttribute("aria-hidden", "true"); v.inert = true; v.style.backgroundColor = getComputedStyle(document.body).backgroundColor; w.className = "ph-in"; ground(w); c.style.cssText += `;position:absolute;left:${r.left}px;top:${r.top + scrollY}px;width:${r.width}px;margin:0;display:block !important`;   // le routeur éteint toutes les pages, copie comprise

    const q = "[data-slides], .fx-quick, .gallery-strip", A = pg.querySelectorAll(q), B = c.querySelectorAll(q); w.appendChild(c); v.appendChild(w); document.body.appendChild(v); w.scrollTop = scrollY; A.forEach((x, i) => { if (x.scrollLeft && B[i]) { B[i].style.scrollBehavior = "auto"; B[i].scrollLeft = x.scrollLeft; } });
    if (hide) c.querySelectorAll(hide).forEach((x) => { x.style.visibility = "hidden"; });
    veil = v;
  }
  function dropVeil(ms) { const v = veil; veil = null; if (!v) return; if (!ms) { v.remove(); return; }
    // en deux temps : le contenu de l'ancienne page s'éteint, puis la nouvelle apparaît ; jamais deux textes l'un sur l'autre
    v.lastElementChild.lastElementChild.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms * .42, easing: "ease-out", fill: "forwards" });
    v.animate([{ opacity: 1 }, { opacity: 1, offset: .34 }, { opacity: 0 }], { duration: ms, fill: "forwards" }).onfinish = () => v.remove();
  }

  // ------------------------------------------------------------------ le cadre qui voyage
  /** F : la photo côté fiche ; form : sa forme (courbe et arrondis) */
  function box(F, form) {
    const o = document.createElement("div"), im = new Image(); o.className = "ph-fly"; o.setAttribute("aria-hidden", "true"); im.alt = ""; im.decoding = "sync"; im.src = F.src;
    o.style.cssText = `width:${F.w}px;height:${F.h}px;clip-path:${form.clip};border-radius:${form.radius}`; im.style.cssText = `width:${F.I}px;height:${F.I / F.ratio}px;left:${(F.w - F.I) / 2}px;top:${(F.h - F.I / F.ratio) / 2}px`;
    o.appendChild(im); return { o, im, F };
  }
  /** place du cadre et de l'image pour montrer exactement ce que montre s : l'image n'est jamais déformée */
  function pose(k, s) {
    const sx = s.w / k.F.w, sy = s.h / k.F.h, z = s.I / k.F.I;
    return [`translate3d(${s.x}px, ${s.y}px, 0) scale(${sx}, ${sy})`, `translate3d(${(s.cx - s.x - s.w / 2) / sx}px, ${(s.cy - s.y - s.h / 2) / sy}px, 0) scale(${z / sx}, ${z / sy})`];
  }
  const between = (a, b, t) => { const o = {}; ["x", "y", "w", "h", "cx", "cy", "I"].forEach((n) => { o[n] = mix(a[n], b[n], t); }); return o; };
  function set(k, s) { const p = pose(k, s); k.o.style.transform = p[0]; k.im.style.transform = p[1]; }
  function travel(k, a, b, ms) {
    const O = [], I = []; for (let i = 0; i <= STEPS; i++) { const p = pose(k, between(a, b, ease(i / STEPS))); O.push({ transform: p[0] }); I.push({ transform: p[1] }); }
    set(k, b); k.o.style.top = scrollY + "px"; k.o.style.left = scrollX + "px"; k.o.style.position = "absolute";   // accroché à la page : un défilement en route ne le décale pas
    k.im.animate(I, { duration: ms }); return k.o.animate(O, { duration: ms }).finished;
  }
  /** arrondis de la vignette (coins du bloc qui la coupe) */
  function corners(im, s) {
    const out = [0, 0, 0, 0]; let e = im;
    for (let n = 0; e && n < 6; n++, e = e.parentElement) { const c = getComputedStyle(e); if (e !== im && c.overflowX === "visible") continue; const b = e.getBoundingClientRect(), near = (x, y) => Math.abs(x) < 3 && Math.abs(y) < 3; [[b.left - s.x, b.top - s.y, c.borderTopLeftRadius], [b.right - s.x - s.w, b.top - s.y, c.borderTopRightRadius], [b.right - s.x - s.w, b.bottom - s.y - s.h, c.borderBottomRightRadius], [b.left - s.x, b.bottom - s.y - s.h, c.borderBottomLeftRadius]].forEach((q, i) => { if (near(q[0], q[1])) out[i] = Math.max(out[i], parseFloat(q[2]) || 0); }); }
    return out;
  }
  /** arrondi qui aura la bonne taille une fois le cadre réduit à (sx, sy) */
  const radii = (c, sx, sy) => c.map((v) => (v / sx).toFixed(1) + "px").join(" ") + " / " + c.map((v) => (v / sy).toFixed(1) + "px").join(" ");
  /** au retour, la page entière se replie dans la carte de la voiture ; son contenu s'éteint en chemin, la grille est déjà en place derrière */
  function fold(card, ms) {
    const v = veil; veil = null; if (!v) return; const r = card.getBoundingClientRect(), W = innerWidth, H = innerHeight, w = v.firstElementChild, z = r.width / W, A = [], B = [], dim = document.createElement("div");
    v.style.borderRadius = radii([1, 1, 1, 1].map(() => parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0), r.width / W, r.height / H); v.style.transformOrigin = w.style.transformOrigin = "0 0";
    for (let i = 0; i <= STEPS; i++) { const t = ease(i / STEPS), sx = mix(1, r.width / W, t), sy = mix(1, r.height / H, t), k = mix(1, z, t); A.push({ transform: `translate3d(${r.left * t}px, ${r.top * t}px, 0) scale(${sx}, ${sy})` }); B.push({ transform: `scale(${k / sx}, ${k / sy})` }); }
    dim.className = "ph-dim"; document.body.insertBefore(dim, v); dim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: "ease-out", fill: "forwards" });
    w.animate(B, { duration: ms, fill: "forwards" }); w.lastElementChild.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms * .4, easing: "ease-in-out", fill: "forwards" });
    v.animate([{ opacity: 1 }, { opacity: 1, offset: .45 }, { opacity: 0, offset: .85 }, { opacity: 0 }], { duration: ms, fill: "forwards" }); v.animate(A, { duration: ms, fill: "forwards" }).finished.then(() => {}, () => {}).then(() => { v.remove(); dim.remove(); });
  }
  const lift = (k, s) => { set(k, s); document.body.appendChild(k.o); pack = k; };
  function clear() { document.querySelectorAll(".ph-fly, .ph-dim").forEach((x) => x.remove()); pack = null; }
  /** la page d'arrivée n'anime pas ses blocs : c'est la photo qui bouge, et sa place doit être mesurée au repos */
  function still(pg) { if (!pg) return; calmed = pg; pg.style.animation = "none"; pg.classList.remove("rv-go"); pg.querySelectorAll(".rv1, .rv2").forEach((e) => e.classList.remove("rv1", "rv2")); }
  const formOf = (im) => { const c = getComputedStyle(im.closest(".fv-photo")); return { clip: c.clipPath, radius: c.borderRadius }; };
  /** la page qui arrive finit de se dessiner : on part quand deux images de suite sont rapides (140 ms au plus) */
  function quiet(fn) { const t0 = performance.now(); let last = t0, ok = 0; const f = (t) => { ok = t - last < 26 ? ok + 1 : 0; last = t; if (ok >= 2 || t - t0 > 140) fn(); else requestAnimationFrame(f); }; requestAnimationFrame(f); }
  const twoFrames = (fn) => requestAnimationFrame(() => requestAnimationFrame(fn));

  // ------------------------------------------------------------------ ouverture : la liste s'efface, la photo rejoint la fiche
  function open(a, id) {
    const my = ++run; let n = 0;
    const find = () => { const f = document.querySelector("#sheet-fav-btn"), sl = document.querySelector("#vehicle-detail-content .car-slides"); if (!f || f.dataset.id !== id || !sl || !sl.clientWidth) return null; const i = Math.min(a.i, sl.children.length - 1); if (i > 0) { sl.style.scrollBehavior = "auto"; sl.scrollLeft = i * sl.clientWidth; } return sl.children[i]; };
    const step = () => {
      if (my !== run) return; still(page()); if (scrollY) scrollTo({ top: 0, behavior: "instant" });
      const im = find(); if (!im || !im.getBoundingClientRect().width) { if (n++ > 40) { dropVeil(200); return; } requestAnimationFrame(step); return; }
      const box0 = im.closest(".fv-photo").getBoundingClientRect(), F = { src: a.src, ratio: a.ratio, x: box0.left, y: box0.top, w: box0.width, h: box0.height, cx: box0.left + box0.width / 2, cy: box0.top + box0.height / 2, I: Math.max(box0.width, box0.height * a.ratio) };
      const cov = im.closest(".fv-cover"), sh = document.querySelector(".fv-sh"), k = box(F, formOf(im)); lift(k, a); cov.classList.add("flying"); im.style.visibility = "hidden"; if (sh) sh.style.visibility = "hidden";
      const go = () => {
        if (my !== run) { im.style.visibility = ""; if (sh) sh.style.visibility = ""; cov.classList.remove("flying"); return; } const done = travel(k, a, F, IN); dropVeil(340);
        document.querySelectorAll("#vehicle-detail-content :is(.fv-head, .fv-data, .fv-body)").forEach((e, i) => e.animate([{ transform: `translate3d(0, ${18 + i * 8}px, 0)` }, { transform: "none" }], { duration: 560, easing: "cubic-bezier(.32, .72, 0, 1)" }));
        const end = () => {
          im.style.visibility = ""; if (sh) { sh.style.visibility = ""; if (my === run) sh.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); } cov.classList.remove("flying");
          const bye = () => twoFrames(() => k.o.remove()); if (im.complete) (im.decode ? im.decode() : Promise.resolve()).then(bye, bye); else { im.addEventListener("load", bye, { once: true }); setTimeout(bye, 1500); }
        };
        done.then(end, end);
      };
      const ready = k.im.decode ? k.im.decode().catch(() => {}) : Promise.resolve();
      Promise.all([Promise.race([ready, new Promise((r) => setTimeout(r, 90))]), new Promise(quiet)]).then(go);
    };
    step();
  }

  // ------------------------------------------------------------------ retour : la photo de la fiche rejoint sa vignette
  function close(b) {
    const my = ++run, k = pack, q = `[data-action="open-car"][data-id="${CSS.escape(b.id)}"], a[href="#/voiture/${CSS.escape(encodeURIComponent(b.id))}"]`; let last = "", n = 0, moved = false, same = 0;
    const find = () => { const pg = page(); if (!pg) return null; for (const o of pg.querySelectorAll(q)) { const bx = o.closest(BOX) || o; bx.querySelectorAll('img[loading="lazy"]').forEach((x) => { x.loading = "eager"; }); const im = imgIn(bx, true); if (im) return im; } return null; };
    const give = () => { dropVeil(200); if (k) k.o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: "forwards" }).onfinish = () => k.o.remove(); };
    const step = () => {
      if (my !== run) return; still(page()); const im = find(), s = im && shot(im), key = s ? [s.x, s.y, s.w, s.h].map(Math.round).join() : "";
      if (n++ > (im ? 40 : 14)) { give(); return; }   // la voiture n'est pas dans cette page : simple fondu
      same = key && key === last ? same + 1 : 0; last = key; if (same < 1) { requestAnimationFrame(step); return; }   // liste redessinée et défilement rendu : la place ne bouge plus
      if (seen(s) < .6) { if (moved) { give(); return; } moved = true; same = 0; im.scrollIntoView({ block: "center", behavior: "instant" }); requestAnimationFrame(step); return; }
      const flat = box(k.F, { clip: "none", radius: radii(corners(im, s), s.w / k.F.w, s.h / k.F.h) }); set(flat, b); document.body.appendChild(flat.o);   // la même photo, sans la courbe : les coins se remplissent en route
      document.documentElement.classList.add("ph-back"); fold(im.closest(BOX) || im, OUT);
      flat.o.animate([{ opacity: 0 }, { opacity: 0, offset: .08 }, { opacity: 1, offset: .5 }, { opacity: 1 }], { duration: OUT }); travel(flat, b, s, OUT);
      const off = () => { document.documentElement.classList.remove("ph-back"); k.o.remove(); flat.o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: "ease-out", fill: "forwards" }).onfinish = () => flat.o.remove(); };   // étiquettes et boutons de la carte réapparaissent en douceur
      travel(k, b, s, OUT).then(off, () => { document.documentElement.classList.remove("ph-back"); k.o.remove(); flat.o.remove(); });
    };
    requestAnimationFrame(step);
  }

  // ------------------------------------------------------------------ départs
  const OPEN = 'a[href^="#/voiture/"], [data-action="open-car"]', BOX = ".vc, .en-c, article, li";
  const imgIn = (bx, any) => Array.from(bx.querySelectorAll("img")).filter(usable).map((im) => { const s = shot(im); return { im, v: s.w > 40 && s.h > 30 ? (any ? 1 : seen(s)) : 0, a: im.offsetWidth * im.offsetHeight }; }).filter((x) => x.v > .2).sort((x, y) => y.a - x.a).map((x) => x.im)[0];
  document.addEventListener("click", (e) => {
    const t = e.target && e.target.closest ? e.target : null; if (!t) return;
    if (t.closest("a[data-back]")) uiBack = Date.now();
    const o = t.closest(OPEN), b = t.closest("button"); if (!o || (b && b !== o && o.contains(b)) || e.metaKey || e.ctrlKey || e.shiftKey || calm() || o.closest("[role=dialog], .tcg-overlay, .sty")) return;
    const id = o.dataset.id || decodeURIComponent((o.getAttribute("href") || "").slice(10)), im = imgIn(o.closest(BOX) || o); if (!im) return;
    const sl = im.closest("[data-slides]"); from = { im, id, i: sl ? Array.from(sl.children).indexOf(im) : 0, at: Date.now() };
  }, true);
  window.addEventListener("popstate", (e) => { uaBack = "hasUAVisualTransition" in e ? e.hasUAVisualTransition : Date.now() - uiBack > 900; });

  // juste avant le changement de page : on mesure la photo et on garde l'image de la page qu'on quitte
  let leaving = null;
  window.addEventListener("hashchange", () => {
    leaving = null; if (calm()) { from = null; return; } const was = idOf(window.Router && window.Router.current()), to = (location.hash.match(/^#\/voiture\/([^/?]+)/) || [])[1];
    if (from && to && decodeURIComponent(to) === from.id && Date.now() - from.at < 1500 && from.im.isConnected) { from = Object.assign({ id: from.id, i: from.i, at: from.at, ok: true }, shot(from.im)); run++; clear(); cover(); return; }
    from = null; if (!was || to || !(Date.now() - uiBack < 900 || !uaBack)) return;
    const sl = document.querySelector("#vehicle-detail-content .car-slides"), im = sl && sl.children[sl.clientWidth ? Math.round(sl.scrollLeft / sl.clientWidth) : 0]; if (!usable(im) || !im.closest(".fv-photo")) return;
    const s = shot(im); if (seen(s) < .35) return;
    run++; clear(); leaving = Object.assign(s, { id: was }); lift(box(s, formOf(im)), s); cover(".fv-cover, .fv-sh");
  });

  document.addEventListener("ma:route", (e) => {
    if (calmed) { calmed.style.animation = ""; calmed = null; }
    const id = idOf(e.detail), a = from, b = leaving; from = leaving = null;
    if (id && a && a.ok && a.id === id) { open(a, id); return; }
    if (!id && b) { still(page()); close(b); return; }
    run++; clear(); dropVeil();
  });
})();
