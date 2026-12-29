/**
 * MOTORAUTO — la photo touchée grandit et devient celle de la fiche voiture ; au retour, elle reprend sa place dans la liste.
 * Une seule image passe au-dessus des deux pages : même centre et même échelle au départ et à l'arrivée, donc aucune coupure.
 * Marche partout où une photo mène à #/voiture/… (catalogue, marques, moteurs, accueil). Rien si les animations sont réduites
 * ou si le téléphone anime déjà le retour lui-même (glisser depuis le bord).
 */
(function () {
  "use strict";
  const EASE = "cubic-bezier(.3, .82, .2, 1)", MS = 440;
  let from = null, uiBack = 0, uaBack = false, run = 0, calmed = null;
  const calm = () => document.documentElement.dataset.anim === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const idOf = (r) => (r && r.name === "car" ? r.params.id : "");
  const seen = (r) => { const w = Math.min(r.right, innerWidth) - Math.max(r.left, 0), h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); return w > 0 && h > 0 ? (w * h) / (r.width * r.height) : 0; };
  const usable = (im) => { if (!im || !im.complete || !im.naturalWidth || getComputedStyle(im).objectFit !== "cover") return false; const r = im.getBoundingClientRect(); return r.width > 60 && r.height > 45; };
  /** arrondis réellement visibles : ceux du premier bloc qui coupe l'image, coin par coin */
  function corners(im) {
    const b = im.getBoundingClientRect(), out = [0, 0, 0, 0]; let e = im;
    for (let n = 0; e && n < 6; n++, e = e.parentElement) {
      const c = getComputedStyle(e); if (e !== im && c.overflowX === "visible") continue; const r = e.getBoundingClientRect(), near = (x, y) => Math.abs(x) < 3 && Math.abs(y) < 3;
      [[r.left - b.left, r.top - b.top, c.borderTopLeftRadius], [r.right - b.right, r.top - b.top, c.borderTopRightRadius], [r.right - b.right, r.bottom - b.bottom, c.borderBottomRightRadius], [r.left - b.left, r.bottom - b.bottom, c.borderBottomLeftRadius]].forEach((k, i) => { if (near(k[0], k[1])) out[i] = Math.max(out[i], parseFloat(k[2]) || 0); });
    }
    return out;
  }
  /** courbe de la fiche (clip-path: ellipse(…)), ramenée au cadre de la photo : rayons et centre, de 0 à 1 */
  function curve(im) {
    const b = im.closest(".fv-m .fv-photo"), m = b && /ellipse\(([\d.]+)% ([\d.]+)% at ([\d.]+)(%|px) ([\d.]+)(%|px)\)/.exec(getComputedStyle(b).clipPath); if (!m) return null;
    const pos = (v, u, size) => (u === "%" ? v / 100 : v / size); return { rx: m[1] / 100, ry: m[2] / 100, cx: pos(m[3], m[4], b.offsetWidth), cy: pos(m[5], m[6], b.offsetHeight) };
  }
  const SIDE = 20;
  /** contour du cadre s en 80 points, toujours dans le même ordre : un rectangle arrondi se transforme en courbe sans à-coup */
  function outline(s) {
    const w = s.w / 2, h = s.h / 2, out = [];
    for (let i = 0; i < 4 * SIDE; i++) {
      const f = (i % SIDE) / SIDE * 2 - 1, q = Math.floor(i / SIDE); let x = q === 0 ? f * w : q === 1 ? w : q === 2 ? -f * w : -w, y = q === 0 ? -h : q === 1 ? f * h : q === 2 ? h : -f * h, k = 1;
      const c = s.c[y < 0 ? (x < 0 ? 0 : 1) : (x < 0 ? 3 : 2)], ox = Math.sign(x) * (w - c), oy = Math.sign(y) * (h - c);
      const cut = (px, py, rx, ry) => { const A = (x / rx) ** 2 + (y / ry) ** 2, B = -2 * (x * px / rx ** 2 + y * py / ry ** 2), D = (px / rx) ** 2 + (py / ry) ** 2 - 1, d = B * B - 4 * A * D; return d < 0 ? 1 : (-B + Math.sqrt(d)) / (2 * A); };
      if (c > 0 && Math.abs(x) > w - c && Math.abs(y) > h - c) { const t = cut(ox, oy, c, c); if (Math.abs(x * t) > w - c - .5 && Math.abs(y * t) > h - c - .5) k = Math.min(k, t); }
      if (s.e) k = Math.min(k, cut(s.e.cx * s.w - w, s.e.cy * s.h - h, s.e.rx * s.w, s.e.ry * s.h));
      out.push([x * k, y * k]);
    }
    return out;
  }
  const shot = (im) => { const r = im.getBoundingClientRect(); return { e: curve(im), src: im.currentSrc || im.src, ratio: im.naturalWidth / im.naturalHeight, x: r.left, y: r.top, w: r.width, h: r.height, c: corners(im) }; };
  const cover = (s) => Math.max(s.w, s.h * s.ratio);   // largeur de la photo entière quand elle remplit ce cadre
  /** la photo entière (largeur W), placée et coupée pour montrer exactement le cadre s */
  function pose(s, W) {
    const H = W / s.ratio, k = cover(s) / W;
    return { transform: `translate3d(${s.x + s.w / 2 - W / 2}px, ${s.y + s.h / 2 - H / 2}px, 0) scale(${k})`, clipPath: "polygon(" + outline(s).map((q) => `${(W / 2 + q[0] / k).toFixed(1)}px ${(H / 2 + q[1] / k).toFixed(1)}px`).join(",") + ")" };
  }
  /** du départ à l'arrivée en dix étapes : la courbe se creuse (ou s'efface) peu à peu, nette à chaque image */
  function steps(a, b, W) {
    const mix = (x, y, t) => x + (y - x) * t, e = a.e || b.e;
    return Array.from({ length: 11 }, (_, i) => { const t = i / 10, open = 1 + (a.e ? (b.e ? 0 : t) : 1 - t) * 1.3; return pose({ ratio: a.ratio, x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t), h: mix(a.h, b.h, t), c: a.c.map((v, n) => mix(v, b.c[n], t)), e: e && { rx: e.rx * open, ry: e.ry * open, cx: e.cx, cy: e.cy } }, W); });
  }
  function lift(s, W) {
    document.querySelectorAll(".ph-fly").forEach((x) => x.remove());
    const el = new Image(); el.className = "ph-fly"; el.alt = ""; el.setAttribute("aria-hidden", "true"); el.decoding = "sync"; el.src = s.src; el.style.width = W + "px"; el.style.height = W / s.ratio + "px";
    Object.assign(el.style, pose(s, W)); document.body.appendChild(el); return el;
  }
  /** la page d'arrivée n'anime pas ses blocs : c'est la photo qui bouge, et sa place doit être mesurée au repos */
  function still(pg) { if (!pg) return; calmed = pg; pg.style.animation = "none"; pg.classList.remove("rv-go"); pg.querySelectorAll(".rv1, .rv2").forEach((e) => e.classList.remove("rv1", "rv2")); }
  const page = () => document.querySelector(".page.page-on");
  const drop = (el) => { if (el && el.isConnected) el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" }).onfinish = () => el.remove(); };

  /** find() rend l'image d'arrivée dès qu'elle est en place ; la photo attend sur place entre-temps */
  function fly(a, find, tries, after) {
    const my = ++run, W = Math.ceil(cover(a)), el = lift(a, W); let last = "", n = 0;
    const step = () => {
      if (my !== run) { el.remove(); return; }
      still(page()); if (after === "in" && scrollY) scrollTo({ top: 0, behavior: "instant" });   // une fiche s'ouvre en haut, tout de suite
      const im = find(), r = im && im.getBoundingClientRect(), key = r ? [r.left, r.top, r.width, r.height].map(Math.round).join() : "";
      if (!im || !r.width || (after !== "in" && key !== last)) { last = key; if (n++ > tries) { drop(el); return; } requestAnimationFrame(step); return; }
      if (seen(r) < .2) { last = ""; if (n++ > tries) { drop(el); return; } requestAnimationFrame(step); return; }   // la page n'est pas encore remontée (ou redescendue) à sa place
      const b = Object.assign(shot(im), { ratio: a.ratio });
      // l'image volante est dessinée à sa plus grande taille : nette à l'arrivée, sans redessin en route
      const big = Math.ceil(Math.max(W, cover(b))); el.style.width = big + "px"; el.style.height = big / a.ratio + "px"; const p1 = pose(b, big); Object.assign(el.style, p1);
      const cov = im.closest(".fv-cover"), sh = cov && document.querySelector(".fv-sh"); if (cov) { cov.classList.add("flying"); el.style.zIndex = "4"; if (sh) sh.style.visibility = "hidden"; }   // le liseré et le bouton n'apparaissent qu'à l'arrivée
      im.style.visibility = "hidden"; const an = el.animate(steps(a, b, big), { duration: MS, easing: EASE });
      if (after === "in") { const f = document.querySelector("#vehicle-detail-content > .fv"); if (f) f.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "ease-out" }); document.querySelectorAll("#vehicle-detail-content .fv-head, #vehicle-detail-content .fv-data, #vehicle-detail-content .fv-body").forEach((e, i) => e.animate([{ transform: `translate3d(0, ${22 + i * 8}px, 0)` }, { transform: "none" }], { duration: 520, easing: EASE })); }
      else { const pg = page(); if (pg) pg.animate([{ opacity: .2 }, { opacity: 1 }], { duration: 240, easing: "ease-out" }); }
      const end = () => { im.style.visibility = ""; if (cov) { cov.classList.remove("flying"); if (sh) { sh.style.visibility = ""; sh.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 }); } } if (after === "out") { const v = im.closest(".vc-ph, .en-p"); if (v) Array.from(v.children).forEach((x) => { if (!x.contains(im)) x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); }); } const bye = () => requestAnimationFrame(() => requestAnimationFrame(() => el.remove())); if (im.complete) bye(); else { im.addEventListener("load", bye, { once: true }); setTimeout(() => el.remove(), 1500); } };
      an.finished.then(end, end);
    };
    queueMicrotask(step);
  }

  // ------------------------------------------------------------------ départ
  const OPEN = 'a[href^="#/voiture/"], [data-action="open-car"]', BOX = ".vc, .en-c, article, li";
  const imgIn = (box) => Array.from(box.querySelectorAll("img")).filter(usable).map((im) => ({ im, s: seen(im.getBoundingClientRect()), a: im.offsetWidth * im.offsetHeight, in: (() => { const p = im.parentElement.getBoundingClientRect(), r = im.getBoundingClientRect(); return Math.abs(p.left - r.left) < 4 || !im.closest("[data-slides]"); })() })).filter((x) => x.s > .2 && x.in).sort((x, y) => y.a - x.a).map((x) => x.im)[0];
  document.addEventListener("click", (e) => {
    const t = e.target && e.target.closest ? e.target : null; if (!t) return;
    if (t.closest("a[data-back]")) uiBack = Date.now();
    const o = t.closest(OPEN), b = t.closest("button"); if (!o || (b && b !== o && o.contains(b)) || e.metaKey || e.ctrlKey || e.shiftKey || calm() || o.closest("[role=dialog], .tcg-overlay, .sty")) return;
    const id = o.dataset.id || decodeURIComponent((o.getAttribute("href") || "").slice(10)), im = usable(o.querySelector("img")) && !o.querySelector("[data-slides]") ? o.querySelector("img") : imgIn(o.closest(BOX) || o); if (!im) return;
    const sl = im.closest("[data-slides]"); from = Object.assign(shot(im), { id, i: sl ? Array.from(sl.children).indexOf(im) : 0, at: Date.now() });
  }, true);
  window.addEventListener("popstate", (e) => { uaBack = "hasUAVisualTransition" in e ? e.hasUAVisualTransition : Date.now() - uiBack > 900; });

  // ------------------------------------------------------------------ juste avant le changement de page : la photo de la fiche qu'on quitte
  let leaving = null;
  window.addEventListener("hashchange", () => {
    leaving = null; const id = idOf(window.Router && window.Router.current()); if (!id || calm()) return;
    const sl = document.querySelector("#vehicle-detail-content .car-slides"); if (!sl) return; const im = sl.children[sl.clientWidth ? Math.round(sl.scrollLeft / sl.clientWidth) : 0]; if (!usable(im) || seen(im.getBoundingClientRect()) < .35) return;
    leaving = Object.assign(shot(im), { id, back: Date.now() - uiBack < 900 || !uaBack });
  });

  document.addEventListener("ma:route", (e) => {
    run++; document.querySelectorAll(".ph-fly").forEach((x) => x.remove()); if (calmed) { calmed.style.animation = ""; calmed = null; }
    const id = idOf(e.detail), a = from, b = leaving; from = leaving = null;
    if (id) {
      if (!a || a.id !== id || Date.now() - a.at > 1500) return;
      fly(a, () => { const f = document.querySelector("#sheet-fav-btn"), sl = document.querySelector("#vehicle-detail-content .car-slides"); if (!f || f.dataset.id !== id || !sl) return null; const i = Math.min(a.i, sl.children.length - 1); if (i > 0) { sl.style.scrollBehavior = "auto"; sl.scrollLeft = i * sl.clientWidth; } return sl.children[i]; }, 40, "in");
    } else if (b && b.back) {
      const q = `[data-action="open-car"][data-id="${CSS.escape(b.id)}"], a[href="#/voiture/${CSS.escape(encodeURIComponent(b.id))}"]`;
      fly(b, () => { const pg = page(); if (!pg) return null; for (const o of pg.querySelectorAll(q)) { const im = imgIn(o.closest(BOX) || o); if (im) return im; } return null; }, 24, "out");
    }
  });
})();
