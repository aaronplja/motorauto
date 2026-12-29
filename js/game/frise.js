/**
 * MOTORAUTO — frise chronologique (#/frise, #/frise/1980) : une décennie à la fois, de haut en bas.
 * En haut, la décennie dans la mise en page des fiches (js/catalogue/fiche-mag.js) : photo de sa voiture la plus puissante, chiffres, glisser pour changer d'époque.
 * Dessous, les années à la suite, chacune avec ses voitures ; au-delà de quatre, un bouton montre le reste. Filtres : marque, pays, catégorie.
 */
(function () {
  "use strict";
  const G = window.MAGameCore, MAX = 4;
  let C = null, fx = null, shown = 0, want = 0; const st = { brand: "", country: "", cat: "", dec: "" }, def = { brand: "", country: "", cat: "", dec: "" }, open = new Set();
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), $ = (id) => document.getElementById(id), nf = (n) => Number(n || 0).toLocaleString("fr-FR");
  const pic = (c) => C.safeUrl((c.images && c.images[0]) || c.image || "") || "", num = (c, k) => Number((c.stats || {})[k]) || 0, short = (c) => String(c.model || "").replace(/\s*\(.*$/, "");
  const link = (d) => "/frise/" + d;

  const all = () => C.cars.filter((c) => (!st.brand || G.familyOf(c.brand) === st.brand) && (!st.country || G.countryOf(c.brand) === st.country) && (!st.cat || c.category === st.cat)).map((c) => ({ c, y: G.yearOf(c) })).filter((x) => x.y > 1880);
  /** { 1980: [{ c, y }] } dans l'ordre des années */
  function decades() { const o = {}; all().forEach((x) => { const d = Math.floor(x.y / 10) * 10; (o[d] = o[d] || []).push(x); }); return o; }
  const best = (l, k) => l.reduce((m, x) => (num(x.c, k) > (m ? num(m.c, k) : 0) ? x : m), null);

  function draw() {
    const top = $("fr-top"), host = $("fr-body"); if (!host) return;
    const D = decades(), keys = Object.keys(D).map(Number); shown = keys.reduce((s, k) => s + D[k].length, 0);
    if (!keys.length) { top.innerHTML = ""; host.innerHTML = `<div class="empty-note">${T("Aucune voiture pour ces critères.")}</div>`; fx.paint(); return; }
    // décennie demandée, sinon la plus proche qui a des voitures ; à l'arrivée : les années 1980
    const near = (y) => keys.reduce((m, k) => (Math.abs(k - y) < Math.abs(m - y) ? k : m)), dec = near(want || 1980), l = D[dec].sort((a, b) => a.y - b.y || a.c.brand.localeCompare(b.c.brand, "fr"));
    st.dec = def.dec = String(dec); const p = best(l, "power"), v = best(l, "speed"), star = [p, v].find((x) => x && pic(x.c)) || l.find((x) => pic(x.c)) || l[0], Z = window.MAFicheMag, i = keys.indexOf(dec);
    const go = (x) => `data-fr-car="${C.esc(x.c.id)}"`;
    top.innerHTML = Z.hero({ src: pic(star.c), alt: star.c.brand + " " + short(star.c), lead: `<span>${T("En photo")} : <a href="#/voiture/${encodeURIComponent(star.c.id)}" data-no-i18n>${C.esc(star.c.brand + " " + short(star.c))}</a></span>`, title: T("Années") + " " + dec,
      nums: [[nf(l.length), "", l.length > 1 ? "voitures" : "voiture"], p && [nf(num(p.c, "power")), "ch", "la plus puissante"], v && [nf(num(v.c, "speed")), "km/h", "la plus rapide"]].filter(Boolean), text: "", chips: [],
      acts: [p && ["car", "La plus puissante", go(p)], v && ["star", "La plus rapide", go(v)], ["tune", "Au hasard", "data-fr-rnd"]].filter(Boolean), share: "data-fr-share" });
    const Y = new Map(); l.forEach((x) => { if (!Y.has(x.y)) Y.set(x.y, []); Y.get(x.y).push(x.c); });
    const card = (c) => `<a class="fz-c" href="#/voiture/${encodeURIComponent(c.id)}"><img src="${C.esc(pic(c) || window.MA.FALLBACK_CAR)}" alt="" loading="lazy" decoding="async" data-fallback="car"><span data-no-i18n><b>${C.esc(short(c))}</b><small>${C.esc(c.brand)}${num(c, "power") ? " · " + nf(num(c, "power")) + " ch" : ""}</small></span></a>`;
    host.innerHTML = `<ol class="fz">${Array.from(Y).map(([y, cs]) => { const more = cs.length > MAX && !open.has(y); return `<li class="fz-y"><h2>${y}</h2><div class="fz-g">${(more ? cs.slice(0, MAX) : cs).map(card).join("")}</div>${more ? `<button type="button" class="fz-m" data-fr-more="${y}">${T("Voir les")} ${cs.length - MAX} ${T(cs.length - MAX > 1 ? "autres voitures" : "autre voiture")}</button>` : ""}</li>`; }).join("")}</ol>${keys[i + 1] ? `<button type="button" class="cta-btn fill-btn fz-n" data-fr-next="${keys[i + 1]}">${T("Continuer")} : ${T("les années")} ${keys[i + 1]}</button>` : ""}`;
    fx.paint();
    Z.show({ key: "d" + dec, page: "page-timeline", src: pic(star.c), words: ["Décennie précédente", "Décennie suivante", "Suivante"], near: (d) => { if (keys.length < 2) return null; const k = keys[(i + d + keys.length) % keys.length], b = best(D[k], "power") || D[k][0]; return { path: link(k), src: pic(b.c), title: T("Années") + " " + k }; } });
  }
  function shell() {
    const root = $("timeline-root"); if (!root) return;
    const uniq = (f) => Array.from(new Set(C.cars.map(f))).filter(Boolean).sort((a, b) => a.localeCompare(b, "fr")), any = (l, list) => [["", l]].concat(list), D0 = Array.from(new Set(all().map((x) => Math.floor(x.y / 10) * 10))).sort();
    root.innerHTML = `<div class="fv fv-m fz-r"><div id="fr-top"></div><div id="fr-fx" data-fr-dec></div><div id="fr-body"></div></div>`;
    fx = window.MAFilters.mount($("fr-fx"), { quick: "dec", noun: ["voiture", "voitures"], count: () => shown, quiet: true, def, get: () => st,
      set: (k, v, quiet) => { if (k === "dec") { if (!quiet) C.Router.go(link(v), { replace: true }); return; } st[k] = v; open.clear(); if (!quiet) draw(); }, apply: draw,
      groups: [{ key: "dec", label: "Décennies", opts: () => D0.map((d) => [String(d), String(d)]) }, { key: "cat", label: "Catégorie", opts: any("Toutes", uniq((c) => c.category).map((c) => [c, c])) }, { key: "country", label: "Pays", opts: any("Tous", G.COUNTRIES.map((k) => [k.id, k.label])) }, { key: "brand", label: "Marque", type: "logos", opts: any("Toutes", uniq((c) => G.familyOf(c.brand)).map((b) => [b, b])) }] });
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-fr-car], [data-fr-rnd], [data-fr-share], [data-fr-more], [data-fr-next]"); if (!b || !C) return; const d = b.dataset;
    if (d.frCar) C.Router.go("/voiture/" + encodeURIComponent(d.frCar));
    else if ("frRnd" in d) { const l = decades()[st.dec] || []; if (l.length) C.Router.go("/voiture/" + encodeURIComponent(l[Math.floor(Math.random() * l.length)].c.id)); }
    else if ("frShare" in d) window.MAFicheMag.share(T("Années") + " " + st.dec, link(st.dec));
    else if (d.frNext) { C.Router.go(link(d.frNext), { replace: true }); window.scrollTo({ top: 0, behavior: "auto" }); }
    else { const li = b.closest("li"), i = Array.from(li.parentNode.children).indexOf(li); open.add(Number(d.frMore)); draw(); const a = document.querySelectorAll(".fz-y")[i].querySelectorAll("a")[MAX]; if (a) a.focus({ preventScroll: true }); }
  });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    ctx.Router.register("timeline", { enter: async (p) => { try { await ctx.catReady; } catch (_) { /* catalogue partiel */ } want = Number((p || {}).dec) || Number(st.dec) || 0; if (!$("fr-body")) shell(); open.clear(); draw(); }, leave: () => { const r = $("timeline-root"); if (r) r.innerHTML = ""; fx = null; } });
  });
})();
