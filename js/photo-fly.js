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
  const shot = (im) => { const r = im.getBoundingClientRect(); return { src: im.currentSrc || im.src, ratio: im.naturalWidth / im.naturalHeight, x: r.left, y: r.top, w: r.width, h: r.height, c: corners(im) }; };
  const cover = (s) => Math.max(s.w, s.h * s.ratio);   // largeur de la photo entière quand elle remplit ce cadre
  /** la photo entière (largeur W), placée et coupée pour montrer exactement le cadre s */
  function pose(s, W) {
    const H = W / s.ratio, k = cover(s) / W, px = Math.max(0, (W - s.w / k) / 2), py = Math.max(0, (H - s.h / k) / 2), c = s.c.map((v) => (v / k).toFixed(2) + "px").join(" ");
    return { transform: `translate3d(${s.x + s.w / 2 - W / 2}px, ${s.y + s.h / 2 - H / 2}px, 0) scale(${k})`, clipPath: `inset(${py}px ${px}px ${py}px ${px}px round ${c})` };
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
      const big = Math.ceil(Math.max(W, cover(b))); el.style.width = big + "px"; el.style.height = big / a.ratio + "px"; const p0 = pose(a, big), p1 = pose(b, big); Object.assign(el.style, p1);
      im.style.visibility = "hidden"; const an = el.animate([p0, p1], { duration: MS, easing: EASE });
      if (after === "in") { const f = document.querySelector("#vehicle-detail-content > .fv"); if (f) f.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: "ease-out" }); document.querySelectorAll("#vehicle-detail-content .fv-head, #vehicle-detail-content .fv-data, #vehicle-detail-content .fv-body").forEach((e, i) => e.animate([{ transform: `translate3d(0, ${22 + i * 8}px, 0)` }, { transform: "none" }], { duration: 520, easing: EASE })); }
      else { const pg = page(); if (pg) pg.animate([{ opacity: .2 }, { opacity: 1 }], { duration: 240, easing: "ease-out" }); }
      // la fiche du catalogue coupe sa photo en courbe : les coins s'effacent en douceur
      const end = () => { im.style.visibility = ""; if (after === "out") { const v = im.closest(".vc-ph, .en-p"); if (v) Array.from(v.children).forEach((x) => { if (!x.contains(im)) x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 }); }); } const curved = after === "in" && im.closest(".fv-cover"), bye = () => requestAnimationFrame(() => requestAnimationFrame(() => (curved ? drop(el) : el.remove()))); if (im.complete) bye(); else { im.addEventListener("load", bye, { once: true }); setTimeout(() => el.remove(), 1500); } };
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
