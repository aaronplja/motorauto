/**
 * MOTORAUTO — page Comparateur (#/comparer, #/comparer/a,b ou a,b,c) : deux ou trois voitures face à face.
 * Les photos se partagent le haut, le score au milieu (une ligne gagnée = un point), puis chaque chiffre avec le gagnant en couleur.
 * Le partage (lien, image) est dans js/catalogue/compare-share.js ; les courbes estimées viennent de js/game/duel.js.
 */
(function () {
  "use strict";
  const MAX = 3; let C = null, cars = [], slot = 0;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), $ = (id) => document.getElementById(id), esc = (s) => C.esc(String(s == null ? "" : s));
  const nf = (v) => Number(v).toLocaleString("fr-FR"), short = (c) => String(c.model || "").replace(/\s*\(.*$/, ""), pic = (c) => C.safeUrl((c.images && c.images[0]) || c.image || "") || window.MA.FALLBACK_CAR;
  const eng = (c) => (c.phases || []).flatMap((p) => p.engines || []), top = (c, k) => Math.max(0, ...eng(c).map((e) => Number(e[k]) || 0));
  const to = (ids) => "/comparer" + (ids.length ? "/" + ids.map(encodeURIComponent).join(",") : ""), go = (ids) => { window.MAApp.setCompare(ids); C.Router.go(to(ids), { replace: true }); };

  /** [libellé, unité, valeur, sens (1 : le plus haut gagne, -1 : le plus bas)] */
  const MAIN = [["Puissance", "ch", (c) => c.stats.power, 1], ["Couple", "Nm", (c) => top(c, "torque"), 1], ["0 à 100 km/h", "s", (c) => c.stats.zero || 0, -1], ["Vitesse maxi", "km/h", (c) => c.stats.speed, 1]];
  function weight() { const X = window.MAExtra; return X ? [["Poids", "kg", (c) => X.carExtra(c).kg, -1], ["Puissance par tonne", "ch/t", (c) => Math.round((X.powerToWeight(c) || {}).hpPerTon || 0), 1]] : []; }
  function track() {
    const K = window.MATrack; if (!K) return []; const v = (k) => (c) => (c.track && c.track.verdict !== "race" ? (k ? Number(c.track[k]) || 0 : K.overall(c.track)) : 0);
    return [["Fiabilité", "/5", v(""), 1], ["Tenue à la chaleur", "/5", v("heat"), 1], ["Freins", "/5", v("brakes"), 1], ["Transmission", "/5", v("trans"), 1]];
  }
  /** numéro de la voiture gagnante, ou -1 (égalité, valeur manquante) */
  function winner(r) { const v = cars.map(r[2]), ok = v.filter((x) => x > 0); if (ok.length < 2) return -1; const b = r[3] > 0 ? Math.max(...ok) : Math.min(...ok), w = v.map((x, i) => (x === b ? i : -1)).filter((i) => i >= 0); return w.length === 1 ? w[0] : -1; }
  function row(r) {
    const v = cars.map(r[2]), ok = v.filter((x) => x > 0), w = winner(r), hi = Math.max(...ok, 0), lo = Math.min(...ok); if (!ok.length) return "";
    const cell = (x, i) => { const part = x > 0 ? (r[3] > 0 ? x / hi : lo / x) * 100 : 0; return `<div class="cx-v c${i}${w === i ? " win" : ""}"><b data-no-i18n>${x > 0 ? nf(x) : "—"}${x > 0 ? `<i>${r[1]}</i>` : ""}</b><u><em style="width:${part.toFixed(0)}%"></em></u>${w === i ? `<span class="sr-only">${T("Meilleure valeur")}</span>` : ""}</div>`; };
    return `<div class="cx-r"><h3>${T(r[0])}</h3>${v.map(cell).join("")}</div>`;
  }
  const rows = (l) => { const h = l.map(row).join(""); return h ? `<div class="cx-rs">${h}</div>` : ""; };
  function words() {
    const G = window.MAGameCore, K = window.MATrack, ix = (c, k) => { try { return (G.indexOf(c.id) || {})[k]; } catch (_) { return ""; } };
    const L = [["Catégorie", (c) => c.category], ["Années", (c) => c.years], ["Moteurs", (c) => String(eng(c).length || "")], ["Indice de collection", (c) => ix(c, "ic")], ["Indice de performance", (c) => ix(c, "ip")]];
    if (K) L.push(["Transmission", (c) => (c.drives || []).map((d) => (K.DRIVES[d] ? K.DRIVES[d][0] : "")).filter(Boolean).join(", ")], ["Boîte de vitesses", (c) => Array.from(new Set(eng(c).flatMap((e) => K.gearboxes(e.transmission || "")))).slice(0, 4).join(", ")], ["Sur circuit", (c) => (c.track && K.VERDICTS[c.track.verdict] ? K.VERDICTS[c.track.verdict][0] : "")]);
    return `<div class="cx-ws">${L.map(([l, f]) => { const v = cars.map(f); return v.some(Boolean) ? `<div class="cx-w"><h3>${T(l)}</h3>${v.map((x, i) => `<p class="c${i}">${esc(T(String(x || "—")))}</p>`).join("")}</div>` : ""; }).join("")}</div>`;
  }

  // ------------------------------------------------------------------ graphiques
  /** axes gradués et points ou lignes ; mêmes couleurs que les colonnes (css : .c0, .c1, .c2) */
  function chart(o) {
    const W = 380, H = 280, L = 40, B = 38, R = 12, Q = 12, step = (a, b) => { const raw = (b - a || 1) / 4, p = Math.pow(10, Math.floor(Math.log10(raw))); return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) || p * 10; };
    const sx = o.x ? step(o.x[0], o.x[1]) : 0, sy = step(o.y[0], o.y[1]), x0 = o.x ? Math.max(0, Math.floor(o.x[0] / sx - .2) * sx) : 0, x1 = o.x ? Math.ceil(o.x[1] / sx + .2) * sx : 1, y0 = Math.max(0, Math.floor(o.y[0] / sy - .2) * sy), y1 = Math.ceil(o.y[1] / sy + .1) * sy;
    const X = (v) => (L + (v - x0) / (x1 - x0) * (W - L - R)).toFixed(1), Y = (v) => (H - B - (v - y0) / (y1 - y0) * (H - B - Q)).toFixed(1); let g = "";
    for (let v = y0; v <= y1 + 1e-6; v += sy) g += `<line class="cc-grid" x1="${L}" y1="${Y(v)}" x2="${W - R}" y2="${Y(v)}"/><text class="cc-tick" x="${L - 7}" y="${Y(v)}" text-anchor="end" dominant-baseline="middle">${Math.round(v)}</text>`;
    if (o.x) for (let v = x0; v <= x1 + 1e-6; v += sx) g += `<text class="cc-tick" x="${X(v)}" y="${H - B + 16}" text-anchor="middle">${Math.round(v)}</text>`;
    const pts = (o.dots || []).map((d) => `<circle class="cx-d c${d.i}" cx="${X(d.x)}" cy="${Y(d.y)}" r="6.500"><title>${esc(d.t)}</title></circle>`).join("") + (o.lines || []).map((l, i) => `<polyline class="cx-l c${i}" points="${l.map((p) => X(p[0]) + "," + Y(p[1])).join(" ")}"/>`).join("");
    return `<figure class="cx-f"><figcaption>${esc(T(o.title))}</figcaption><svg class="cc-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T(o.title))}">${g}${pts}<text class="cc-axis" x="${(L + W - R) / 2}" y="${H - 3}" text-anchor="middle">${T(o.xl)}</text></svg></figure>`;
  }
  function charts() {
    const dots = cars.flatMap((c, i) => eng(c).filter((e) => e.power > 0 && e.speed > 0).map((e) => ({ i, x: e.power, y: e.speed, t: `${short(c)}, ${e.name} : ${e.power} ch, ${e.speed} km/h` }))), D = window.MADuel, cv = D && D.curve ? cars.map(D.curve) : [], out = [];
    const line = (k, title) => { const all = cv.flatMap((c) => c.map((q) => q[k])); if (all.length && Math.max(...all) > 0) out.push(chart({ title, xl: "Du ralenti à la zone rouge", y: [0, Math.max(...all)], lines: cv.map((c) => c.map((q) => [(q.r - .12) / .88, q[k]])) })); };
    line("p", "Puissance (ch), courbe estimée"); line("t", "Couple (Nm), courbe estimée");
    if (dots.length > 1) out.push(chart({ title: "Tous les moteurs : vitesse maxi (km/h)", xl: "Puissance (ch)", x: [Math.min(...dots.map((d) => d.x)), Math.max(...dots.map((d) => d.x))], y: [Math.min(...dots.map((d) => d.y)), Math.max(...dots.map((d) => d.y))], dots }));
    return out.length ? `<div class="cx-key">${cars.map((c, i) => `<span class="c${i}" data-no-i18n>${esc(short(c))}</span>`).join("")}</div><div class="cx-fs">${out.join("")}</div>` : "";
  }

  // ------------------------------------------------------------------ page
  function draw() {
    const root = $("compare-root"); if (!root) return; const n = cars.length;
    if (n < 2) {
      const cell = (i) => (cars[i] ? `<button type="button" class="cx-e" data-cx-slot="${i}"><img src="${esc(pic(cars[i]))}" alt="" data-fallback="car"><b data-no-i18n>${esc(short(cars[i]))}</b></button>` : `<button type="button" class="cx-e" data-cx-slot="${i}"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></i><b>${T(i ? "Deuxième voiture" : "Première voiture")}</b></button>`);
      root.innerHTML = `<div class="cx-empty"><p>${T("Choisis deux voitures à mettre face à face.")}</p><div>${cell(0)}${cell(1)}</div></div>`; return;
    }
    const score = cars.map(() => 0); MAIN.forEach((r) => { const w = winner(r); if (w >= 0) score[w]++; });
    const extra = weight(), sec = (t, h, note) => (h ? `<section class="cx-s"><h2>${T(t)}</h2>${h}${note ? `<p class="lap-meta">${T(note)}</p>` : ""}</section>` : "");
    root.innerHTML = `<div class="cx n${n}">
      <section class="cx-hero"><div class="cx-ph">${cars.map((c, i) => `<a class="c${i}" href="#/voiture/${encodeURIComponent(c.id)}" aria-label="${T("Ouvrir la fiche")} : ${esc(c.brand + " " + short(c))}"><img src="${esc(pic(c))}" alt="" draggable="false" data-fallback="car"></a>`).join("")}</div>
        <div class="cx-sc" role="img" aria-label="${T("Score")} : ${cars.map((c, i) => esc(short(c)) + " " + score[i]).join(", ")}">${n === 2 ? `<b class="c0">${score[0]}</b><small>${T("score")}</small><b class="c1">${score[1]}</b>` : score.map((s, i) => `<b class="c${i}">${s}</b>`).join("")}</div>
        <div class="cx-nm">${cars.map((c, i) => `<button type="button" class="c${i}" data-cx-slot="${i}" aria-label="${T("Changer de voiture")} : ${esc(short(c))}"><b data-no-i18n>${esc(short(c))}</b><small data-no-i18n>${esc(c.brand)}, ${esc(c.years || "")}</small></button>`).join("")}</div>
        <div class="cx-main">${rows(MAIN)}</div></section>
      <div class="cx-a"><button type="button" class="cta-btn fill-btn" data-cx-slot="0">${T("Changer de voiture")}</button>${n < MAX ? `<button type="button" class="cta-btn btn-ghost" data-cx-slot="${n}">${T("Ajouter une voiture")}</button>` : ""}<button type="button" class="cta-btn btn-ghost" data-cmp-link>${T("Partager")}</button><button type="button" class="cta-btn btn-ghost" data-cmp-img>${T("Image à partager")}</button>${n === 2 ? `<a class="cta-btn btn-ghost" href="#/duel/${encodeURIComponent(cars[0].id)}/${encodeURIComponent(cars[1].id)}">${T("Lancer le duel")}</a>` : ""}</div>
      ${sec("Poids", rows(extra), "Poids indicatif.")}${sec("Sur circuit", rows(track()), "Note sur 5 : plus elle est haute, mieux la voiture tient.")}${sec("En un coup d'œil", words())}${sec("Courbes et moteurs", charts())}</div>`;
    document.dispatchEvent(new CustomEvent("ma:compare-opened", { detail: { cars } }));
  }

  /** choisir une voiture : la place à changer en haut, la recherche, la liste */
  function pick(i) {
    slot = i; const o = window.MAShop.pop(T("Choisir une voiture"), `<h2>${T("Choisir une voiture")}</h2><div class="cx-slots" role="group" aria-label="${T("Voiture à changer")}"></div><label class="du-q"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20.500 20.500 16 16"/></svg><input type="search" placeholder="${T("Marque, modèle…")}" autocomplete="off" aria-label="${T("Rechercher une voiture")}"></label><div class="du-list"></div>`, "wide du-pop");
    const q = o.querySelector("input"), list = o.querySelector(".du-list"), tabs = o.querySelector(".cx-slots");
    const paint = () => {
      const w = C.normalize(q.value).split(/\s+/).filter(Boolean), ids = cars.map((c) => c.id), res = C.cars.filter((c) => !ids.includes(c.id) && w.every((x) => C.normalize(c.brand + " " + c.model + " " + c.years + " " + c.category).includes(x))).slice(0, 60);
      tabs.innerHTML = cars.map((c, k) => `<button type="button" class="fx-chip${k === slot ? " on" : ""}" data-s="${k}" aria-pressed="${k === slot}" data-no-i18n>${esc(short(c))}</button>`).join("") + (cars.length < MAX ? `<button type="button" class="fx-chip${slot >= cars.length ? " on" : ""}" data-s="${cars.length}" aria-pressed="${slot >= cars.length}">+ ${T("Ajouter")}</button>` : "") + (cars.length > 2 && slot < cars.length ? `<button type="button" class="fx-clear" data-rm>${T("Retirer")}</button>` : "");
      list.innerHTML = res.length ? res.map((c) => `<button type="button" class="du-opt" data-pick="${esc(c.id)}"><img src="${esc(pic(c))}" alt="" loading="lazy" data-fallback="car"><span><b data-no-i18n>${esc(c.brand + " " + short(c))}</b><small>${esc(c.years || "")} · ${c.stats.power || "?"} ch</small></span></button>`).join("") : `<p class="bq-ab">${T("Aucune voiture trouvée.")}</p>`; list.scrollTop = 0;
    };
    q.addEventListener("input", paint); paint();
    o.addEventListener("click", (e) => {
      const ids = cars.map((c) => c.id), s = e.target.closest("[data-s]"), p = e.target.closest("[data-pick]");
      if (s) { slot = Number(s.dataset.s); paint(); } else if (e.target.closest("[data-rm]")) { ids.splice(slot, 1); o.close(); go(ids); } else if (p) { ids[Math.min(slot, ids.length)] = p.dataset.pick; o.close(); go(ids); }
    });
    if (matchMedia("(hover: hover)").matches) q.focus();
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("#compare-root [data-cx-slot]"); if (b) pick(Number(b.dataset.cxSlot)); });
    ctx.Router.register("compare", { enter: async (p) => {
      try { await ctx.catReady; } catch (_) { /* catalogue partiel */ }
      if (!ctx.Router.is("compare")) return; const want = p.ids ? String(p.ids).split(",") : window.MAApp.getCompare();
      cars = Array.from(new Set(want)).map((id) => ctx.carsById.get(id)).filter(Boolean).slice(0, MAX); if (p.ids && cars.length) window.MAApp.setCompare(cars.map((c) => c.id)); draw();
    }, leave: () => { const r = $("compare-root"); if (r) r.innerHTML = ""; } });
  });
})();
