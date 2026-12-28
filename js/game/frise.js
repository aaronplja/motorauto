/**
 * MOTORAUTO — frise chronologique (#/frise) : toutes les voitures du catalogue posées sur une règle des années,
 * filtrables par marque, pays, catégorie ou texte (un modèle = sa recherche). Chaque vignette ouvre la fiche.
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  let C = null, st = { brand: "", country: "", cat: "", q: "", ppy: 24 }, fx = null, shown = 0, at = 0;
  const ZMIN = 8, ZMAX = 60;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  function filtered() {
    const q = st.q.trim().toLowerCase();
    return C.cars.filter((c) => (!st.brand || G.familyOf(c.brand) === st.brand) && (!st.country || G.countryOf(c.brand) === st.country) && (!st.cat || c.category === st.cat)
      && (!q || window.MA.matchText(c.brand + " " + c.model + " " + (c.years || ""), q))).map((c) => ({ c, y: G.yearOf(c) })).filter((x) => x.y > 1880).sort((a, b) => a.y - b.y || (a.c.id < b.c.id ? -1 : 1));
  }
  /** les commandes ne sont dessinées qu'une fois : seul le corps de la frise est refait (le curseur de zoom reste en place) */
  function shell() {
    const root = document.getElementById("timeline-root"); if (!root) return;
    const brands = Array.from(new Set(C.cars.map((c) => G.familyOf(c.brand)))).filter(Boolean).sort((a, b) => a.localeCompare(b, "fr"));
    const cats = Array.from(new Set(C.cars.map((c) => c.category))).filter(Boolean).sort();
    const all = (l, list) => [["", l]].concat(list);
    root.innerHTML = `<div id="fr-fx"></div><label class="fr-zoom">${T("Zoom")} <input type="range" id="fr-zoom" min="${ZMIN}" max="${ZMAX}" step="2" value="${st.ppy}" aria-label="${T("Zoom de la frise")}"></label><div class="bq" id="fr-body"></div>`;
    fx = window.MAFilters.mount(document.getElementById("fr-fx"), {
      search: { id: "fr-q", key: "q", ph: "Un modèle, une marque…", label: "Rechercher" }, noun: ["voiture", "voitures"], count: () => shown, quiet: true, def: { brand: "", country: "", cat: "" },
      get: () => st, set: (k, v, quiet) => { st[k] = v; if (!quiet) body(false); }, apply: () => body(false),
      groups: [{ key: "cat", label: "Catégorie", opts: all("Toutes", cats.map((c) => [c, c])) }, { key: "country", label: "Pays", opts: all("Tous", G.COUNTRIES.map((k) => [k.id, k.label])) }, { key: "brand", label: "Marque", type: "logos", opts: all("Toutes", brands.map((b) => [b, b])) }]
    });
    body();
  }
  function body(keepLeft) {
    const host = document.getElementById("fr-body"); if (!host) return;
    const items = filtered(); shown = items.length;
    if (!items.length) { host.innerHTML = `<div class="empty-note">${T("Aucune voiture pour ces critères.")}</div>`; return; }
    const ppy = st.ppy, compact = ppy < 18, W_CHIP = compact ? 14 : ppy >= 34 ? 150 : 128, LANE = compact ? 18 : 58;
    const y0 = Math.floor(items[0].y / 10) * 10, y1 = Math.ceil((items[items.length - 1].y + 1) / 10) * 10, W = (y1 - y0) * ppy + W_CHIP + 40;
    const laneEnd = [], showImg = !compact && items.length <= 160, parts = [];
    for (const { c, y } of items) {
      const x = Math.round((y - y0) * ppy + 20); let lane = 0; while (lane < laneEnd.length && laneEnd[lane] + 4 > x) lane++;
      if (lane === laneEnd.length) laneEnd.push(0); laneEnd[lane] = x + W_CHIP;
      const cat = C.esc(String(c.category || "").toLowerCase().replace(/[^a-z]/g, "")), href = `#/voiture/${encodeURIComponent(c.id)}`, ttl = C.esc(c.brand + " " + c.model + " (" + (c.years || y) + ")");
      if (compact) { parts.push([x, `<a class="fr-chip fr-mini cat-${cat}" style="left:${x}px;top:${lane * LANE}px" href="${href}" title="${ttl}" aria-label="${ttl}"></a>`]); continue; }
      const img = showImg && C.safeUrl(c.image || "") ? `<img src="${C.esc(C.safeUrl(c.image))}" alt="" loading="lazy" decoding="async" data-fallback="car">` : `<i class="fr-dot"></i>`;
      const model = String(c.model || "").replace(/\s*\(.*$/, "");
      parts.push([x, `<a class="fr-chip cat-${cat}" style="left:${x}px;top:${lane * LANE}px;width:${W_CHIP}px" href="${href}" title="${ttl}">${img}<span><b>${C.esc(model)}</b><small>${C.esc(st.brand ? "" : c.brand + " · ")}${y}</small></span></a>`]);
    }
    // décennies présentes ; on arrive sur la première qui compte au moins dix voitures, pas sur une page presque vide
    const cnt = {}; items.forEach((x) => { const d = Math.floor(x.y / 10) * 10; cnt[d] = (cnt[d] || 0) + 1; }); const dec = Object.keys(cnt).map((d) => [Number(d), cnt[d]]).sort((a, b) => a[0] - b[0]);
    const H = Math.max(1, laneEnd.length) * LANE + 8, step = ppy >= 30 ? 1 : ppy >= 14 ? 5 : 10;
    let ticks = ""; for (let y = y0; y <= y1; y += step) ticks += `<span class="fr-tick${y % 10 === 0 ? " big" : ""}" style="left:${(y - y0) * ppy + 20}px">${y % 10 === 0 || step === 1 ? y : ""}</span>`;
    const old = document.getElementById("fr-scroll");
    host.innerHTML = `<div class="fx-quick fr-dec" role="group" aria-label="${T("Aller à une décennie")}">${dec.map((d) => `<button type="button" class="fx-chip" data-fr-dec="${d[0]}">${d[0]} <small>${d[1]}</small></button>`).join("")}</div>
      <div class="fr-scroll" id="fr-scroll" tabindex="0" role="region" aria-label="${T("Frise chronologique")}"><div class="fr-ruler" style="width:${W}px">${ticks}</div><div class="fr-lanes" style="width:${W}px;height:${H}px"></div></div>
      <p class="lap-meta">${T("Fais défiler horizontalement. Les vignettes sont classées par année de sortie.")}</p>`;
    // seules les voitures proches de la partie visible existent dans la page (plus de mille vignettes sinon)
    const sc = document.getElementById("fr-scroll"), lanes = sc.querySelector(".fr-lanes"); let from = 1, to = 0, raf = 0; sc.style.scrollBehavior = "auto"; const X = (y) => (y - y0) * ppy; if (keepLeft && old) sc.scrollLeft = X(at); else sc.scrollLeft = Math.max(0, X((dec.find((d) => d[1] >= 10) || dec[0])[0])); sc.style.scrollBehavior = "";
    let want = 0; const mark = () => { at = y0 + sc.scrollLeft / ppy; const end = sc.scrollLeft >= sc.scrollWidth - sc.clientWidth - 4, y = end && want > at ? want : Math.floor((at + 1) / 10) * 10, on = dec.filter((d) => d[0] <= y).pop() || dec[0]; host.querySelectorAll("[data-fr-dec]").forEach((b) => { const v = Number(b.dataset.frDec) === on[0]; if (v === b.classList.contains("on")) return; b.classList.toggle("on", v); b.setAttribute("aria-pressed", String(v)); if (v) { const r = b.parentNode; r.scrollTo({ left: b.offsetLeft - r.offsetLeft - (r.clientWidth - b.offsetWidth) / 2 }); } }); };
    const show = () => { raf = 0; mark(); const a = sc.scrollLeft, z = a + (sc.clientWidth || innerWidth); if (a >= from + 150 && z <= to - 150 || (from <= 0 && z <= to - 150) || (to >= W && a >= from + 150)) return; from = a - 700; to = z + 700; lanes.innerHTML = parts.filter((p) => p[0] > from - W_CHIP && p[0] < to).map((p) => p[1]).join(""); };
    host.querySelector(".fr-dec").onclick = (e) => { const b = e.target.closest("[data-fr-dec]"); if (b) { want = Number(b.dataset.frDec); sc.scrollTo({ left: X(want) }); mark(); } };
    show(); sc.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(show); }, { passive: true });
  }
  let timer = 0;
  const later = (keepLeft) => { clearTimeout(timer); timer = setTimeout(() => body(keepLeft), 140); };
  function bind() {
    document.addEventListener("input", (e) => {
      if (e.target.id === "fr-zoom") { st.ppy = Math.min(ZMAX, Math.max(ZMIN, Number(e.target.value) || 22)); later(true); }
    });
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    ctx.Router.register("timeline", { enter: async () => { try { await ctx.catReady; } catch (_) { /* catalogue partiel */ } shell(); }, leave: () => { clearTimeout(timer); const r = document.getElementById("timeline-root"); if (r) r.innerHTML = ""; } });
    bind();
  });
})();
