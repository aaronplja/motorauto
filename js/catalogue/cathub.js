/**
 * MOTORAUTO — catalogue : l'entrée (#/catalogue) propose Véhicules, Moteurs, Circuits, Comparer et Magazine des marques (js/catalogue/brand-page.js) ; les revues d'époque s'ajoutent dès qu'il y en a une ;
 * liste des moteurs (#/catalogue/moteurs) et des magazines d'époque (#/catalogue/magazines).
 *
 * Pour ajouter un magazine : ajouter une ligne à MAGAZINES ci-dessous (voir le format) ; la couverture est une URL https:// ou un fichier img/….
 */
(function () {
  "use strict";
  let C = null;
  const $ = (id) => document.getElementById(id);
  /** { id, title, issue: "n° 12", date: "1987-03", cover: "img/mag/…jpg", url: lien de lecture (facultatif), note: texte court (facultatif) } */
  const MAGAZINES = [];
  const ICO = {
    car: '<svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 29l3-9a4 4 0 0 1 3.8-2.7h20.4A4 4 0 0 1 38 20l3 9v6h-5v-3H12v3H7z"/><circle cx="14" cy="27" r="1.5"/><circle cx="34" cy="27" r="1.5"/></svg>',
    eng: '<svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 14h14l3 4h5v6h3v8h-3v4H17l-4-5H9V22h5z"/><path d="M20 14v-4h8v4M19 25h10"/></svg>',
    mag: '<svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="10" y="6" width="26" height="36" rx="3"/><path d="M36 14h4v24a4 4 0 0 1-4 4M16 14h14M16 21h14M16 28h8"/></svg>'
  };
  function hub() {
    const root = $("cathub-root"); if (!root) return;
    const HA = window.MAEmoji && window.MAEmoji.hubArt, off = (id) => !!(window.MA.pages && window.MA.pages.off(id));   // page désactivée : pas de tuile, la grille reste pleine
    /** tuile illustrée (dessin dans js/game/hub-art.js, couleurs du thème) ; sans dessin : l'ancienne icône */
    const tile = (href, ico, t, s, key) => HA && HA[key] ? `<a class="hub-tile hub-art-tile hub-art-s hub-art-c" href="${href}">${HA[key]()}<span class="hub-txt"><b>${t}</b><small>${s}</small></span></a>` : `<a class="hub-tile" href="${href}"><i class="hub-ico hub-ico-svg" aria-hidden="true">${ico}</i><b>${t}</b><small>${s}</small></a>`;
    root.innerHTML = `<div class="hub-grid">
      ${tile("#/catalogue/vehicules", ICO.car, "Véhicules", "Toutes les voitures.", "vehicules")}
      ${off("moteurs") ? "" : tile("#/catalogue/moteurs", ICO.eng, "Moteurs", "Tous les moteurs.", "moteurs")}
      ${!off("circuits") && (window.MAGameCore.circuitRows().length || C.isAdmin) ? tile("#/catalogue/circuits", ICO.eng, "Circuits", "Histoire et records.", "circuits") : ""}
      ${off("comparateur") ? "" : tile("#/comparer", ICO.car, "Comparer", "Deux voitures face à face.", "comparer")}
      ${off("marques") ? "" : tile("#/catalogue/marques", ICO.mag, "Magazine des marques", "Histoire et palmarès.", "magazines")}
      ${MAGAZINES.length ? tile("#/catalogue/magazines", ICO.mag, "Magazines", "Revues d'époque.", "magazines") : ""}
    </div>`;
  }
  // ---- moteurs
  const best = (it) => it.variants.slice().sort((a, b) => b.power - a.power)[0];
  const TAGS = [[/\bV ?(\d{1,2})\b/i, (m) => "V" + m[1]], [/\bW ?(12|16)\b/i, (m) => "W" + m[1]], [/boxer|flat[- ]?(\d)/i, () => "Boxer"], [/bi-?turbo|twin-?turbo/i, () => "Bi-turbo"], [/turbo/i, () => "Turbo"], [/compresseur|supercharg/i, () => "Compresseur"], [/diesel|tdi|hdi|dci|cdi/i, () => "Diesel"], [/hybrid|hybride/i, () => "Hybride"], [/électrique|electric|\bev\b|kwh/i, () => "Électrique"], [/rotatif|wankel/i, () => "Rotatif"]];
  const tagsOf = (it) => { const s = [it.label, it.code].concat(it.variants.map((v) => v.name)).join(" "), out = []; TAGS.forEach(([re, f]) => { const m = s.match(re); if (m) { const t = f(m); if (out.indexOf(t) < 0 && !(t === "Turbo" && out.indexOf("Bi-turbo") >= 0)) out.push(t); } }); return out; };
  const dispOf = (it) => { const m = String(it.label).match(/(\d)[.,](\d)\s*(?:l\b|L\b|litres?|\s|$)/); return m ? m[1] + "," + m[2] + " L" : ""; };
  let enginesAll = null, enginesFor = null;
  function engineList() {
    if (!enginesAll || enginesFor !== C.cars) {
      enginesFor = C.cars;
      enginesAll = Array.from(window.MA.buildEngineIndex(C.cars).values()).map((it) => { const cars = Array.from(new Map(it.cars.map((x) => [x.car.id, x.car])).values()), b = best(it) || {}, top = it.cars.slice().sort((x, y) => (Number(y.engine.power) || 0) - (Number(x.engine.power) || 0)).map((x) => x.car).find((c) => C.safeUrl(c.image || "")) || cars[0]; return { it, n: cars.length, top, brands: Array.from(new Set(cars.map((c) => window.MA.brandGroup ? window.MA.brandGroup(c.brand) : c.brand))).filter(Boolean), p: b.power || 0, tags: tagsOf(it), disp: dispOf(it), hay: C.normalize([it.label, it.code, it.variants.map((v) => v.name).join(" "), tagsOf(it).join(" "), Array.from(new Set(cars.map((c) => c.brand))).join(" ")].join(" ")) }; });
      enginesAll.sort((a, b) => b.n - a.n || b.p - a.p || a.it.label.localeCompare(b.it.label, "fr"));
    }
    return enginesAll;
  }
  const st = { q: "", arch: "all", brand: "all", pw: "all", fav: "all", sort: "n", max: 24 }, T = (x) => (window.MAI18n ? window.MAI18n.t(x) : x), nf = (n) => Number(n || 0).toLocaleString("fr-FR");
  const ARCH = ["V6", "V8", "V10", "V12", "W12", "W16", "Boxer", "Turbo", "Bi-turbo", "Compresseur", "Diesel", "Hybride", "Électrique", "Rotatif"], PW = [["150", "Moins de 150 ch", 0, 150], ["300", "150 à 299 ch", 150, 300], ["500", "300 à 499 ch", 300, 500], ["max", "500 ch et plus", 500, 1e9]];
  const SORT = { n: (a, b) => b.n - a.n || b.p - a.p, p: (a, b) => b.p - a.p || b.n - a.n, az: () => 0 };
  let fx = null, found = 0;
  function engineRows() {
    const words = C.normalize(st.q).trim().split(/\s+/).filter(Boolean), p = PW.find((x) => x[0] === st.pw);
    return engineList().filter((e) => words.every((w) => e.hay.indexOf(w) >= 0) && (st.arch === "all" || e.tags.indexOf(st.arch) >= 0) && (st.brand === "all" || e.brands.indexOf(st.brand) >= 0) && (!p || (e.p >= p[2] && e.p < p[3])) && (st.fav === "all" || C.isFav("m:" + e.it.key)))
      .sort((a, b) => SORT[st.sort](a, b) || a.it.label.localeCompare(b.it.label, "fr"));
  }
  /** catalogue des moteurs : résumé, filtres du site, puis une tuile par moteur avec la voiture la plus puissante qui l'utilise */
  function engines() {
    const root = $("engines-root"); if (!root) return; const all = engineList(), strong = all.reduce((m, e) => (e.p > m.p ? e : m), { p: 0 }), HA = window.MAEmoji && window.MAEmoji.hubArt, esc = C.esc;
    root.innerHTML = `<div class="bq en"><section class="bq-w pj-hero"><div class="bq-wt"><small>${T("Moteurs du catalogue")}</small><b>${nf(all.length)}</b><p>${T("Touche un moteur pour voir ses chiffres et les voitures qui le partagent.")}</p>${strong.it ? `<div class="bq-wa"><a href="#/moteur/${encodeURIComponent(strong.it.key)}">${T("Record")} : ${nf(strong.p)} ch</a></div>` : ""}</div>${HA && HA.moteurs ? HA.moteurs() : ""}</section><section class="bq-s"><div id="en-fx"></div><div id="en-list"></div></section></div>`;
    const have = new Set(all.flatMap((e) => e.tags)), brands = Array.from(new Set(all.flatMap((e) => e.brands))).sort((a, b) => a.localeCompare(b, "fr"));
    fx = window.MAFilters.mount($("en-fx"), {
      search: { id: "engines-q", key: "q", ph: "Un moteur, un code…", label: "Rechercher un moteur" }, quick: "arch", noun: ["moteur", "moteurs"], count: () => found, def: { sort: "n" },
      get: () => st, set: (k, v, quiet) => { st[k] = v; st.max = 24; if (!quiet) list(); }, apply: () => list(),
      groups: [{ key: "arch", label: "Architecture", opts: [["all", "Tous"]].concat(ARCH.filter((x) => have.has(x)).map((x) => [x, x])) }, { key: "pw", label: "Puissance", opts: [["all", "Toutes"]].concat(PW.map((x) => [x[0], x[1]])) }, { key: "fav", label: "Favoris", opts: [["all", "Tous"], ["1", "Mes favoris"]] }, { key: "brand", label: "Marque", type: "logos", opts: [["all", "Toutes"]].concat(brands.map((x) => [x, x])) }],
      sort: { key: "sort", opts: [["n", "Les plus partagés"], ["p", "Les plus puissants"], ["az", "Nom (A-Z)"]] }
    });
    list();
  }
  /** un moteur en couverture (js/catalogue/mag-card.js) : la voiture la plus puissante qui l'utilise, et le logo de sa marque */
  function card(e) {
    const sub = [e.it.code, e.disp].filter(Boolean).concat(e.tags).filter((x, i, a) => a.indexOf(x) === i && (x === e.it.code || C.normalize(e.it.label).indexOf(C.normalize(x)) < 0)).slice(0, 3).join(" · ") || e.brands.slice(0, 2).join(", ");
    return window.MA.magCard({ href: "#/moteur/" + encodeURIComponent(e.it.key), img: C.safeUrl(e.top && e.top.image), title: e.it.label, sub, brand: e.top ? e.top.brand : e.brands[0], text: e.top ? e.top.brand + " " + String(e.top.model).replace(/\s*\(.*$/, "") : "",
      foot: [e.p ? nf(e.p) + " " + T("ch") : "", e.n + " " + T(e.n > 1 ? "voitures" : "voiture")].filter(Boolean).join(" · "), fav: { id: "m:" + e.it.key, on: C.isFav("m:" + e.it.key) }, manage: C.isAdmin ? `data-mg-eng="${C.esc(e.it.key)}"` : "" });
  }
  function list() {
    const box = $("en-list"); if (!box) return; const l = engineRows(), esc = C.esc; found = l.length;
    box.innerHTML = l.length ? `<div class="bm-g">${l.slice(0, st.max).map(card).join("")}</div>${l.length > st.max ? `<button type="button" class="cta-btn btn-ghost en-more" data-en-more>${T("Voir plus")}</button>` : ""}` : `<div class="empty-note">${T("Aucun moteur ne correspond.")}</div>`;
    if (fx) fx.paint();
  }
  // ---- magazines
  function magazines() {
    const root = $("magazines-root"); if (!root) return;
    const esc = C.esc;
const HA = window.MAEmoji && window.MAEmoji.hubArt, n = MAGAZINES.length;
    root.innerHTML = `<div class="bq en"><section class="bq-w pj-hero"><div class="bq-wt"><small>${T("Magazines")}</small>${n ? `<b>${nf(n)}</b><p>${T("Essais, comparatifs et publicités d'époque.")}</p>` : `<b class="mg-soon">${T("Bientôt")}</b><p>${T("On y retrouvera des numéros d'époque : essais, comparatifs et publicités d'origine.")}</p>`}</div>${HA && HA.magazines ? HA.magazines() : ""}</section>${n ? `<div class="en-g mg-g">${MAGAZINES.map((m) => { const img = C.safeUrl(m.cover || ""), u = m.url && C.safeUrl(m.url), tag = u ? "a" : "div"; return `<${tag} class="en-c"${u ? ` href="${esc(u)}" target="_blank" rel="noopener noreferrer"` : ""}><span class="en-p">${img ? `<img src="${esc(img)}" alt="" loading="lazy" data-fallback="car">` : `<span class="mg-ph" aria-hidden="true">${HA && HA.magazines ? HA.magazines() : ""}</span>`}${m.date ? `<em>${esc(String(m.date).slice(0, 4))}</em>` : ""}</span><span class="en-t"><b>${esc(m.title)}</b><small>${esc([m.issue, m.date].filter(Boolean).join(" · "))}</small>${m.note ? `<span class="mg-n">${esc(m.note)}</span>` : ""}</span></${tag}>`; }).join("")}</div>`
      : `<section class="bq-s"><header class="bq-h"><h2>${T("En attendant")}</h2></header><div class="hub-grid mg-l">${[["#/catalogue/vehicules", "Véhicules", "Toutes les voitures.", "vehicules"], ["#/frise", "Frise chronologique", "Les voitures rangées par année.", "historique"]].map((x) => `<a class="hub-tile hub-art-tile" href="${x[0]}">${HA && HA[x[3]] ? HA[x[3]]() : ""}<div class="hub-txt"><b>${T(x[1])}</b><small>${T(x[2])}</small></div></a>`).join("")}</div></section>`}</div>`;
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    const after = (fn) => (p) => { ctx.catReady.then(fn).catch(fn); };
    ctx.Router.register("cathub", { enter: after(hub) }); if (window.MA.pages) window.MA.pages.onChange(() => { if (ctx.Router.is("cathub")) hub(); });
    ctx.Router.register("engines", { enter: after(() => { if ($("en-list") && enginesFor === C.cars) list(); else engines(); }) });
    ctx.Router.register("magazines", { enter: magazines });
    document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("[data-en-more]")) { st.max += 24; list(); } });
  });
})();
