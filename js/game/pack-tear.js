/**
 * MOTORAUTO — le pack se déchire au doigt : on glisse sur le pack, vers la droite ou vers la gauche, et la bande du haut se soulève en suivant le geste.
 * Lâché trop tôt, le pack se referme. Un simple toucher (ou Entrée) le déchire tout seul.
 *   window.MAPackTear(bouton, { done, buzz })
 */
(function () {
  "use strict";
  const CUT = 13.5, TEETH = 22;   // hauteur de la coupure (en % du pack) ; dents de la déchirure
  const calm = () => document.documentElement.dataset.anim === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const edge = Array.from({ length: TEETH + 1 }, (_, i) => CUT + (i % 2 ? .75 : -.75) + Math.sin(i * 2.3) * .35);
  const at = (x) => { const k = Math.max(0, Math.min(TEETH, x / 100 * TEETH)), i = Math.floor(k); return i >= TEETH ? edge[TEETH] : edge[i] + (edge[i + 1] - edge[i]) * (k - i); };
  /** points de la coupure entre deux abscisses, dans le sens demandé */
  function line(a, b) { const o = [[a, at(a)]]; for (let i = 0; i <= TEETH; i++) { const x = i / TEETH * 100; if (x > a && x < b) o.push([x, edge[i]]); } o.push([b, at(b)]); return o; }
  const poly = (l) => "polygon(" + l.map((q) => q[0].toFixed(2) + "% " + q[1].toFixed(2) + "%").join(",") + ")";

  function tear(btn, o) {
    const face = btn.querySelector(".pkw"); if (!face) { btn.addEventListener("click", o.done, { once: true }); return; }
    const flap = document.createElement("span"), glow = document.createElement("i"), hint = document.createElement("i"); flap.className = "pkt-flap"; glow.className = "pkt-glow"; hint.className = "pkt-hint"; [flap, glow, hint].forEach((x) => x.setAttribute("aria-hidden", "true"));
    flap.appendChild(face.cloneNode(true)); btn.append(glow, flap, hint); btn.classList.add("pkt");
    let p = 0, dir = 1, over = false, raf = 0, g = null, tick = 0, moved = 0;
    /** p : part déchirée, de 0 à 1 ; dir : 1 de gauche à droite, -1 de droite à gauche */
    function draw() {
      const x = dir > 0 ? p * 100 : 100 - p * 100, a = dir > 0 ? 0 : x, b = dir > 0 ? x : 100;
      if (p <= 0) { face.style.clipPath = ""; flap.style.visibility = glow.style.visibility = "hidden"; return; }
      flap.style.visibility = glow.style.visibility = "visible";
      const cut = line(a, b);
      face.style.clipPath = dir > 0 ? poly(cut.concat(p < 1 ? [[x, -8], [108, -8]] : [], [[p < 1 ? 108 : 100, 108], [-8, 108], [-8, cut[0][1]]])) : poly([[p < 1 ? -8 : 0, p < 1 ? -8 : cut[0][1]]].concat(p < 1 ? [[x, -8]] : [], cut, [[108, cut[cut.length - 1][1]], [108, 108], [-8, 108]]));
      flap.style.clipPath = poly([[a, -4], [b, -4]].concat(cut.slice().reverse()));
      flap.style.transformOrigin = `${x}% ${CUT}%`; flap.style.transform = `rotate(${(dir * (4 + p * 13)).toFixed(2)}deg) translateY(${(-p * 3).toFixed(2)}%)`;
      glow.style.setProperty("--a", a + "%"); glow.style.setProperty("--w", (b - a) + "%"); glow.style.setProperty("--h", (.35 + p * .9).toFixed(2));
    }
    const slide = (to, ms, then) => { cancelAnimationFrame(raf); const from = p, t0 = performance.now(); const step = (t) => { if (!btn.isConnected) return; const k = Math.min(1, Math.max(0, (t - t0) / ms)); p = from + (to - from) * (1 - Math.pow(1 - k, 2.2)); draw(); if (k < 1) raf = requestAnimationFrame(step); else if (then) then(); }; raf = requestAnimationFrame(step); };
    /** la bande s'envole, la lumière sort du sachet, qui descend */
    function finish() {
      p = 1; draw(); o.buzz([25, 30, 50]); const d = dir;
      glow.classList.add("burst");
      flap.animate([{ transform: flap.style.transform, opacity: 1 }, { transform: `translate(${d * 46}%, -46%) rotate(${d * 64}deg)`, opacity: 0 }], { duration: 520, easing: "cubic-bezier(.2, .7, .4, 1)", fill: "forwards" });
      face.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(3%) scale(1.02)", opacity: 1, offset: .35 }, { transform: "translateY(46%) scale(.9)", opacity: 0 }], { duration: 620, easing: "cubic-bezier(.5, 0, .6, 1)", fill: "forwards" });
      setTimeout(o.done, 560);
    }
    function complete(ms) { if (over) return; over = true; btn.classList.add("opened"); if (calm()) { o.done(); return; } slide(1, ms, finish); }

    btn.addEventListener("pointerdown", (e) => { if (over || !e.isPrimary || e.button > 0) return; cancelAnimationFrame(raf); g = { id: e.pointerId, x: e.clientX, p0: p, on: false }; moved = 0; try { btn.setPointerCapture(e.pointerId); } catch (_) { /* pointeur déjà relâché */ } });
    btn.addEventListener("pointermove", (e) => {
      if (!g || over || e.pointerId !== g.id) return; const dx = e.clientX - g.x; moved = Math.max(moved, Math.abs(dx));
      if (!g.on) { if (Math.abs(dx) < 7) return; g.on = true; g.x += Math.sign(dx) * 6; if (g.p0 < .02) { dir = Math.sign(dx); g.p0 = 0; } btn.classList.add("held"); }
      p = Math.max(0, Math.min(1, g.p0 + (e.clientX - g.x) * dir / (btn.offsetWidth * .86))); draw();
      const n = Math.floor(p * 12); if (n > tick) o.buzz(6); tick = n;
      if (p >= .97) { g = null; complete(60); }
    });
    const up = (e) => { if (!g || e.pointerId !== g.id) return; const was = g.on; g = null; btn.classList.remove("held"); if (over || !was) return; if (e.type === "pointerup" && p > .42) complete(220); else slide(0, 240, () => { tick = 0; }); };
    btn.addEventListener("pointerup", up); btn.addEventListener("pointercancel", up);
    btn.addEventListener("click", () => { if (over || moved > 7) { moved = 0; return; } o.buzz(20); if (p < .02) dir = 1; complete(420); });
    draw();
  }
  window.MAPackTear = tear;
})();
