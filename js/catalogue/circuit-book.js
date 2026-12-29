/**
 * MOTORAUTO — circuits du catalogue (#/catalogue/circuits) : la liste, avec recherche, pays et tri. Un circuit (et sa carte du jeu) n'apparaît qu'avec une photo,
 *   posée dans l'administration (Voitures › Circuits) : config/circuitPhotos { map: { "ci-…": url } }, gardée aussi sur l'appareil pour un affichage immédiat.
 * Les fiches (histoire, palmarès, records) sont dans js/circuits/circ-data.js, chargé à la demande ; la page d'un circuit est dessinée par js/game/circuits.js.
 *   window.MA.circBook = { load() → promesse, list() → [{ id, key, name, cc, country, d }], get(clé) → circuit ou undefined, trace(id) → svg ou "", photos() → promesse, put(idCarte, url), all() → tous, photo ou non }
 */
(function () {
  "use strict";
  let C = null, all = null;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), $ = (id) => document.getElementById(id);
  const PAYS = { ae: "Émirats arabes unis", ar: "Argentine", at: "Autriche", au: "Australie", az: "Azerbaïdjan", be: "Belgique", bh: "Bahreïn", br: "Brésil", ca: "Canada", ch: "Suisse", cn: "Chine", cz: "Tchéquie", de: "Allemagne", es: "Espagne", fr: "France", gb: "Royaume-Uni", hu: "Hongrie", in: "Inde", it: "Italie", jp: "Japon", kr: "Corée du Sud", mc: "Monaco", mx: "Mexique", my: "Malaisie", nl: "Pays-Bas", pt: "Portugal", qa: "Qatar", ru: "Russie", sa: "Arabie saoudite", se: "Suède", sg: "Singapour", tr: "Turquie", us: "États-Unis", za: "Afrique du Sud" };
  /** même clé que les chronos des pilotes, quand le nom de la carte ne suffit pas à la retrouver ; vide : clé propre */
  const KEYS = { hockenheim: "hockenheimring grand prix", silverstone: "silverstone grand prix", monza: "monza autodromo nazionale", suzuka: "suzuka circuit complet", sepang: "sepang international grand prix", "marina-bay": "marina bay circuit urbain", cota: "circuit of the americas austin", miami: "miami international autodrome", "le-mans": "le mans 24 heures circuit complet", "goodwood-hill": "goodwood festival of speed montee", daytona: "daytona road course", sebring: "sebring international", "long-beach": "streets of long beach", "mille-miglia": "mille miglia parcours", valencia: "valencia ricardo tormo", brno: "brno masaryk", motegi: "motegi road course", tsukuba: "tsukuba circuit 2000", okayama: "okayama international", "las-vegas": "", "spa-old": "" };
  const load = () => Promise.all([window.MALazy ? window.MALazy.load("circuits") : null, photos()]);
  // ---- photos
  const LS = "ma_circ_ph", G0 = window.MAGameCore; let shots = {}, job = null, got = 0;
  const use = (m) => { shots = m || {}; G0.setCircuits(shots); try { localStorage.setItem(LS, JSON.stringify(shots)); } catch (_) { /* ignoré */ } };
  try { shots = JSON.parse(localStorage.getItem(LS) || "{}") || {}; } catch (_) { shots = {}; }
  G0.setCircuits(shots);
  function photos(force) {
    if (job && !force && Date.now() - got < 300000) return job; got = Date.now();
    return (job = window.MAFB.db.collection("config").doc("circuitPhotos").get().then((s) => use(s.exists && s.data().map), () => { got = 0; }));
  }
  const put = (id, url) => { const m = Object.assign({}, shots); if (url) m[id] = url; else delete m[id]; use(m); };
  const photo = (c) => (C && C.safeUrl(shots["ci-" + c.id] || "")) || "";
  /** un tracé (png, svg…) se montre en entier sur fond blanc ; une vraie photo (jpg) remplit le cadre */
  const plan = (u) => !!u && !/\.jpe?g(?:$|[?#&])/i.test(u) && !/firebasestorage/.test(u);
  const list = () => every().filter(photo);
  function every() {
    if (all) return all; const D = window.MA.circData, G = window.MAGameCore, M = window.MACircuits; if (!D || !G) return [];
    all = G.CIRCUIT_CARDS.map((r) => { const id = r[0].slice(3), c = id in KEYS ? null : M && M.canon(r[1]); return { id, key: KEYS[id] || (c ? c.key : "ci " + id.replace(/-/g, " ")), name: r[1].replace(/\s*\((?!Grand Prix)[^)]*\)$/, ""), cc: r[2], country: PAYS[r[2]] || "", d: D[id] }; }).filter((x) => x.d).sort((a, b) => a.name.localeCompare(b.name, "fr"));
    return all;
  }
  const get = (key) => every().find((c) => c.key === key || c.id === key);
  const trace = (id, cls) => { const d = (window.MACircuitTraces || {})["ci-" + id]; return d ? `<svg class="${cls || "ck-tr"}" viewBox="-4 -4 108 108" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linejoin="round" stroke-linecap="round"/></svg>` : ""; };
  const art = () => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && A.circuits ? A.circuits() : ""; };
  const year = (c) => Number((/\d{4}/.exec(c.d.o || "") || [0])[0]);

  const st = { q: "", country: "all", kind: "all", sort: "az" }; let fx = null, found = 0;
  const KIND = { f1: (c) => !!c.d.g, end: (c) => !!c.d.e, old: (c) => year(c) > 0 && year(c) < 1950 };
  function rows() {
    const w = C.normalize(st.q).trim().split(/\s+/).filter(Boolean), by = { az: () => 0, len: (a, b) => b.d.l - a.d.l, old: (a, b) => year(a) - year(b) }[st.sort];
    return list().filter((c) => (st.country === "all" || c.country === st.country) && (st.kind === "all" || KIND[st.kind](c)) && w.every((x) => C.normalize(c.name + " " + c.country).includes(x))).sort((a, b) => by(a, b) || a.name.localeCompare(b.name, "fr"));
  }
  function draw() {
    const box = $("cb-list"); if (!box) return; const l = rows(), esc = C.esc; found = l.length;
    box.innerHTML = l.length ? `<div class="en-g ck-g">${l.map((c) => `<a class="en-c" href="#/circuit/${encodeURIComponent(c.key)}"><span class="en-p${plan(photo(c)) ? " plan" : ""}"><img src="${esc(photo(c))}" alt="" loading="lazy" decoding="async" data-fallback="car"><em data-no-i18n>${esc(String(c.d.l).replace(".", ","))} km</em></span><span class="en-t"><b data-no-i18n>${esc(c.name)}</b><small>${esc([T(c.country), year(c) || ""].filter(Boolean).join(" · "))}</small></span></a>`).join("")}</div>` : `<div class="empty-note">${T(list().length ? "Aucun circuit ne correspond." : "Les premiers circuits arrivent bientôt.")}</div>`;
    if (fx) fx.paint();
  }
  function page() {
    const root = $("circuits-root"); if (!root) return; const l = list(), cn = {}; l.forEach((c) => { cn[c.country] = (cn[c.country] || 0) + 1; });
    root.innerHTML = `<div class="bq">${window.MA.rankHero({ small: "Circuits du catalogue", big: String(l.length), text: T("Histoire, palmarès et records des grands circuits."), art: "circuits", actions: `<button type="button" data-cb-rnd>${T("Au hasard")}</button><a href="#/classement/circuits">${T("Chronos des pilotes")}</a>` })}<section class="bq-s"><div id="cb-fx"></div><div id="cb-list"></div></section></div>`;
    fx = window.MAFilters.mount($("cb-fx"), { search: { id: "cb-q", key: "q", ph: "Un circuit, un pays…", label: "Rechercher un circuit" }, quick: "kind", noun: ["circuit", "circuits"], count: () => found, def: { sort: "az" }, get: () => st, set: (k, v, quiet) => { st[k] = v; if (!quiet) draw(); }, apply: draw,
      groups: [{ key: "kind", label: "Type", opts: [["all", "Tous"], ["f1", "Formule 1"], ["end", "Endurance"], ["old", "Avant 1950"]] }, { key: "country", label: "Pays", opts: [["all", "Tous"]].concat(Object.keys(cn).sort((a, b) => cn[b] - cn[a] || a.localeCompare(b, "fr")).map((c) => [c, c])) }], sort: { key: "sort", opts: [["az", "Nom (A-Z)"], ["len", "Les plus longs"], ["old", "Les plus anciens"]] } });
    draw(); root.querySelector("[data-cb-rnd]").onclick = () => { if (l.length) location.hash = "#/circuit/" + encodeURIComponent(l[Math.floor(Math.random() * l.length)].key); };
  }
  window.MA.circBook = { load, list, get, trace, art, photos, put, photo, plan, all: every };
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    ctx.Router.register("circuits", { enter: () => { const go = () => { if (ctx.Router.is("circuits")) page(); }; load().then(go, go); } });
    photos();
  });
})();
