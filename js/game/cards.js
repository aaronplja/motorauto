/**
 * MOTORAUTO — cartes à collectionner. Chaque fiche du catalogue est une carte (la collection s'agrandit toute seule quand on
 * ajoute des voitures). Les packs, la fabrication et les échanges sont décidés par le SERVEUR (Cloud Functions) : le site
 * affiche et demande, il ne peut plus s'attribuer de cartes.
 *   collections/{uid}   { owned: {carId: n}, count, specials, dust, lastPack, bonus, claimed, opened, trades, chal }   (lecture publique, écriture serveur)
 *   wishlists/{uid}     { ids: [carId], updatedAt }                                                                    (écrit par le pilote)
 *   special_cards/{id}  cartes à édition limitée créées par l'administrateur (id « sp-… »)
 *   special_grants/{id_uid}  { serials: [n°] }                                                                          (écrit par le serveur)
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  let C = null, doc = null, loadedFor = null, loadedAt = 0, busy = false, filter = "all", rarFilter = "all", query = "", wish = null, notice = "";
  let specials = new Map(), specialsAt = 0;
  const RAR = G.RAR, ORDER = G.ORDER, RC = { common: "#64748b", rare: "#1d63d8", epic: "#7c2fd0", legendary: "#e08a00", shiny: "#00a3ad", mythic: "#8c1535" };   // couleur de chaque rareté dans les filtres
  const day = () => G.dayKey();

  // ------------------------------------------------------------------ cartes
  let rarityMap = new Map(), numbering = new Map(), sig = "";
  function indexCars() {
    const cars = C.cars, s = cars.length + ":" + (cars[cars.length - 1] || {}).id;
    if (s === sig) return;
    sig = s; numbering = new Map();
    rarityMap = G.computeRarities(cars.map((c) => ({ id: c.id, power: c.stats.power, speed: c.stats.speed || 0, zero: c.stats.zero || 0, name: (c.brand + " " + c.model).trim(), brand: c.brand, category: c.category, year: G.yearOf(c), ic: c.indexIC || "", ip: c.indexIP || "" })));
    cars.forEach((c, i) => numbering.set(c.id, i + 1));
  }
  let rarOv = {}, rarAuto = {};
  let cardPct = {}, pctTotal = 0;
  async function loadCardPct() { try { const s = await C.db.collection("config").doc("cardStats").get(); if (s.exists) { cardPct = s.data().map || {}; pctTotal = s.data().total || 0; } } catch (_) { /* pas de stats */ } }
  const pctHtml = (id) => pctTotal >= 5 ? `<p class="tcg-hint cg-realpct">Possédée par <b>${String(cardPct[id] || 0).replace(".", ",")} %</b> des pilotes</p>` : "";
  async function loadRarOv() { const circ = window.MA.circBook ? window.MA.circBook.photos() : null; loadCardPct(); await circ; try { const a = await C.db.collection("config").doc("rarityAuto").get(); rarAuto = a.exists && a.data().map ? a.data().map : {}; } catch (_) { /* calcul local */ } try { const s = await C.db.collection("config").doc("rarities").get(); rarOv = s.exists && s.data().map ? s.data().map : {}; } catch (_) { /* pas de surcharge */ } }
  const rarityOf = (car) => { if (car.mine) return "mine"; if (car.special) return "special"; if (car.circuit || car.livery) { const o = rarOv[car.id]; return o && ORDER.indexOf(o) >= 0 ? o : car.rar; } indexCars(); const o = rarOv[car.id]; if (o && ORDER.indexOf(o) >= 0) return o; const sv = rarAuto[car.id]; if (sv && ORDER.indexOf(sv) >= 0) return sv; return rarityMap.get(car.id) || "common"; };
  const numberOf = (car) => { indexCars(); return numbering.get(car.id) || 0; };
  /** une carte, qu'elle vienne du catalogue ou d'une édition limitée */
  function cardObj(id) {
    const sp = specials.get(id);
    if (sp) return { id, brand: sp.edition || "Édition limitée", model: sp.name || id, image: sp.image || "", images: Array.isArray(sp.images) ? sp.images.slice(0, 12) : [], category: "", years: "", stats: { power: Number(sp.power) || 0, speed: Number(sp.speed) || 0, zero: Number(sp.zero) || null }, special: sp };
    if (G.isLivery && G.isLivery(id)) { const r = G.LIVERIES.find((x) => x[0] === id), base = r && C.carsById.get(r[1]); return base ? Object.assign({}, base, { id, livery: true, baseId: r[1], liveryName: r[2], rar: r[3], model: String(base.model || "").replace(/\s*\(.*$/, "") + " · " + r[2] }) : null; }
    if (G.isCircuit && G.isCircuit(id)) { const c = G.CIRCUIT_BY_ID.get(id), ph = G.circuitPhoto(id); return c && ph ? Object.assign({}, c, { image: ph, images: [], category: "Circuit", years: String(c.since), stats: { power: 0, speed: 0, zero: null } }) : null; }
    return C.carsById.get(id) || null;
  }
  const circNo = (car) => { const i = G.CIRCUIT_CARDS.findIndex((r) => r[0] === car.id); return "C" + String(i + 1).padStart(2, "0"); };
  /** illustration d'un circuit sans tracé officiel : ruban d'asphalte généré à partir de l'identifiant (stable, jamais présenté comme le vrai plan) */
  function illusSvg(car) {
    let h = 2166136261; for (const ch of car.id) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const rnd = () => { h = (Math.imul(h, 1664525) + 1013904223) >>> 0; return h / 4294967296; };
    const kind = /daytona|talladega|indianapolis/.test(car.id) ? "oval" : /pikes|goodwood-hill/.test(car.id) ? "hill" : /mille|targa|pescara|charade|nordschleife|le-mans$|spa-old|bremgarten/.test(car.id) ? "road" : "circuit";
    let pts = [];
    if (kind === "oval") { for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; pts.push([50 + Math.cos(a) * 38, 50 + Math.sin(a) * 22 * (1 + (i % 8 === 0 ? 0.04 : 0))]); } }
    else if (kind === "hill") { for (let i = 0; i < 9; i++) pts.push([18 + (i % 2 ? 64 : 0) * (0.7 + rnd() * 0.3) + (i % 2 ? 0 : rnd() * 10), 90 - i * 10]); }
    else { const n = kind === "road" ? 11 : 10; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = 20 + rnd() * 24; pts.push([50 + Math.cos(a) * r * (kind === "road" ? 1.1 : 1), 50 + Math.sin(a) * r * 0.85]); } }
    const closed = kind !== "hill", L = pts.length, P = (i) => pts[closed ? (i + L) % L : Math.max(0, Math.min(L - 1, i))];
    let d = "M" + P(0)[0].toFixed(1) + " " + P(0)[1].toFixed(1);
    for (let i = 0; i < (closed ? L : L - 1); i++) { const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2); d += "C" + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + " " + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + " " + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + " " + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + " " + p2[0].toFixed(1) + " " + p2[1].toFixed(1); }
    if (closed) d += "Z";
    return `<svg class="cc-tr" viewBox="0 0 100 100" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#2b2f36" stroke-width="4.6" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#f8fafc" stroke-width=".7" stroke-dasharray="2.2 2.2" stroke-linecap="round"/><circle cx="${P(0)[0].toFixed(1)}" cy="${P(0)[1].toFixed(1)}" r="2.6" fill="currentColor"/></svg>`;
  }
  function traceSvg(car) {
    const d = (window.MACircuitTraces || {})[car.id];
    if (!d) return illusSvg(car);
    return d ? `<svg class="cc-tr" viewBox="0 0 100 100" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>` : `<span class="cc-q" aria-hidden="true">?</span>`;
  }
  const isOwned = (id) => !!(doc && (doc.owned[id] || 0) > 0);
  const countOf = (id) => (doc && doc.owned[id]) || 0;

  // ----- cartes à plusieurs images : une image se débloque à chaque nouvelle copie obtenue (pas un doublon)
  function picInfo(car) {
    if (!car || car.special || car.mine || !G.picUrls) return null;
    const urls = G.picUrls(car).filter((u) => C.safeUrl(u)); if (urls.length < 2) return null;
    const keys = urls.map(G.picKey), have = doc ? G.picsHave(doc, car.id, keys) : [];
    return { urls, keys, have };
  }
  const picPrefKey = (id) => "ma_pic_" + id;
  function shownUrl(car, pi) {
    let k = ""; try { k = localStorage.getItem(picPrefKey(car.id)) || ""; } catch (_) { /* stockage indisponible */ }
    const key = k && pi.have.indexOf(k) >= 0 ? k : pi.have[0], i = pi.keys.indexOf(key);
    return pi.urls[i >= 0 ? i : 0];
  }
  /** couleurs des deux indices : IC = une matière (dégradé), IP = du froid au chaud */
  const IC_COL = { F: "#5d6976", E: "#9fb0bf", D: "#2f6fdc", C: "#8f45e2", B: "#d9601f", A: "#efb71f", Z: "#8fd6ea" };
  const IP_COL = { I: "#a9d8f5", II: "#4aa8ea", III: "#12b5bd", IV: "#17a35f", V: "#9ccc1c", VI: "#ffcc00", VII: "#ff8a00", VIII: "#ee3524", IX: "#a80f3c", X: "#e012a4" };
  const IC_GR = { F: ["#7b8794", "#424c57"], E: ["#c3d0db", "#8597a8"], D: ["#4a90ff", "#1846b8"], C: ["#b66bff", "#6a1fc4"], B: ["#ff8a4a", "#a83a0a"], A: ["#ffd95a", "#d79a00"], Z: ["#7fe3ff", "#ffb4ec", "#8df0c8", "#7fd4f5"] };
  const INKW = /^(F|D|C|B|IV|VIII|IX|X)$/;   // indices dont la couleur demande un texte blanc
  function dualOf(car) {
    if (!car || car.circuit || car.livery || car.special || car.mine || !G.indexOf) return null;
    const x = G.indexOf(car.id); return x && IC_COL[x.ic] && IP_COL[x.ip] ? x : null;
  }
  // dessins communs à toutes les cartes : une seule fois dans la page, chaque carte y fait référence
  function cardDefs() {
    if (document.getElementById("cc-defs") || !document.body) return;
    const d = document.createElement("div");
    d.innerHTML = `<svg id="cc-defs" width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>${Object.keys(IC_GR).map((k) => `<linearGradient id="cc-ic${k}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="150" y2="0">${IC_GR[k].map((c, i, a) => `<stop offset="${(i / (a.length - 1)).toFixed(2)}" stop-color="${c}"/>`).join("")}</linearGradient>`).join("")}<path id="cc-star" d="M0 -10L2.9 -3.5L10 -3L4.7 1.8L6.3 8.9L0 5L-6.3 8.9L-4.7 1.8L-10 -3L-2.9 -3.5Z"/></defs></svg>`;
    document.body.appendChild(d.firstChild);
  }
  const cardStars = (lv) => `<svg class="cc-st" viewBox="0 0 120 20" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => `<use href="#cc-star" x="${10 + i * 25}" y="10"${i < lv ? "" : ' class="no"'}/>`).join("")}</svg>`;
  const SPARKS = `<svg class="cc-sp" viewBox="0 0 300 420" aria-hidden="true">${[[295, 197, .8], [5, 176, .6], [90, 5, .6], [216, 415, .8]].map((q) => `<path transform="translate(${q[0]} ${q[1]}) scale(${q[2]})" d="M0 -10Q1.500 -1.500 10 0Q1.500 1.500 0 10Q-1.500 1.500 -10 0Q-1.500 -1.500 0 -10Z"/>`).join("")}</svg>`;
  const LOCK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3"/></svg>`, HEART = `<svg viewBox="-11 -11 22 22" fill="currentColor" aria-hidden="true"><use href="#cc-star"/></svg>`;
  /** taille du nom, en unités du dessin (300 de large) : il tient sur une ligne, ou sur deux s'il est long. w : largeur libre (entre les pastilles, ou toute la carte) */
  const nameFit = (t, w) => { const k = t.length * .74, two = w / k < 14.5, st = w / k < 19.5 && / /.test(t), l = Math.max(...t.split(/[\s-]+/).map((x) => x.length)) * .76, m = (a, q) => Math.min(a, w / l, (w * 1.7) / (k * q)); return { two, st: st || two, n: two ? m(17, 1) : Math.min(24, w / k), s: two || st ? m(20.5, 1) : Math.min(27, w / k) }; };
  /** une tuile : la valeur et son unité. Un mot (pays) s'écrit en petit */
  const tile = (v, unit) => { const t = String(v), tx = !/^[\d.,]+$/.test(t), k = t.length * (tx ? .6 : .76); return `<s><b${tx ? ' class="tx"' : ""} style="--v:${Math.min(tx ? 13 : 19, 76 / k).toFixed(1)};--vs:${Math.min(tx ? 18 : 24, 82 / k).toFixed(1)}">${C.esc(t)}</b>${unit ? `<s>${unit}</s>` : ""}</s>`; };
  const num = (v) => String(v).replace(".", ",");
  /** (les éléments décoratifs sont des <s> : les pages stylent leurs <i> et leurs <span>, jamais leurs <s>)
   *  une carte du jeu. o : owned, count, lv (niveau, étoiles affichées seulement s'il est connu), isNew, wish, image, cls */
  function cardHtml(car, o) {
    o = o || {}; cardDefs();
    const esc = C.esc, r = rarityOf(car), R = RAR[r] || { label: "Ma voiture" }, owned = o.owned !== false, sp = car.special, circ = !!car.circuit, lv = owned ? Math.max(1, Math.min(5, Number(o.lv) || 1)) : 1;
    const pi = owned && !sp ? picInfo(car) : null, src = C.safeUrl(o.image || (pi && pi.have.length ? shownUrl(car, pi) : car.image) || "");
    const im = (u, lazy) => `<img src="${esc(u)}" alt="" ${lazy === false ? "" : 'loading="lazy" '}decoding="async" draggable="false" data-fallback="car">`, q = `<span class="cc-q" aria-hidden="true">?</span>`;
    const mosaic = owned && sp && Array.isArray(car.images) && car.images.length > 1 ? car.images.map((u) => C.safeUrl(u)).filter(Boolean).slice(0, 4) : null;
    const photo = !owned ? `<span class="cc-ph">${src && !circ ? im(src) : ""}${q}</span>`
      : mosaic && mosaic.length > 1 ? `<span class="cc-ph mo m${mosaic.length}">${mosaic.map((u) => im(u)).join("")}</span>`
      : src && circ && window.MA.circBook.plan(src) ? `<span class="cc-ph plan">${im(src)}</span>`
      : src ? `<span class="cc-ph">${im(src)}</span>`
      : `<span class="cc-ph tr">${circ ? traceSvg(car) : q}</span>`;
    let model = String(car.model || "").replace(/\s*\(.*$/, "");
    { const bl = String(car.brand || "").toLowerCase(); if (bl && model.toLowerCase().startsWith(bl + " ")) model = model.slice(bl.length + 1); }   // « Nissan » + « Nissan Silvia » : on n'écrit la marque qu'une fois
    const st = car.stats || {}, no = car.mine ? "" : circ ? circNo(car) : car.livery ? "LV" : sp ? "" : "#" + String(numberOf(car)).padStart(3, "0");
    const bits = !owned ? [] : circ ? [[num(car.km), "km"], [car.countryLabel], [car.since]] : st.power > 0 ? [[st.power, "ch"], [st.speed, "km/h"], [st.zero ? num(st.zero) : 0, "s"]] : [], tiles = bits.filter((x) => x[0]).map((x) => tile(x[0], x[1])).join(""), line = owned ? (tiles || !sp ? "" : car.brand) : no;
    const tint = owned && src && !(circ && window.MA.circBook.plan(src)) ? im(src) : "";
    const dx = owned ? dualOf(car) : null, name = owned || sp ? model : "Carte à débloquer", f = nameFit(name, dx ? 160 : 262);
    const curve = dx ? `<path d="M-12 207.500A244 277.500 0 0 0 150 277.500" stroke="url(#cc-ic${dx.ic})"/><path d="M150 277.500A244 277.500 0 0 0 312 207.500" stroke="${IP_COL[dx.ip]}"/>` : `<path d="M-12 207.500A244 277.500 0 0 0 312 207.500" stroke="var(--cv, var(--m))"/>`;
    const left = (o.isNew ? `<span class="nw">NEW</span>` : "") + (pi ? `<span title="Images débloquées : ${pi.have.length} sur ${pi.keys.length}">${pi.have.length}/${pi.keys.length}</span>` : "");
    const right = (o.count > 1 ? `<span>×${o.count}</span>` : "") + (o.wish ? `<span class="ic wi" title="Dans ta wishlist" aria-label="Dans ta wishlist">${HEART}</span>` : "") + (owned && isLk(car.id) ? `<span class="ic" aria-hidden="true">${LOCK}</span>` : "");
    return `<div class="tcg tcg-${r}${sp && sp.color ? " tcg-c-" + esc(sp.color) : ""}${lv > 1 ? " lvl" + lv : ""}${owned ? "" : " locked"}${f.two ? " cc-2" : ""}${f.st ? " cc-2s" : ""}${dx ? " cc-dx" : ""}${tiles ? "" : " cc-no"} ${o.cls || ""}" style="--n:${f.n.toFixed(1)};--ns:${f.s.toFixed(1)}" data-card="${esc(car.id)}" role="button" tabindex="0" aria-label="${owned ? esc(car.brand + " " + model) : "Carte non débloquée " + no}, ${R.label}${dx ? `, IC ${dx.ic}, IP ${dx.ip}` : ""}">
      <span class="cc-in"><s class="cc-bg" aria-hidden="true">${tint}</s>${photo}<svg class="cc-v" viewBox="0 0 300 420" preserveAspectRatio="none" aria-hidden="true" focusable="false">${curve}</svg><s class="cc-gl" aria-hidden="true"></s>
      <span class="cc-ra"><s aria-hidden="true"></s><span>${R.label}</span></span>${owned && o.lv ? cardStars(lv) : ""}${dx ? `<b class="cc-l" title="Indice de Collection ${dx.ic}" style="--c1:${IC_GR[dx.ic][0]};--c2:${IC_GR[dx.ic][1]}${INKW.test(dx.ic) ? "" : ";--ci:#16231c"}">${dx.ic}</b><b class="cc-p${dx.ip.length > 3 ? " w" : ""}" title="Indice de Performance ${dx.ip}" style="--c1:${IP_COL[dx.ip]}${INKW.test(dx.ip) ? "" : ";--ci:#16231c"}">${dx.ip}</b>` : ""}
      <span class="cc-t"><b class="cc-n">${esc(name)}</b>${line ? `<span class="cc-s"><b>${esc(line)}</b></span>` : ""}</span>${tiles ? `<span class="cc-k">${tiles}</span>` : ""}</span>${lv === 5 ? SPARKS : ""}
      ${left ? `<span class="cc-x">${left}</span>` : ""}${right ? `<span class="cc-x r">${right}</span>` : ""}
    </div>`;
  }

  // ------------------------------------------------------------------ données
  const col = (uid) => C.db.collection("collections").doc(uid);
  const blank = () => Object.assign(G.blankCollection(), { bonus: 0 });
  const API = (name, data) => window.MAGameAPI.call(name, data);
  function applyDoc(v) {
    doc = Object.assign(blank(), doc || {}, v); loadedAt = Date.now();
    G.recount(doc);   // le compteur se recalcule toujours depuis les cartes possédées (circuits et livrées inclus)
    if (window.MAGame) window.MAGame.invalidate();
    document.dispatchEvent(new CustomEvent("ma:cards", { detail: { doc } }));
  }
  async function loadSpecials(force) {
    if (!force && Date.now() - specialsAt < 60000) return;
    try {
      const s = await C.db.collection("special_cards").limit(200).get();
      specials = new Map(); s.forEach((d) => { const x = d.data(); if (x.active !== false) specials.set(d.id, Object.assign({ id: d.id }, x)); });
      specialsAt = Date.now();
    } catch (e) { /* règles non publiées : pas d'éditions spéciales */ }
  }
  async function loadWish(uid) {
    try { const s = await C.db.collection("wishlists").doc(uid).get(); return s.exists && Array.isArray(s.data().ids) ? s.data().ids : []; } catch (_) { return []; }
  }
  /** précharge toutes les images de la collection, par paquets, quand le navigateur est au repos : plus de cartes noires au défilement */
  let warmed = false;
  function warmImages() {
    if (warmed || !C.cars || !C.cars.length) return;
    const cn = navigator.connection; if (cn && (cn.saveData || /(^|-)2g$/.test(cn.effectiveType || ""))) return;
    warmed = true;
    const urls = []; C.cars.forEach((c) => { const u = c && c.image && C.safeUrl(c.image); if (u) urls.push(u); });
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 120));
    let i = 0;
    const step = () => {
      for (let n = 0; n < 8 && i < urls.length; n++, i++) { const im = new Image(); im.decoding = "async"; im.src = urls[i]; }
      if (i < urls.length) idle(() => setTimeout(step, 150));
    };
    idle(step);
  }
  /** charge ma collection : affichage immédiat depuis Firestore, puis synchronisation serveur (packs bonus des badges) */
  async function load(force) {
    if (!C.user) { doc = null; loadedFor = null; wish = null; return null; }
    if (doc && loadedFor === C.user.uid && !force && Date.now() - loadedAt < 45000) return doc;
    const uid = C.user.uid;
    if (loadedFor !== uid) { doc = null; wish = null; }
    loadedFor = uid;
    const [snap, w] = await Promise.all([col(uid).get().catch(() => null), loadWish(uid), loadSpecials(), loadRarOv()]);
    wish = w;
    if (snap && snap.exists) applyDoc(Object.assign({}, snap.data(), { bonus: snap.data().bonus || 0 }));
    notice = ""; setTimeout(warmImages, 1500);
    try {
      const r = await API("syncCollection");
      applyDoc(r.doc);
      if (r.freshBadges) C.toast(`🎁 ${r.freshBadges} pack${r.freshBadges > 1 ? "s" : ""} bonus gagné${r.freshBadges > 1 ? "s" : ""} grâce à tes badges !`, "ok");
    } catch (e) { notice = e.message; if (!doc) applyDoc(blank()); }
    return doc;
  }

  // ------------------------------------------------------------------ wishlist
  async function toggleWish(id) {
    if (!C.requireLogin()) return;
    wish = wish || [];
    const has = wish.includes(id);
    if (!has && wish.length >= 40) { C.toast("40 cartes maximum dans la wishlist.", "err"); return; }
    const next = has ? wish.filter((x) => x !== id) : wish.concat([id]), prev = wish;
    wish = next; renderGrid(); refreshDetail(id);
    try { await C.db.collection("wishlists").doc(C.user.uid).set({ ids: next, updatedAt: C.FieldValue.serverTimestamp() }); C.toast(has ? "Retirée de ta wishlist." : "★ Ajoutée à ta wishlist : les autres pilotes la voient sur ton profil.", "ok"); }
    catch (e) { wish = prev; renderGrid(); refreshDetail(id); C.toast("Wishlist indisponible : " + e.message, "err"); }
  }

  /** « Je cherche cette carte » : ajoute la carte d'une vitrine à ma wishlist (sans jamais la retirer) */
  async function addWish(id, btn) {
    if (!C.requireLogin()) return;
    await load().catch(() => {});
    if (countOf(id) > 0) { C.toast("Tu as déjà cette carte.", "ok"); return; }
    if ((wish || []).includes(id)) { C.toast("Elle est déjà dans ta wishlist.", "ok"); return; }
    await toggleWish(id);
    if (btn && (wish || []).includes(id)) { btn.disabled = true; btn.textContent = "★ Dans ta wishlist"; }
  }

  // ------------------------------------------------------------------ packs et fabrication (serveur)
  /** décor d'un pack : drapeau du pays (bandes de couleur), plaque centrale lisible quel que soit le fond */
  function packTheme(id) {
    if (id === "circuit") return { label: "Circuit", f: "world", style: "--p1:#111827;--p2:#ef4444;--p3:#f9fafb" };
    if (id === "prestige") return { label: "Prestige", f: "world", style: "--p1:#1c1917;--p2:#d4af37;--p3:#fef3c7" };
    const tp = G.THEME_PACKS && G.THEME_PACKS[id]; if (tp) return { label: tp.name, f: "world", style: tp.style };
    const k = (G.COUNTRIES || []).find((x) => x.id === id);
    return k ? { label: k.label, f: k.f, style: `--p1:${k.c[0]};--p2:${k.c[1]};--p3:${k.c[2]}` } : { label: "Monde", f: "world", style: "--p1:#f59e0b;--p2:#78350f;--p3:#fbbf24" };
  }
  let paThemes = false;
  const PA = () => { const a = window.MAPackArt; if (a && !paThemes && G.THEME_PACKS) { paThemes = true; Object.keys(G.THEME_PACKS).forEach((k) => a.addTheme(G.THEME_PACKS[k])); } return a; };
  function packInner(id, sub) {
    if (PA() && PA().has(id)) return PA().face(PA().idFor(id));
    const t = packTheme(id);
    return `<i class="pkart-flag" data-f="${t.f}" aria-hidden="true"></i><span class="pkart-plate"><small>MOTORAUTO</small><b>${C.esc(t.label)}</b><em>${C.esc(sub || "3 cartes")}</em></span>`;
  }
  async function openPack(kind, packId, offer) {
    if (busy || !C.requireLogin()) return;
    const shopId = kind === "shop" ? (packId || "world") : "";
    const theme = shopId && shopId !== "world" ? packTheme(shopId) : null;
    busy = true; renderHero();
    // le pack apparaît tout de suite pendant que le serveur tire les cartes (plus d'écran figé)
    const pa0 = PA(), pk0 = pa0 ? pa0.idFor(shopId || "", kind) : "";
    const ov0 = mountOverlay("pack", "Ouverture de pack", `<div class="pk3 pk3-loading" id="pk3"><h2>${theme ? C.esc("Pack " + theme.label) : kind === "shop" ? "Ton pack cristal" : "Ton pack"}</h2><div class="pk3-pack ${C.esc(kind)}${pa0 ? " pkx-btn" : theme ? " country" : ""} pk3-wait" ${theme && !pa0 ? `style="${theme.style}"` : ""} aria-hidden="true">${pa0 ? pa0.face(pk0) : theme ? packInner(shopId) : `<b>MOTOR<span>AUTO</span></b>`}</div><p class="tcg-hint" role="status">Préparation du pack…</p></div>`);
    if (pa0) { ov0.classList.add("pk-themed"); ov0.insertAdjacentHTML("afterbegin", `<div class="pkbg" aria-hidden="true">${pa0.bg(pk0)}</div>`); }
    try {
      if (!doc) await load();
      const r = await API("openPack", shopId ? (offer ? { kind, pack: shopId, offer: true } : { kind, pack: shopId }) : { kind });
      missionToast(r);
      applyDoc(r.doc);
      showPack(r.cards.map((c) => { const car = cardObj(c.id), pi = picInfo(car), at = c.newPic && pi ? pi.keys.indexOf(c.newPic) : -1; return { car, fresh: c.fresh, newPic: at >= 0, image: at >= 0 ? pi.urls[at] : "", picN: c.picN, picTotal: c.picTotal, reward: c.reward || 0 }; }).filter((x) => x.car), r.dust, kind, r.bonus || 0, shopId);
      if (r.frags) setTimeout(() => C.toast("+" + r.frags + " fragment" + (r.frags > 1 ? "s" : "") + " grâce à tes doublons : ils servent à améliorer tes cartes.", "ok"), 1800);
    } catch (e) { closeOverlay(); C.toast(e.message, "err"); await load(true).catch(() => {}); }
    finally { busy = false; renderHero(); }
  }
  // ----- historique de poussière
  function showDustLog() {
    if (!doc) return;
    const log = (doc.dustLog || []).slice().reverse(), fmt = (t) => new Date(t).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    const lo = mountOverlay("dustlog", "Historique des cristaux", `<div class="tcg-stage"><button type="button" class="dc-x" data-close aria-label="Fermer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button><div class="dustlog"><h2>${window.MA.dustIcon(24)} Tes cristaux</h2><p class="dustlog-bal"><b>${doc.dust}</b> en réserve</p>
      ${log.length ? `<ul>${log.map((l) => `<li class="${l.n > 0 ? "gain" : "spend"}"><span>${C.esc(l.w || "")}<small>${fmt(l.t)}</small></span><b>${l.n > 0 ? "+" : "−"}${Math.abs(l.n)} ${window.MA.dustIcon(14)}</b></li>`).join("")}</ul>` : `<p class="tcg-hint">Rien pour l'instant : les cristaux viennent des doublons et des défis.</p>`}
      <div class="tcg-actions"><button type="button" class="cta-btn btn-ghost" data-close>Fermer</button></div></div></div>`);
    lo.addEventListener("click", (e) => { if (e.target === lo || e.target.closest("[data-close]")) closeOverlay(); });
  }
  /** page d'aide : ce que signifient les couleurs, indices et échelons */
  function guideOpen() {
    const IC_N = { F: "Fonte", E: "Acier", D: "Saphir", C: "Améthyste", B: "Cuivre", A: "Or", Z: "Diamant" };
    const IC_T = { F: "Voiture courante, très répandue.", E: "Honnête, un cran au-dessus du lot.", D: "Voiture appréciée des passionnés.", C: "Belle réputation, déjà recherchée.", B: "Modèle culte ou très recherché.", A: "Icône : une des voitures les plus prestigieuses.", Z: "Mythique : réservée à une poignée de légendes (250 GTO, McLaren F1…)." };
    const IP_N = ["Givre", "Glace", "Lagon", "Vert", "Citron", "Jaune", "Orange", "Rouge", "Braise", "Plasma"];
    const cuts = G.IP_CUTS || [95, 131, 176, 231, 301, 401, 521, 681, 901];
    const ipRange = (i) => i === 0 ? "moins de " + cuts[0] + " ch" : i === 9 ? cuts[8] + " ch et plus" : cuts[i - 1] + " à " + (cuts[i] - 1) + " ch";
    const chips = (lv, col, names, txt, cls) => lv.map((k, i) => `<div class="gd-row"><span class="gd-chip ${cls}" style="background:${cls === "ic" ? `linear-gradient(135deg, ${IC_GR[k].join(", ")})` : col[k]};color:${INKW.test(k) ? "#fff" : "#16231c"}">${k}</span><span class="gd-t"><b>${names[i] || names[k]}</b><small>${txt(k, i)}</small></span></div>`).join("");
    const X = '<button type="button" class="dc-x" data-close aria-label="Fermer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>';
    // carte d'exemple : une vraie carte du pilote si possible
    const mine = Object.keys((doc && doc.owned) || {}).filter((x) => isOwned(x)).map(cardObj).filter((c) => c && G.indexOf(c.id)), ex = mine[0] || C.cars.find((c) => c.image && G.indexOf(c.id)) || C.cars[0];
    const PANES = {
      bref: ["En bref", `<div class="gu-x"><div class="gu-card">${cardHtml(ex, { owned: true, count: 0 })}</div><ol><li><b>IC</b><span>${tt("À gauche de la ligne de couleur : le prestige de la voiture.")}</span></li><li><b>IP</b><span>${tt("À droite de la ligne de couleur : sa puissance.")}</span></li><li><b>${tt("Rareté")}</b><span>${tt("En haut, avec son losange : la moyenne des deux.")}</span></li></ol></div><p>${tt("La ligne prend la couleur de ces deux indices. Plus ils sont hauts, plus la carte est rare.")}</p><p>${tt("Quand tu améliores une carte, son cadre passe au bronze, à l'argent, à l'or puis au platine, et ses étoiles s'allument.")}</p><p>${tt("Les circuits, les livrées et les éditions spéciales n'ont pas d'indice : seule leur rareté compte.")}</p>`],
      ic: ["IC", `<h3>${tt("Indice de Collection")}</h3><p>${tt("Le prestige de la voiture : sa réputation, son histoire, sa rareté dans le monde. De F (courante) à Z (mythique).")}</p><div class="gu-l">${chips(G.IC_LEVELS, IC_COL, IC_N, (k) => IC_T[k], "ic")}</div>`],
      ip: ["IP", `<h3>${tt("Indice de Performance")}</h3><p>${tt("La puissance de la voiture, de I (citadine) à X (hypercar). Le chrono de 0 à 100 km/h affine le résultat.")}</p><div class="gu-l">${chips(G.IP_LEVELS, IP_COL, IP_N, (k, i) => ipRange(i), "ip")}</div>`],
      rar: ["Raretés", `<h3>${tt("Les raretés")}</h3><p>${tt("Calculées avec l'IC (65 %) et l'IP (35 %). La rareté fixe la valeur de la carte : cristaux d'un doublon, coût de fabrication, fusion et échanges.")}</p><div class="gu-l">${ORDER.map((r) => `<div class="gd-row"><span class="tcg-rar-chip ${r}">${tt(RAR[r].label)}</span><span class="gd-t"><small>${tt(RAR_T[r] || "")}</small></span></div>`).join("")}</div>`],
      gain: ["Cristaux", `<h3>${tt("Doublons, cristaux et fragments")}</h3><p>${tt("Un doublon tiré d'un pack rapporte tout de suite des cristaux, de 4 (Série) à 90 (Apex). Tu peux ensuite le recycler, pour 1 à 35 cristaux, l'échanger ou le fusionner.")}</p><p>${tt("Plus ta collection est complète, moins les doublons rapportent : avec une seule carte manquante le gain est divisé par dix, et une collection complète ne rapporte plus rien.")}</p><p>${tt("Chaque pack donne aussi 1, 2 ou 3 fragments selon ses doublons. Les fragments servent à améliorer tes cartes.")}</p><p>${tt("Les cartes Héritage se gagnent en complétant un album. Elles ne sortent jamais d'un pack et ne se fusionnent pas.")}</p>`]
    };
    const o = mountOverlay("guide", "Comprendre les cartes", `<div class="tcg-stage gu">${X}<h2>${tt("Comprendre les cartes")}</h2><div class="fx-quick" role="tablist">${Object.keys(PANES).map((k) => `<button type="button" role="tab" class="fx-chip" data-gu="${k}">${tt(PANES[k][0])}</button>`).join("")}</div><div class="gu-in"></div></div>`);
    const show = (k) => { o.querySelectorAll("[data-gu]").forEach((x) => { const on = x.dataset.gu === k; x.classList.toggle("on", on); x.setAttribute("aria-selected", on); }); o.querySelector(".gu-in").innerHTML = PANES[k][1]; o.querySelector(".tcg-stage").scrollTop = 0; };
    show("bref"); o.addEventListener("click", (e) => { const g = e.target.closest("[data-gu]"); if (g) show(g.dataset.gu); });
    o.addEventListener("click", (e) => { if (e.target === o || e.target.closest("[data-close]")) closeOverlay(); });
  }
  async function upgrade(id) {
    if (busy || !C.requireLogin()) return;
    busy = true;
    try {
      const r = await API("upgradeCard", { id });
      applyDoc(r.doc); buzz([20, 30, 40]); C.toast("Carte améliorée : niveau " + r.level + " (" + G.LV_NAMES[r.level] + ").", "ok"); missionToast(r);
    } catch (e) { C.toast(e.message, "err"); }
    finally { busy = false; refreshDetail(id); renderGrid(); renderHero(); }
  }
  async function buyOffer(id) {
    if (busy || !C.requireLogin()) return;
    busy = true; renderHero();
    try {
      const r = await API("craftCard", { id, offer: true });
      applyDoc(r.doc); if (!(window.MADayCard && window.MADayCard.bought(id))) C.toast("Carte du jour achetée !", "ok"); missionToast(r);
    } catch (e) { C.toast(e.message, "err"); await load(true).catch(() => {}); }
    finally { busy = false; renderHero(); }
  }
  // ------------------------------------------------------------------ roue quotidienne
  const WHEEL_SEG = ["dust", "pack", "dust", "cosm", "dust", "freeze", "dust", "pack", "cosm", "card"];
  const WHEEL_NAME = { dust: "Cristaux", pack: "Pack", freeze: "Gel", cosm: "Style", card: "Carte" };
  function wheelOpen() {
    if (busy || !C.requireLogin()) return;
    const A = window.MAEmoji.hubArt, names = {}; Object.keys(WHEEL_NAME).forEach((k) => { names[k] = C.esc(window.MAI18n ? window.MAI18n.t(WHEEL_NAME[k]) : WHEEL_NAME[k]); });
    const o = mountOverlay("wheel", "Roue du jour", `<div class="wh-box"><h2>Roue du jour</h2><div class="wh-wrap"><svg class="wh-svg" id="wh-wheel" viewBox="-152 -170 304 322" aria-hidden="true">${A.wheel(WHEEL_SEG, names)}<g class="wh-needle">${A.PIN}</g></svg></div>
      <div class="wh-res" id="wh-res" aria-live="polite"><p>1 tour gratuit par jour</p></div><button type="button" class="cta-btn fill-btn" id="wh-go">Tourner la roue</button></div>`);
    const turnEl = o.querySelector(".wh-turn"), pin = o.querySelector(".wh-needle"), go = o.querySelector("#wh-go");
    /** la roue ralentit jusqu'à l'angle voulu ; la pointe bute sur chaque part */
    const spin = (to, ms, done) => {
      let t0 = 0, last = 0; const step = 360 / WHEEL_SEG.length;
      const frame = (t) => {
        if (!o.isConnected) return; if (!t0) t0 = t; const k = Math.min(1, (t - t0) / ms), a = to * (1 - Math.pow(1 - k, 3.4));
        turnEl.style.transform = "rotate(" + a.toFixed(2) + "deg)";
        const n = Math.floor(a / step); if (n !== last) { last = n; if (pin.animate) pin.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(-9deg)", offset: .3 }, { transform: "rotate(0deg)" }], { duration: 170, easing: "ease-out" }); }
        if (k < 1) requestAnimationFrame(frame); else done();
      };
      requestAnimationFrame(frame);
    };
    o.addEventListener("click", async (e) => {
      if (e.target === o || e.target.closest("[data-close]")) return closeOverlay();
      if (!e.target.closest("#wh-go") || busy || go.dataset.done) return;
      busy = true; go.disabled = true;
      try {
        const r = await API("spinWheel"), pr = r.prize, idx = []; WHEEL_SEG.forEach((k, i) => { if (k === pr.k) idx.push(i); });
        const seg = idx[Math.floor(Math.random() * idx.length)] || 0, to = 360 * 6 - (seg * 36 + 18) + (Math.random() * 22 - 11);   // s'arrête dans la part, jamais sur un trait
        applyDoc(r.doc);
        const still = document.documentElement.dataset.anim === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
        spin(to, still ? 1 : 4200, () => {
          o.querySelector(".wh-box").classList.add("won"); o.querySelectorAll(".wh-s").forEach((x) => x.classList.toggle("win", x.dataset.i === String(seg)));
          o.querySelector("#wh-res").innerHTML = `<div class="wh-won"><i>${A.lot(pr.k)}</i><span><small>Tu gagnes</small><b>${C.esc(pr.text)}</b></span></div>`;
          go.dataset.done = "1"; go.disabled = false; const card = pr.k === "card" && pr.cardId && cardObj(pr.cardId);
          const cos = pr.cosm && window.MACosm ? { k: pr.cosm[0] === "f" ? "frame" : "title", id: pr.cosm.slice(2) } : null;
          if (cos && cos.k === "frame") { const i = o.querySelector(".wh-won > i"), im = document.createElement("img"); im.className = "wh-av " + G.frameCls(cos.id); im.setAttribute("style", G.frameVars(cos.id)); im.alt = ""; im.dataset.fallback = "avatar"; im.src = C.safeUrl((C.profile && C.profile.avatar) || "") || window.MA.FALLBACK_AVATAR || ""; i.replaceWith(im); }
          go.textContent = card ? tt("Découvrir la carte") : cos ? tt("L'équiper") : "Super !"; go.onclick = () => { closeOverlay(); if (card) setTimeout(() => unveil({ id: pr.cardId, fresh: countOf(pr.cardId) === 1, title: "Roue du jour" }), 200); if (cos) window.MACosm.equip(C.user.uid, { [cos.k]: cos.id }).then(() => C.toast(tt(cos.k === "frame" ? "Cadre équipé." : "Titre équipé."), "ok"), (er) => C.toast(er.message, "err")); };
          if (cos) go.insertAdjacentHTML("afterend", `<button type="button" class="cta-btn btn-ghost" data-close>${tt("Plus tard")}</button>`);
          render();
        });
      } catch (er) { C.toast(er.message, "err"); go.disabled = false; }
      finally { busy = false; }
    });
  }
  const isLk = (id) => !!(doc && doc.locked && doc.locked[id]);
  async function toggleLock(id) {
    if (busy || !C.requireLogin()) return;
    busy = true;
    try {
      const on = !isLk(id), r = await API("lockCard", { id, on });
      applyDoc(r.doc); C.toast(on ? "🔒 Carte verrouillée : ni vente, ni échange, ni fusion, ni recyclage." : "Carte déverrouillée.", "ok"); refreshDetail(id); renderGrid();
    } catch (e) { C.toast(e.message, "err"); }
    finally { busy = false; }
  }
  /** origine de chaque exemplaire : 6 dernières arrivées + total */
  function histHtml(id) {
    const h = doc && doc.hist && doc.hist[id], L = G.HIST_LABEL || {};
    if (countOf(id) < 1) return "";
    const fmt = (ms) => { const d = new Date(ms); return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "Europe/Paris" }); };
    if (!h || !h.e || !h.e.length) return `<details class="cg-hist"><summary>Historique de la carte</summary><p class="tcg-hint">Origine inconnue (avant la mise en place de l'historique).</p></details>`;
    return `<details class="cg-hist"><summary>Historique de la carte · ${h.n} exemplaire${h.n > 1 ? "s" : ""} reçu${h.n > 1 ? "s" : ""}</summary><ul>${h.e.slice().reverse().map((x) => `<li><span>${C.esc(fmt(x[0]))}</span><b>${C.esc(L[x[1]] || x[1])}</b></li>`).join("")}</ul>${h.n > h.e.length ? `<p class="tcg-hint">Les ${h.e.length} plus récents sont affichés.</p>` : ""}</details>`;
  }
  // ------------------------------------------------------------------ recyclage manuel des doublons
  function recycleOpen() {
    if (!doc || !C.requireLogin()) return;
    const miss = G.missingOf(doc, C.cars.map((c) => c.id).concat(G.circuitRows().map((r) => r[0]), G.LIVERIES.map((r) => r[0])));   // même calcul que le serveur : le prix affiché est le vrai
    const rows = Object.keys(doc.owned || {}).filter((id) => countOf(id) > 1 && !isLk(id) && !G.isSpecial(id) && cardObj(id)).map((id) => ({ id, car: cardObj(id), spare: countOf(id) - 1, unit: G.recycleDust(rarityOf(cardObj(id)), miss) })).filter((r) => r.unit > 0)
      .sort((a, b) => b.unit - a.unit || a.car.brand.localeCompare(b.car.brand));
    const sel = {};
    const o = mountOverlay("recycle", "Recycler des doublons", `<div class="tcg-stage"><button type="button" class="dc-x" data-close aria-label="Fermer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button><div class="rc-box"><h2>Recycler des doublons</h2><p class="tcg-hint">Tu gardes toujours 1 exemplaire. Les cartes verrouillées 🔒 n'apparaissent pas.</p>
      ${rows.length ? `<div class="rc-list">${rows.map((r) => `<div class="rc-row" data-id="${C.esc(r.id)}"><span class="rc-n"><b>${C.esc(r.car.brand + " " + String(r.car.model).replace(/\s*\(.*$/, ""))}</b><small class="${rarityOf(r.car)}">${RAR[rarityOf(r.car)].label} · +${r.unit} / doublon</small></span><span class="rc-q"><button type="button" data-d="-1" aria-label="Moins">−</button><output>0</output><button type="button" data-d="1" aria-label="Plus">+</button><small>/ ${r.spare}</small></span></div>`).join("")}</div>` : `<div class="empty-note">Aucun doublon à recycler pour l'instant.</div>`}
      <div class="rc-foot"><button type="button" class="cta-btn btn-ghost" id="rc-all" ${rows.length ? "" : "disabled"}>Tout sélectionner</button><button type="button" class="cta-btn fill-btn" id="rc-go" disabled>Recycler</button><button type="button" class="cta-btn btn-ghost" data-close>Fermer</button></div></div></div>`);
    const upd = () => {
      const tot = Object.keys(sel).reduce((a, id) => a + sel[id], 0), gain = rows.reduce((a, r) => a + (sel[r.id] || 0) * r.unit, 0), go = o.querySelector("#rc-go");
      go.disabled = !tot; go.innerHTML = tot ? `Recycler ${tot} doublon${tot > 1 ? "s" : ""} · +${gain} ${window.MA.dustIcon(14)}` : "Recycler";
    };
    const set = (id, v) => { const r = rows.find((x) => x.id === id); v = Math.max(0, Math.min(r.spare, v)); if (v) sel[id] = v; else delete sel[id]; const out = o.querySelector(`.rc-row[data-id="${CSS.escape(id)}"] output`); if (out) out.textContent = v; };
    o.addEventListener("click", async (e) => {
      if (e.target === o || e.target.closest("[data-close]")) return closeOverlay();
      const b = e.target.closest("[data-d]");
      if (b) { const id = b.closest(".rc-row").dataset.id; set(id, (sel[id] || 0) + Number(b.dataset.d)); upd(); return; }
      if (e.target.closest("#rc-all")) { let left = G.RECYCLE_MAX; rows.forEach((r) => { const v = Math.min(r.spare, left); left -= v; set(r.id, v); }); upd(); return; }
      if (e.target.closest("#rc-go")) {
        const items = Object.keys(sel).map((id) => ({ id, n: sel[id] }));
        if (items.length > G.RECYCLE_MAX) { C.toast(`${G.RECYCLE_MAX} cartes différentes au maximum par recyclage.`, "err"); return; }
        if (busy) return; busy = true;
        try { const r = await API("recycleCards", { items }); applyDoc(r.doc); C.toast(`♻️ +${r.gain} cristaux (${r.count} doublon${r.count > 1 ? "s" : ""} recyclé${r.count > 1 ? "s" : ""})`, "ok"); closeOverlay(); }
        catch (er) { C.toast(er.message, "err"); }
        finally { busy = false; render(); }
      }
    });
  }
  async function craft(id) {
    if (busy || !C.requireLogin()) return;
    const car = cardObj(id); if (!car) return;
    const cost = RAR[rarityOf(car)].craft; if (!cost) { C.toast("Une carte Héritage se gagne en complétant un album.", "err"); return; }
    if (!await window.MA.confirm(`Fabriquer « ${car.brand} ${car.model} » pour ${cost} cristaux ?`, { ok: "Confirmer", danger: false })) return;
    busy = true;
    try {
      const r = await API("craftCard", { id });
      applyDoc(r.doc); C.toast("Carte fabriquée !", "ok"); closeOverlay();
    } catch (e) { C.toast(e.message, "err"); }
    finally { busy = false; render(); }
  }

  // ------------------------------------------------------------------ fenêtres (pack, détail)
  let overlay = null, lastFocus = null;
  function closeOverlay() {
    if (!overlay) return;
    overlay.classList.remove("on"); overlay.classList.add("off");   // .off : fondu de sortie
    const o = overlay; overlay = null;
    document.removeEventListener("keydown", onKey);
    document.body.classList.remove("tcg-open");
    setTimeout(() => o.remove(), 210);
    if (lastFocus && document.contains(lastFocus)) { try { lastFocus.focus({ preventScroll: true }); } catch (_) { /* ignoré */ } }
    render();
  }
  function onKey(e) {
    if (e.key === "Escape") { closeOverlay(); return; }
    if (overlay && overlay.dataset.kind === "detail" && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); stepDetail(e.key === "ArrowLeft" ? -1 : 1); return; }
    if (e.key === "Tab" && overlay) {                       // le focus reste dans la fenêtre
      const f = Array.from(overlay.querySelectorAll("button:not([hidden]):not([disabled]), a[href], [tabindex='0']")).filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }
  function mountOverlay(kind, label, html) {
    if (overlay) { overlay.remove(); overlay = null; }
    else lastFocus = document.activeElement;
    overlay = document.createElement("div");
    overlay.className = "tcg-overlay"; overlay.dataset.kind = kind; overlay.setAttribute("role", "dialog"); overlay.setAttribute("aria-modal", "true"); overlay.setAttribute("aria-label", label);
    overlay.innerHTML = html;
    document.body.appendChild(overlay); document.body.classList.add("tcg-open");
    document.addEventListener("keydown", onKey);
    requestAnimationFrame(() => overlay && overlay.classList.add("on"));
    return overlay;
  }

  /** écran de récompense : montre la carte obtenue (si elle est nouvelle pour le pilote) et les cristaux ou packs reçus */
  function showReward(o) {
    const car = o.card ? cardObj(o.card) : null, chips = [];
    if (o.dust) chips.push(`+${o.dust} cristaux`);
    if (o.packs) chips.push(`+${o.packs} ${o.packs > 1 ? "packs bonus" : "pack bonus"}`);
    const html = `<div class="tcg-stage rw3"><button type="button" class="dc-x" data-close aria-label="Fermer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button><h2>${C.esc(o.title || "Récompense")}</h2>${o.sub ? `<p class="tcg-hint">${C.esc(o.sub)}</p>` : ""}
      ${car ? `<div class="rw3-card" data-r="${rarityOf(car)}">${cardHtml(car, { owned: true, count: 1 })}</div><p class="rw3-name"><b>${C.esc((car.brand + " " + car.model).trim())}</b><small>${C.esc((RAR[rarityOf(car)] || {}).label || "")} · nouvelle carte</small></p>` : ""}
      ${chips.length ? `<div class="rw3-chips">${chips.map((c) => `<span>${C.esc(c)}</span>`).join("")}</div>` : ""}
      <button type="button" class="cta-btn fill-btn" data-close>Super</button></div>`;
    const ov = mountOverlay("reward", o.title || "Récompense", html);
    const b = ov.querySelector("[data-close]"); if (b) b.focus();
    ov.addEventListener("click", (ev) => { if (ev.target === ov || ev.target.closest("[data-close]")) closeOverlay(); });
  }

  // ------------------------------------------------------------------ mémoire locale : vues, tri, cartes « NEW »
  const store = { get(k, d) { try { return localStorage.getItem(k) || d; } catch (_) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* ignoré */ } } };
  let seen = null;
  function seenSet() {
    if (!C.user || !doc) return new Set();
    if (seen && seen.uid === C.user.uid) return seen.set;
    let arr = null; try { arr = JSON.parse(localStorage.getItem("ma_cards_seen_" + C.user.uid) || "null"); } catch (_) { /* ignoré */ }
    seen = { uid: C.user.uid, set: new Set(Array.isArray(arr) ? arr : Object.keys(doc.owned).filter((k) => doc.owned[k] > 0)) };
    if (!Array.isArray(arr)) saveSeen();                                  // première visite : tout l'existant est considéré comme vu
    return seen.set;
  }
  function saveSeen() { if (seen) store.set("ma_cards_seen_" + seen.uid, JSON.stringify(Array.from(seen.set).slice(-3000))); }
  function markSeen(id) { const s = seenSet(); if (!s.has(id)) { s.add(id); saveSeen(); } }

  // ------------------------------------------------------------------ ouverture d'un pack
  /** couleur de halo à l'ouverture : celle de l'IC de la carte (voitures), sinon celle de l'échelon */
  const flipCol = (car) => { const x = G.indexOf(car.id); return x && IC_COL[x.ic] ? ";--ring:" + IC_COL[x.ic] + ";--ring2:" + IP_COL[x.ip] : ""; };
  const BURST = { rare: "#1d63d8", epic: "#7c2fd0", legendary: "#e08a00", shiny: "#00a3ad", mythic: "#8c1535", special: "#cbd5e1" };
  const buzz = () => {};   // vibrations supprimées
  function sparks(el, n) {
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.4, d = 70 + Math.random() * 80, s = document.createElement("i");
      s.className = "spark"; s.style.setProperty("--dx", Math.round(Math.cos(a) * d) + "px"); s.style.setProperty("--dy", Math.round(Math.sin(a) * d) + "px");
      el.appendChild(s); setTimeout(() => s.remove(), 1000);
    }
  }
  /** fin d'un pack (Réglages › Ambiance) : cartes en éventail par défaut, ou côte à côte */
  const packEnd = () => (store.get("ma_pack_end", "fan") === "row" ? "row" : "fan");
  const packEndPaint = () => document.querySelectorAll("[data-set-packend]").forEach((b) => { const on = b.dataset.setPackend === packEnd(); b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on)); });
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-set-packend]"); if (!b) return; store.set("ma_pack_end", b.dataset.setPackend); packEndPaint(); if (window.MA.toast) window.MA.toast(tt(packEnd() === "row" ? "Fin des packs : cartes côte à côte." : "Fin des packs : cartes en éventail."), "ok"); });
  document.addEventListener("DOMContentLoaded", packEndPaint); packEndPaint();
  /** une seule carte (carte du jour, fusion, roue) : même mise en scène qu'un pack, sans sachet à ouvrir
   *  o : { id, fresh, dust (cristaux du doublon), title } */
  function unveil(o) { const car = cardObj(o.id); if (!car) return false; showPack([{ car, fresh: !!o.fresh }], Number(o.dust) || 0, "solo", 0, "", o); return true; }
  function showPack(results, dust, kind, bonus, shopId, solo) {
    const theme = shopId && shopId !== "world" ? packTheme(shopId) : null;
    results.forEach((r) => { const u = r.image || (r.car && r.car.image); if (u && C.safeUrl(u)) { const im = new Image(); im.decoding = "async"; im.src = C.safeUrl(u); if (im.decode) im.decode().catch(() => {}); } });
    const pa = PA(), pkId = pa ? pa.idFor(shopId || "", kind) : "";
    // dernier pack ouvert : proposé tel quel dans l'écran « Nouveau post »
    if (!solo) try { localStorage.setItem("ma_last_pack", JSON.stringify({ uid: C.user.uid, at: Date.now(), cards: results.map((r) => r.car.id).slice(0, 12), label: theme ? "Pack " + theme.label : shopId && G.PACKS[shopId] && G.PACKS[shopId].label ? "Pack " + G.PACKS[shopId].label.replace(/^Pack /, "") : kind === "bonus" ? "Pack bonus" : "Pack du jour" })); } catch (_) { /* ignoré */ }
    const rank = (r) => (r === "special" ? ORDER.length + 2 : ORDER.length - ORDER.indexOf(r));
    const best = results.reduce((b, r) => (rank(rarityOf(r.car)) > rank(rarityOf(b.car)) ? r : b), results[0]);
    const html0 = `<div class="pk3" id="pk3"><h2>${theme ? C.esc("Pack " + theme.label) : "Ton pack"}</h2><button type="button" class="pk3-pack ${C.esc(kind || "daily")}${pa ? " pkx-btn arrive" : theme ? " country" : ""}" id="pk3-open" ${pa ? `style="--wk:${pa.color(pkId)}"` : theme ? `style="${theme.style}"` : ""} aria-label="Ouvrir le pack">${pa ? pa.face(pkId) + `<i class="pkwave" aria-hidden="true"></i><i class="pkwave" aria-hidden="true"></i><i class="pkwave" aria-hidden="true"></i>` : theme ? packInner(shopId) : `<b>MOTOR<span>AUTO</span></b>`}</button><p class="tcg-hint">${tt(pa ? "Déchire le haut du pack avec le doigt, ou touche-le" : "Touche le pack pour l'ouvrir")}</p></div>`;
    // l'écran « Préparation du pack… » est réutilisé : on ne remplace que le pack, sans fermer ni rouvrir l'écran (plus de flash)
    const keep = overlay && overlay.dataset.kind === "pack" && overlay.querySelector("#pk3.pk3-loading");
    let o; if (solo) o = mountOverlay("pack", solo.title || "Carte", `<div class="pk3 pk3-solo" id="pk3"></div>`); else if (keep) { keep.outerHTML = html0; o = overlay; } else o = mountOverlay("pack", "Ouverture de pack", html0);
    if (pa) { o.classList.add("pk-themed"); if (!o.querySelector(".pkbg")) o.insertAdjacentHTML("afterbegin", `<div class="pkbg" aria-hidden="true">${pa.bg(pkId)}</div>`); }
    const openBtn = o.querySelector("#pk3-open");
    if (solo) stage();
    else {
      openBtn.focus(); let started = false;
      const plain = () => { if (started) return; started = true; buzz(20); openBtn.classList.add("shake"); setTimeout(() => { openBtn.classList.remove("shake"); openBtn.classList.add("gone"); }, 560); setTimeout(stage, 980); };
      if (window.MAPackTear && pa) window.MAPackTear(openBtn, { buzz, done: stage }); else openBtn.addEventListener("click", plain);
    }
    function stage() {
      const box = o.querySelector("#pk3"); if (!box || overlay !== o) return;
      box.innerHTML = `<h2>${solo ? C.esc(tt(solo.title || "Ta carte")) : "Ton pack"}</h2><p class="tcg-hint" id="tcg-hint">${pa ? "Touche la carte pour la révéler" : "Touche chaque carte pour la révéler"}</p>
        <div class="tcg-flips${pa ? " stack enter" : ""}" id="tcg-stack">${results.map((r, i) => `<div class="flip${pa ? "" : " deal"}" style="--i:${i}${flipCol(r.car)}" data-i="${i}" data-r="${rarityOf(r.car)}" role="button" tabindex="0" aria-label="Révéler la carte ${i + 1}"><i class="flip-halo" aria-hidden="true"></i><div class="flip-in"><div class="flip-face flip-back${pa ? " pkback" : ""}">${pa ? pa.face(pkId, { back: true }) : ""}<span class="fb-frame" aria-hidden="true"></span><svg class="fb-mark" viewBox="180 280 660 466" aria-hidden="true"><polygon points="415,288 544,288 320,736 192,736"/><polygon points="703,288 832,288 608,736 480,736"/></svg><b>MOTOR<span>AUTO</span></b><small>Révéler</small><i class="fb-shine" aria-hidden="true"></i></div><div class="flip-face flip-front">${cardHtml(r.car, r.newPic ? { image: r.image } : null)}<span class="tcg-tag ${r.fresh || r.newPic ? "new" : "dup"}">${r.fresh ? "NOUVELLE" : r.newPic ? "NOUVELLE IMAGE " + r.picN + "/" + r.picTotal + (r.reward ? " · +" + r.reward : "") : solo ? (dust ? "DOUBLON +" + Number(dust) : "DOUBLON") : "DOUBLON +" + RAR[rarityOf(r.car)].dust}</span></div></div><i class="flip-ring" aria-hidden="true"></i></div>`).join("")}</div>
        <div class="tcg-actions"${solo ? " hidden" : ""}><button type="button" class="cta-btn btn-ghost" id="tcg-all">Tout révéler</button></div>
        <div class="pk3-sum" id="tcg-sum" hidden></div>
        <div class="pk-end-b" id="tcg-end" hidden></div>`;
      let shown = 0;
      // attente avant le retournement, selon la rareté : une Élite s'illumine ; Prestige, Apex et Héritage plongent l'écran dans leur couleur et disent leur nom avant de montrer la voiture
      const SUSP = { epic: 620, legendary: 1500, special: 1500, shiny: 1900, mythic: 2300 }, GLOW = { epic: "#a06bff", legendary: "#ffb53d", special: "#dbe4f0", shiny: "#2fd8e2", mythic: "#ff5c86" };
      const CINE = { legendary: 1, special: 1, shiny: 1, mythic: 1 };
      const calm = () => document.documentElement.dataset.anim === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
      const noRays = () => { o.classList.remove("cine-on", "cine-hit"); o.querySelectorAll(".pk-cine, .pk-name").forEach((x) => { x.className += " out"; setTimeout(() => x.remove(), 380); }); };
      /** la lumière part du centre de la carte ; les poussières montent autour d'elle */
      const rays = (rr, el) => {
        o.querySelectorAll(".pk-cine, .pk-name").forEach((x) => x.remove());
        const b = el.getBoundingClientRect(), big = CINE[rr], h = o.querySelector("#pk3 > h2"), v = `--rc:${GLOW[rr]};--cw:${SUSP[rr]}ms;--cx:${Math.round(b.left + b.width / 2)}px;--cy:${Math.round(b.top + b.height / 2)}px;--cb:${Math.round(b.width)}px`, dust = big ? Array.from({ length: 16 }, (_, i) => `<s style="--x:${Math.round((((i * 37) % 100) / 100 - .5) * b.width * 1.9)}px;--s:${3 + (i % 3) * 2}px;--t:${(i * 173) % 1500}ms"></s>`).join("") : "";
        o.insertAdjacentHTML("beforeend", `<div class="pk-cine r-${rr}${big ? " big" : ""}" style="${v}" aria-hidden="true"><i class="c-dark"></i><i class="c-aura"></i><i class="c-wave"></i><i class="c-flash"></i>${dust}</div>`);
        if (!big) return; o.classList.add("cine-on"); // le nom de la voiture reste une surprise : il est écrit sur la carte
        const word = tt(RAR[rr].label), letters = Array.from(word).map((c, i) => `<i aria-hidden="true" style="--i:${Number(i)}">${C.esc(c)}</i>`).join(""), ny = Math.max(56, Math.round((h ? h.getBoundingClientRect().top : 90) - 6));
        o.insertAdjacentHTML("beforeend", `<div class="pk-name" style="${v};--ny:${ny}px" role="status"><b data-no-i18n aria-label="${C.esc(word)}">${letters}</b></div>`);
      };
      /** la carte se retourne : la lumière éclate et une onde part de ses bords */
      const hit = () => { o.classList.add("cine-hit"); o.querySelectorAll(".pk-cine, .pk-name").forEach((x) => x.classList.add("hit")); };
      const reveal = (el) => {
        if (el.classList.contains("pend") && el._go && !auto) { el._go(); return; }   // deuxième toucher : on n'attend plus
        if (el.classList.contains("on") || el.classList.contains("pend")) return;
        const w = SUSP[el.dataset.r];
        if (w && !calm()) {
          el.style.setProperty("--pw", w + "ms"); el.style.setProperty("--rc", GLOW[el.dataset.r]);
          el.classList.add("pend", "susp-" + el.dataset.r); buzz([10, 60, 10]); o.classList.add("dim"); rays(el.dataset.r, el);
          const t0 = Date.now(), go = () => { clearTimeout(tm); el._go = null; if (overlay !== o) return; el.classList.remove("pend"); o.classList.remove("dim"); doReveal(el); hit(); if (!CINE[el.dataset.r]) setTimeout(noRays, 700); }, tm = setTimeout(go, w);
          el._go = () => { if (Date.now() - t0 > 350) go(); }; return;
        }
        doReveal(el);
      };
      const doReveal = (el) => {
        if (el.classList.contains("on")) return;
        el.classList.add("on"); shown++;
        const rr = el.dataset.r;
        // le retournement démarre tout de suite ; étincelles, éclair et bandeau arrivent un instant après, pour ne pas charger la première image
        setTimeout(() => {
          if (overlay !== o) return;
          if (rr === "rare") buzz(15);
          else if (rr === "epic") { sparks(el, 10); buzz([20, 30, 20]); }
          else if (rr === "legendary" || rr === "shiny" || rr === "special" || rr === "mythic") { sparks(el, rr === "shiny" || rr === "mythic" ? 40 : 28); buzz([30, 40, 60, 40, 90]); if (CINE[rr] && !calm()) { el.classList.add("slam"); setTimeout(() => el.classList.remove("slam"), 1000); } }
          if (BURST[rr] && rr !== "rare" && rr !== "epic" && !(CINE[rr] && !calm())) { { const bx = G.indexOf(results[+(el && el.dataset ? el.dataset.i : 0)] ? results[+(el.dataset.i)].car.id : ""); o.style.setProperty("--burst", bx && IC_COL[bx.ic] ? IC_COL[bx.ic] : BURST[rr]); } o.classList.remove("flash"); void o.offsetWidth; o.classList.add("flash"); }
        }, 320);
        if (shown === results.length) { const h = o.querySelector("#tcg-hint"); if (h) h.textContent = "\u00a0"; if (stackOn) setTimeout(() => { if (overlay === o) { stackOn = false; noRays(); finish(); } }, CINE[rr] && !calm() ? 2400 : 1100); else finish(); }
        else if (stackOn) { const h = o.querySelector("#tcg-hint"); if (h) h.textContent = "Touche pour voir la suivante"; }
      };
      const finish = () => {
        const box = stackEl.getBoundingClientRect(); o.classList.add("pk-end");
        const news = results.filter((r) => r.fresh).length, pics = results.filter((r) => r.newPic).length, dups = results.length - news - pics, gem = window.MA.dustIcon(15), end = o.querySelector("#tcg-end"), sum = o.querySelector("#tcg-sum");
        sum.innerHTML = `<span><b>${news}</b> ${tt(news > 1 ? "nouvelles" : "nouvelle")}</span>${pics ? `<span><b>${pics}</b> ${tt(pics > 1 ? "nouvelles images" : "nouvelle image")}</span>` : ""}${dups ? `<span><b>${dups}</b> ${tt(dups > 1 ? "doublons" : "doublon")}</span>` : ""}${bonus + dust ? `<span><b>+${(bonus || 0) + (dust || 0)}</b> ${gem}</span>` : ""}`;
        const again = solo || kind === "shop" ? "" : doc && (doc.lastPack !== day() ? "daily" : doc.bonus > 0 ? "bonus" : ""), rebuy = kind === "shop" && doc && shopId && G.PACKS[shopId] && doc.dust >= G.PACKS[shopId].cost ? shopId : "";
        end.innerHTML = `${again || rebuy ? `<button type="button" class="cta-btn fill-btn" id="tcg-again">${again ? tt("Ouvrir un autre pack") : `${tt("Racheter ce pack")} · ${G.PACKS[rebuy].cost} ${gem}`}</button>` : ""}<button type="button" class="cta-btn ${again || rebuy ? "btn-ghost" : "fill-btn"}" id="tcg-done">${tt("Terminer")}</button>
          ${solo ? `<button type="button" class="cta-btn btn-ghost" id="tcg-see">${tt("Voir la carte")}</button>` : window.MAComposer ? `<div class="pk-sh"><button type="button" class="fx-chip" id="tcg-feed">${tt("Dans le fil")}</button><button type="button" class="fx-chip" id="tcg-story">${tt("Dans ma story")}</button>${window.MAShareSheet ? `<button type="button" class="fx-chip" id="tcg-chat">${tt("Dans un chat")}</button>` : ""}</div>` : ""}`;
        sum.hidden = false; end.hidden = false; o.querySelector("#tcg-all").parentNode.hidden = true;
        o.querySelector("#pk3 > h2").textContent = rank(rarityOf(best.car)) > 1 ? (best.car.brand + " " + String(best.car.model).replace(best.car.brand + " ", "")).replace(/\s*\(.*$/, "") : tt("Tes cartes");
        o.querySelector("#tcg-hint").textContent = rank(rarityOf(best.car)) > 1 ? `${tt("Meilleure carte")} · ${tt(RAR[rarityOf(best.car)].label)}` : packEnd() === "row" ? "" : tt("Touche une carte pour la voir de près.");
        const on = (id, fn) => { const x = o.querySelector(id); if (x) x.addEventListener("click", fn); }, later = (fn) => { closeOverlay(); setTimeout(fn, 220); };
        on("#tcg-done", closeOverlay); on("#tcg-again", () => later(() => (again ? openPack(again) : openPack("shop", rebuy)))); on("#tcg-feed", () => later(() => window.MAComposer.open({ type: "pack" })));
        on("#tcg-chat", () => { let p = null; try { p = JSON.parse(localStorage.getItem("ma_last_pack") || "null"); } catch (_) { /* rien à envoyer */ } if (p && p.cards) later(() => window.MAShareSheet.open({ kind: "pack", id: window.MAPosts.newId(), name: C.pilotName(), text: p.label || "Pack", cards: p.cards, share: window.MAStoryShare.of.pack(p.cards, p.label) })); });
        on("#tcg-story", () => { let p = null; try { p = JSON.parse(localStorage.getItem("ma_last_pack") || "null"); } catch (_) { /* rien à partager */ } if (p && p.cards) later(() => window.MAStoryShare.start(window.MAStoryShare.of.pack(p.cards, p.label))); });
        if (solo) { sum.innerHTML = `<span>${results[0].fresh ? tt("Nouvelle dans ta collection !") : dust ? `${tt("Doublon")} <b>+${Number(dust)}</b> ${gem}` : tt("Un doublon de plus…")}</span>`; o.querySelector("#tcg-hint").textContent = tt(RAR[rarityOf(best.car)].label); o.querySelector("#pk3 > h2").textContent = (best.car.brand + " " + String(best.car.model).replace(best.car.brand + " ", "")).replace(/\s*\(.*$/, ""); on("#tcg-see", () => later(() => showDetail(best.car.id))); }
        else fan(box);
        o.querySelector("#tcg-done").focus({ preventScroll: true });
      };
      // cartes empilées (packs illustrés) : on révèle la carte du dessus, puis un toucher la fait passer à la suivante ; elles s'ouvrent en éventail à la fin
      const flips = [...o.querySelectorAll(".flip")], stackEl = o.querySelector("#tcg-stack");
      let stackOn = !!(stackEl && stackEl.classList.contains("stack")), act = 0, topZ = 0;
      o.querySelectorAll(".flip-front img").forEach((im) => { im.decoding = "sync"; im.loading = "eager"; });   // pas d'image vide pendant un redessin
      const setDepth = () => flips.forEach((f, i) => { f.classList.toggle("act", stackOn && i === act); f.style.setProperty("--d", Math.max(0, i - act)); if (stackOn) f.tabIndex = i === act ? 0 : -1; });
      /** les cartes s'ouvrent en éventail : chacune part de l'endroit où elle est et rejoint sa place */
      function fan(box) {
        if (stackEl.classList.contains("fan") || stackEl.classList.contains("row")) return; const row = packEnd() === "row"; const n = flips.length, from = flips.map((f) => { const r = f.getBoundingClientRect(), gone = f.classList.contains("out"); return gone ? null : r; }), mid = box || stackEl.getBoundingClientRect();
        const piled = stackEl.classList.contains("stack"); stackEl.classList.remove("stack", "enter"); stackEl.classList.add(row ? "row" : "fan"); stackEl.style.setProperty("--n", n);
        flips.forEach((f, i) => { const k = i - (n - 1) / 2; f.classList.remove("out", "act", "fwd", "slam", "deal"); f.style.removeProperty("--d"); f.style.setProperty("--k", k); f.style.setProperty("--k2", k * k); f.tabIndex = 0; f.setAttribute("aria-label", `${results[i].car.brand} ${results[i].car.model}`); });
        if (piled) stackEl.style.setProperty("--fs", (1.45 * flips[0].offsetWidth / mid.width).toFixed(3)); if (calm() || !flips[0].animate) return;
        // tout part du même paquet, au centre : la dernière carte révélée devant, les autres glissent de derrière elle
        const T0 = "cubic-bezier(.22, .9, .3, 1)", x = mid.left + mid.width / 2, yy = mid.top + mid.height / 2; stackEl.classList.add("go");
        const runs = flips.map((f, i) => { const p = stackEl.getBoundingClientRect(), cx = p.left + f.offsetLeft + f.offsetWidth / 2, cy = p.top + f.offsetTop + f.offsetHeight / 2, k = Math.min(3.2, mid.height / f.offsetHeight), on = !!from[i], end = getComputedStyle(f).getPropertyValue("--tf").trim() || "translate(0px, 0px) rotate(0deg) scale(1)", start = `translate(${x - cx}px, ${yy - cy}px) rotate(0deg) scale(${on ? k : k * .96})`;
          return f.animate(on ? [{ transform: start }, { transform: end }] : [{ transform: start, opacity: 0 }, { opacity: 1, offset: .25 }, { transform: end, opacity: 1 }], { duration: 760, easing: T0, fill: "backwards" }); });
        Promise.all(runs.map((r) => r.finished)).catch(() => {}).then(() => stackEl.classList.remove("go"));
      }
      let auto = false;
      const dismiss = (f, fwd) => {
        f.classList.add("out"); if (fwd) f.classList.add("fwd"); act++; setDepth(); buzz(8);
        noRays();
        const h = o.querySelector("#tcg-hint"); if (h && !auto) h.textContent = "Touche la carte pour la révéler";
        if (!auto) flips[act].focus({ preventScroll: true });
      };
      const tap = (f) => {
        if (stackEl.classList.contains("row")) return; if (stackEl.classList.contains("fan")) {   // la carte touchée passe devant tout de suite ; celle qui se range ne redescend qu'une fois en mouvement, sans saut
          const up = f.classList.contains("up");
          flips.forEach((x) => { const was = x.classList.contains("up"), now = x === f && !up; x.classList.toggle("up", now); if (now) x.style.zIndex = String(30 + ++topZ); else if (was) setTimeout(() => { if (!x.classList.contains("up")) x.style.zIndex = ""; }, 150); }); return;
        }
        if (!stackOn) return reveal(f);
        if (auto || flips.indexOf(f) !== act) return;
        if (!f.classList.contains("on")) return reveal(f);
        if (f.classList.contains("pend") || act >= flips.length - 1) return;
        dismiss(f, false);
      };
      // « Tout révéler » : chaque carte se retourne puis part vers l'avant pour laisser voir la suivante ; elles s'ouvrent en éventail à la fin
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      async function playAll() {
        if (auto) return; auto = true;
        const btn = o.querySelector("#tcg-all"); if (btn) btn.disabled = true;
        const h = o.querySelector("#tcg-hint"); if (h) h.textContent = "Révélation en cours…";
        for (let i = act; i < flips.length; i++) {
          const f = flips[i];
          if (!f.classList.contains("on")) reveal(f);
          while (!f.classList.contains("on")) { await sleep(60); if (overlay !== o) return; }
          if (i === flips.length - 1) break;
          await sleep(CINE[f.dataset.r] && !calm() ? 2500 : 1050); if (overlay !== o) return;
          dismiss(f, true); await sleep(480); if (overlay !== o) return;
        }
      }
      if (stackOn) setDepth();
      // l'animation d'arrivée ne sert qu'une fois : tant que sa classe restait, elle repartait de zéro (carte invisible) à la fin de chaque autre effet
      setTimeout(() => { if (stackEl) stackEl.classList.remove("enter"); if (!pa) flips.forEach((f) => f.classList.remove("deal")); }, 700 + flips.length * 90);
      flips.forEach((f) => { f.addEventListener("click", () => tap(f)); f.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tap(f); } }); });
      o.querySelector("#tcg-all").addEventListener("click", () => { if (stackOn) playAll(); else o.querySelectorAll(".flip").forEach((f, i) => setTimeout(() => reveal(f), i * 260)); });
      const f0 = o.querySelector(".flip"); if (f0) f0.focus({ preventScroll: true });
    }
  }

  // ------------------------------------------------------------------ détail : carte 3D, retournable, navigation
  let navIds = [];
  let peek = "";
  const cnt = (id) => countOf(id) || (peek === id ? 1 : 0);
  /** infos de la fiche voiture reprises sur la carte : couple, transmission, circuit, motorisations (même source que la fiche) */
  function fiche(car) {
    const e = C.esc, T = window.MATrack, engs = (car.phases || []).reduce((a, p) => a.concat(p.engines || []), []);
    const tq = Math.max(0, ...engs.map((x) => Number(x.torque) || 0)), out = [];
    if (tq) out.push(`<dt>Couple</dt><dd>${tq} Nm</dd>`);
    if (engs.length) out.push(`<dt>Moteurs</dt><dd>${engs.length} version${engs.length > 1 ? "s" : ""}</dd>`);
    if (T && car.drives && car.drives.length) out.push(`<dt>Transmission</dt><dd>${e(car.drives.map((d) => (T.DRIVES[d] || [d])[0]).join(", "))}</dd>`);
    if (T && car.track && T.VERDICTS[car.track.verdict]) out.push(`<dt>Circuit</dt><dd>${e(T.VERDICTS[car.track.verdict][0])}</dd>`);
    return out.join("");
  }
  /** bloc « Carte à collectionner » affiché sur la fiche : même rareté et mêmes chiffres que dans le jeu */
  /** pastilles IC (collection) + IP (performance) d'un véhicule */
  function ixPills(car) {
    try { const x = window.MAGameCore && window.MAGameCore.indexOf && window.MAGameCore.indexOf(car.id); if (!x) return ""; return `<span class="ix-pill ix-ic" style="--c:${IC_COL[x.ic]}" title="Indice de Collection">IC ${x.ic}</span><span class="ix-pill ix-ip" style="--c:${IP_COL[x.ip]}" title="Indice de Performance">IP ${x.ip}</span>`; } catch (_) { return ""; }
  }
  function sheetBadge(car) {
    try {
      if (!car || !C || !C.cars || !car.stats) return "";
      const r = rarityOf(car), R = RAR[r]; if (!R) return "";
      const n = doc ? countOf(car.id) : 0, st = car.stats;
      return `<div class="sheet-cardlink"><span class="scl-pill tcg-${r}">${C.esc(R.label)}</span>${ixPills(car)}<span class="scl-txt"><b>Carte #${String(numberOf(car)).padStart(3, "0")}</b><small>${n > 0 ? "Dans ta collection" + (n > 1 ? " ×" + n : "") : "À collectionner"}</small></span><button type="button" class="cta-btn btn-ghost compact-btn" data-sheet-card="${C.esc(car.id)}">Voir la carte</button></div>`;
    } catch (_) { return ""; }
  }
  function backHtml(car, id) {
    const n = cnt(id), R = RAR[rarityOf(car)], sp = car.special, e = C.esc;
    if (n === 0) return `<h3>Carte à débloquer</h3><p>Ouvre des packs pour la trouver${sp ? "." : " ou fabrique-la avec des cristaux."}</p><dl><dt>Rareté</dt><dd>${R.label}</dd><dt>N°</dt><dd>${sp ? "★" : car.circuit ? circNo(car) : "#" + String(numberOf(car)).padStart(3, "0")}</dd></dl>`;
    if (car.livery) return `<h3>${e(car.brand)} ${e(String(car.model).replace(/\s*\(.*$/, ""))}</h3><dl><dt>Livrée</dt><dd>${e(car.liveryName)}</dd><dt>Rareté</dt><dd>${R.label}</dd><dt>Puissance</dt><dd>${car.stats.power} ch</dd><dt>Vitesse</dt><dd>${car.stats.speed} km/h</dd><dt>0-100</dt><dd>${car.stats.zero ? num(car.stats.zero) + " s" : "—"}</dd><dt>Exemplaires</dt><dd>${n}</dd></dl>`;
    if (car.circuit) return `<h3>${e(car.model)}</h3><dl><dt>Pays</dt><dd>${e(car.countryLabel)}</dd><dt>Longueur</dt><dd>${String(car.km).replace(".", ",")} km</dd><dt>Depuis</dt><dd>${car.since}</dd><dt>Rareté</dt><dd>${R.label}</dd><dt>N°</dt><dd>${circNo(car)}</dd><dt>Exemplaires</dt><dd>${n}</dd></dl>${!(window.MACircuitTraces || {})[car.id] ? `<p><small>Illustration : le tracé officiel de ce circuit n'est pas encore disponible.</small></p>` : ""}`;
    if (sp) return `<h3>${e(car.model)}</h3><p>${e(sp.text || "")}</p><dl><dt>Édition</dt><dd>${e(car.brand)}</dd><dt>Exemplaires</dt><dd>${n}</dd></dl>`;
    const all = C.cars.filter((c) => c.brand === car.brand), have = all.filter((c) => countOf(c.id) > 0).length, st = car.stats;
    const desc = String(car.description || "").replace(/\s+/g, " ");
    return `<h3>${e(car.brand)} ${e(String(car.model).replace(/\s*\(.*$/, ""))}</h3>
      <dl><dt>Années</dt><dd>${e(car.years || "—")}</dd><dt>Catégorie</dt><dd>${e(car.category)}</dd><dt>Rareté</dt><dd>${R.label}</dd><dt>N°</dt><dd>#${String(numberOf(car)).padStart(3, "0")}</dd><dt>Puissance</dt><dd>${st.power} ch</dd><dt>Vitesse</dt><dd>${st.speed} km/h</dd><dt>0-100</dt><dd>${st.zero ? num(st.zero) + " s" : "—"}</dd>${fiche(car)}<dt>Exemplaires</dt><dd>${n}</dd></dl>
      <div><small>Album ${e(car.brand)} : ${have} / ${all.length}</small><div class="ab-bar"><i style="width:${Math.round((have / all.length) * 100)}%"></i></div></div>`;
  }
  /** courbe de progression des images d'une carte : images débloquées (choisis celle qui s'affiche) et silhouettes verrouillées */
  function picGallery(car, n) {
    const pi = n > 0 ? picInfo(car) : null; if (!pi) return "";
    const e = C.esc, N = pi.keys.length, have = pi.have.length, pct = Math.round((have / N) * 100), shown = shownUrl(car, pi), claims = (doc && doc.picClaims && doc.picClaims[car.id]) || 0;
    const R = RAR[rarityOf(car)], half = N >= 4 ? Math.ceil(N / 2) : 0;
    const marks = (half ? `<i class="pg-mark" style="left:${Math.round((half / N) * 100)}%" title="Palier ${half}/${N} : +${R.dust * 4} cristaux${claims & 1 ? " (obtenu)" : ""}"></i>` : "");
    const thumbs = pi.urls.map((u, i) => pi.have.indexOf(pi.keys[i]) >= 0
      ? `<button type="button" class="pg-th${u === shown ? " on" : ""}" data-pic="${e(pi.keys[i])}" aria-label="Afficher l'image ${i + 1}"><img src="${e(C.safeUrl(u))}" alt="" loading="lazy" data-fallback="car"></button>`
      : `<span class="pg-th lock" aria-label="Image ${i + 1} verrouillée"><b>?</b></span>`).join("");
    const rewards = have >= N ? "Collection d'images complète !" : `Obtiens la carte à nouveau pour débloquer une image au hasard${half && !(claims & 1) ? ` · palier ${half}/${N} : +${R.dust * 4}` : ""} · complète : +${R.craft}`;
    return `<div class="pic-gal"><div class="pg-head"><b>Images ${have}/${N}</b><span>${pct} %</span></div><div class="pg-bar"><i style="width:${pct}%"></i>${marks}</div><div class="pg-row">${thumbs}</div><small class="tcg-hint">${e(rewards)}</small></div>`;
  }
  function detailHtml(id, back) {
    const car = cardObj(id), n = cnt(id), R = RAR[rarityOf(car)], sp = car.special, inWish = (wish || []).includes(id);
    const info = sp
      ? `Édition limitée${sp.supply ? " · " + (sp.granted || 0) + " / " + sp.supply + " exemplaires attribués" : ""}. ${n > 0 ? "Elle fait partie de ta collection." : "Elle s'obtient uniquement en la gagnant (événements, concours)."}`
      : peek === id && !countOf(id) ? "Carte liée à cette fiche ou partagée par un pilote : tu ne l'as pas encore dans ta collection."
      : n > 0 ? `Tu possèdes cette carte${n > 1 ? " en " + n + " exemplaires" : ""}.` : (R.craft ? `Carte ${R.label.toLowerCase()} · fabrication : ${R.craft} \u0001 (tu en as ${doc ? doc.dust : 0}).` : `Carte ${R.label.toLowerCase()} : elle ne s'achète pas avec des cristaux, elle se gagne en complétant un album.`);
    const lv = lvOf(id), next = lv < G.LV_MAX ? G.upgradeCost(sp ? "special" : rarityOf(car), lv + 1) : 0;
    const lvBlock = n > 0 ? `<div class="cg-lvbox">${cardStars(lv).replace("cc-st", "lv-st lv" + lv)}<b>Niveau ${lv} · ${G.LV_NAMES[lv]}</b>${lv < G.LV_MAX ? `<button type="button" class="cta-btn fill-btn compact-btn${doc && (doc.frags || 0) < next ? " lack" : ""}" data-upgrade ${doc && (doc.frags || 0) >= next && !peek ? "" : "disabled"}>Améliorer (${next} fragment${next > 1 ? "s" : ""})${doc && (doc.frags || 0) < next ? ` · il manque ${next - (doc.frags || 0)}` : ""}</button>` : `<span class="tcg-hint">niveau maximum</span>`}</div>` : "";
    const page = !sp && !car.circuit && !car.livery, actions = [];
    if (n > 0 && page) actions.push(`<a class="cta-btn btn-ghost" href="#/voiture/${encodeURIComponent(id)}" data-close>Voir la fiche</a>`);
    if (n > 1) actions.push(`<button type="button" class="cta-btn btn-ghost" data-swap>Échanger</button>`);
    actions.push(`<button type="button" class="cta-btn btn-ghost" data-flipcard>Retourner</button>`);
    if (n > 0) actions.push(`<button type="button" class="cta-btn btn-ghost" data-sharemenu aria-expanded="false" aria-controls="dt-sh">Partager</button>`);
    const lk = isLk(id), lockBtn = n > 0 && !peek && !sp ? `<button type="button" class="dt-lk${lk ? " on" : ""}" data-lock aria-pressed="${lk}" aria-label="${tt(lk ? "Déverrouiller la carte" : "Verrouiller la carte")}" title="${tt(lk ? "Déverrouiller la carte" : "Verrouiller la carte")}">${lk ? LOCK : LOCK.replace("V8a4 4 0 0 1 8 0v3", "V8a4 4 0 0 1 7.500 -2")}</button>` : "";
    const si = (d) => `<i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg></i>`;
    const shBox = n > 0 ? `<div class="dt-sh" id="dt-sh" role="group" aria-label="${tt("Partager")}" hidden>${[["feedshare", "Fil", '<rect x="4" y="4" width="16" height="7" rx="2.500"/><rect x="4" y="14" width="16" height="6" rx="2.500"/>'], ["storyshare", "Story", '<circle cx="12" cy="12" r="8.500" stroke-dasharray="4 2.600"/><path d="M12 8.500v7M8.500 12h7"/>'], ["chatshare", "Chat", '<path d="M4 5.500h16v11H10l-4.500 3.500v-3.500H4z"/>'], ["share", "Image", '<rect x="3.500" y="4.500" width="17" height="15" rx="3"/><circle cx="8.500" cy="9.500" r="1.500"/><path d="M4 17l5-4.500 3.500 3 3.500-3.500 4.500 4"/>']].concat(page ? [["linkshare", "Lien", '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>']] : []).map((x) => `<button type="button" data-${x[0]}>${si(x[2])}<span>${tt(x[1])}</span></button>`).join("")}</div>` : "";
    if (n === 0 && !sp && R.craft > 0) actions.push(`<button type="button" class="cta-btn fill-btn${doc && doc.dust < R.craft ? " lack" : ""}" data-craft ${doc && doc.dust >= R.craft ? "" : "disabled"}><span>Fabriquer (${R.craft} ${window.MA.dustIcon(14)})${doc && doc.dust < R.craft ? ` · il manque ${R.craft - doc.dust}` : ""}</span></button>`);
    if (n === 0 && !sp) actions.push(`<button type="button" class="cta-btn btn-ghost" data-wish aria-pressed="${inWish}">${inWish ? "★ Dans ma wishlist" : "☆ Wishlist"}</button>`);
    const i = navIds.indexOf(id), nav = i >= 0 && navIds.length > 1 ? `<div class="tcg-nav"><button type="button" data-nav="-1" aria-label="Carte précédente" ${i > 0 ? "" : "disabled"}>‹</button><span class="tcg-hint">${i + 1} / ${navIds.length}</span><button type="button" data-nav="1" aria-label="Carte suivante" ${i < navIds.length - 1 ? "" : "disabled"}>›</button></div>` : "";
    return `<div class="tcg-stage"><button type="button" class="dc-x" data-close aria-label="Fermer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button>${lockBtn}<div class="tcg-solo"><div class="tcg-3d rest${back ? " back" : ""}" id="tcg-3d"><div class="tcg-3d-in"><div class="tcg-3d-face">${cardHtml(car, { owned: n > 0, count: n, lv: n > 0 && !peek ? lv : 1 })}</div><div class="tcg-3d-face rev tcg-${rarityOf(car)}"><div class="rev-in">${backHtml(car, id)}</div></div></div></div></div>${nav}<p class="tcg-hint" id="tcg-serial">${C.esc(info).replace(/\u0001/g, window.MA.dustIcon(14))}</p>${sp ? "" : pctHtml(id)}${lvBlock}${picGallery(car, n)}${sp && sp.text && sp.power > 0 ? `<p class="tcg-hint">${C.esc(sp.text)}</p>` : ""}${peek ? "" : histHtml(id)}${car.circuit && C.isAdmin ? `<div class="cg-cphoto"><label for="cp-url">Photo du circuit (admin) : adresse https d'une image</label><div class="inline-field"><input type="url" id="cp-url" value="${C.esc(circPhotos[id] || "")}" placeholder="https://…/photo.jpg"><button type="button" class="cta-btn fill-btn compact-btn" data-cphoto>Enregistrer</button></div><small class="tcg-hint">Vide = retirer la photo (le tracé reste affiché).</small></div>` : ""}<div class="tcg-actions">${actions.join("")}</div>${shBox}</div>`;
  }
  function showDetail(id, ids, opts) {
    peek = opts && opts.peek ? id : "";
    const car = cardObj(id); if (!car) return;
    if (ids) navIds = ids;
    if (countOf(id) > 0) markSeen(id);
    const o = mountOverlay("detail", "Détail de la carte", detailHtml(id, false));
    o.dataset.id = id;
    o.addEventListener("click", (e) => {
      if (e.target === o || e.target.closest("[data-close]")) closeOverlay();
      else if (e.target.closest("[data-craft]")) craft(id);
      else if (e.target.closest("[data-upgrade]")) upgrade(id);
      else if (e.target.closest("[data-cphoto]")) {
        const url = (o.querySelector("#cp-url").value || "").trim();
        if (url && !C.safeUrl(url)) { C.toast("L'adresse doit commencer par https://", "err"); return; }
        API("adminGameTool", { action: "circuitPhoto", id, url }).then(() => { window.MA.circBook.put(id, url); C.toast(url ? "Photo enregistrée." : "Photo retirée.", "ok"); if (url) refreshDetail(id); else closeOverlay(); renderGrid(); }).catch((ex) => C.toast(ex.message, "err"));
      }
      else if (e.target.closest("[data-lock]")) toggleLock(id);
      else if (e.target.closest("[data-sharemenu]")) { const b = e.target.closest("[data-sharemenu]"), x = o.querySelector("#dt-sh"); x.hidden = !x.hidden; b.setAttribute("aria-expanded", String(!x.hidden)); if (!x.hidden) { x.scrollIntoView({ block: "nearest", behavior: "smooth" }); x.querySelector("button").focus({ preventScroll: true }); } }
      else if (e.target.closest("[data-linkshare]") && window.MAShare) window.MAShare.shareLink(car.brand + " " + car.model, `${car.brand} ${car.model} · MOTORAUTO`, window.MAShare.carUrl(id));
      else if (e.target.closest("[data-wish]")) toggleWish(id);
      else if (e.target.closest("[data-flipcard]") || e.target.closest(".tcg-3d")) { const t = o.querySelector("#tcg-3d"); if (t) t.classList.toggle("back"); }
      else if (e.target.closest("[data-pic]")) { const k = e.target.closest("[data-pic]").dataset.pic; try { localStorage.setItem(picPrefKey(id), k); } catch (_) { /* facultatif */ } refreshDetail(id); renderGrid(); }
      else if (e.target.closest("[data-nav]")) stepDetail(Number(e.target.closest("[data-nav]").dataset.nav));
      else if (e.target.closest("[data-swap]")) { closeOverlay(); if (window.MATrades) window.MATrades.prefill(id); C.Router.go("/jouer/echanges"); }
      else if (e.target.closest("[data-chatshare]") && window.MAShareCar) { closeOverlay(); window.MAShareCar.open(id, { card: car, rarity: RAR[rarityOf(car)].label }); }
      else if (e.target.closest("[data-feedshare]") && window.MAComposer) { closeOverlay(); window.MAComposer.open({ type: "card", card: id }); }
      else if (e.target.closest("[data-storyshare]")) { closeOverlay(); window.MAStoryShare.start(window.MAStoryShare.of.card(id)); }
      else if (e.target.closest("[data-share]") && window.MAShare) window.MAShare.shareCard(car, RAR[rarityOf(car)].label, numberOf(car));
    });
    const first = o.querySelector(".cta-btn"); if (first) first.focus({ preventScroll: true });
    const sp = car.special;
    if (sp && C.user && countOf(id) > 0) {                       // numéro d'exemplaire
      C.db.collection("special_grants").doc(id + "_" + C.user.uid).get().then((s) => { const t = o.querySelector("#tcg-serial"); if (s.exists && t && s.data().serials) t.textContent += " Exemplaire n° " + s.data().serials.join(", ") + (sp.supply ? " / " + sp.supply : "") + "."; }).catch(() => {});
    }
  }
  function stepDetail(d) {
    if (!overlay || overlay.dataset.kind !== "detail") return;
    const i = navIds.indexOf(overlay.dataset.id), t = navIds[i + d];
    if (i >= 0 && t) showDetail(t);
  }
  function refreshDetail(id) {
    if (!overlay || overlay.dataset.kind !== "detail" || overlay.dataset.id !== id) return;
    const st = overlay.querySelector(".tcg-stage"), back = !!overlay.querySelector(".tcg-3d.back");
    if (st) st.outerHTML = detailHtml(id, back);
    const first = overlay.querySelector(".cta-btn"); if (first) first.focus({ preventScroll: true });
  }

  // reflet holographique et inclinaison : un seul écouteur, un calcul par image (requestAnimationFrame), uniquement sur la carte survolée
  let tiltPend = null, tiltRaf = 0;
  function tiltApply() {
    tiltRaf = 0; const p = tiltPend; if (!p) return;
    const r = p.t.getBoundingClientRect(); if (!r.width) return;
    const px = Math.max(0, Math.min(1, (p.x - r.left) / r.width)), py = Math.max(0, Math.min(1, (p.y - r.top) / r.height));
    const is3d = p.t.classList.contains("tcg-3d"), card = is3d ? p.t.querySelector(".tcg") : p.t;
    if (card) { card.style.setProperty("--mx", (px * 100).toFixed(0) + "%"); card.style.setProperty("--my", (py * 100).toFixed(0) + "%"); card.classList.add("tcg-tilting"); }
    if (is3d) { p.t.classList.remove("rest"); p.t.style.setProperty("--rx", ((0.5 - py) * 16).toFixed(1) + "deg"); p.t.style.setProperty("--ry", ((px - 0.5) * 18).toFixed(1) + "deg"); }
  }
  function tiltMove(e) {
    if (!overlay || e.pointerType === "touch") return;
    const t = e.target.closest && e.target.closest(".tcg-3d, .tcg-flips .tcg");
    if (!t) { tiltReset(); return; }
    tiltPend = { t, x: e.clientX, y: e.clientY };
    if (!tiltRaf) tiltRaf = requestAnimationFrame(tiltApply);
  }
  function tiltReset() {
    tiltPend = null;
    if (!overlay) return;
    overlay.querySelectorAll(".tcg-tilting").forEach((c) => c.classList.remove("tcg-tilting"));
    overlay.querySelectorAll(".tcg-3d").forEach((t) => { t.classList.add("rest"); t.style.setProperty("--rx", "0deg"); t.style.setProperty("--ry", "0deg"); });
  }

  // ------------------------------------------------------------------ page « Cartes » : deux onglets (Boutique / Mes cartes)
  let cview = "all", rarSel = "", ctab = "mine", albumKind = store.get("ma_cards_albums", "country"), countryFilter = "all", minPower = 0, icFilter = "all", ipFilter = "all";
  let claims = null, claimsUid = "", showcase = null, showcaseUid = "", setsSig = "", setsList = [];
  let pubLv = {};   // niveaux des cartes du profil affiché
  const dust$ = (n) => `${n} ${window.MA.dustIcon(14)}`;
  const lvOf = (id) => (doc && doc.lv && doc.lv[id]) || 1;
  const pct = (a, b) => Math.round((a / Math.max(1, b)) * 100);
  const gauge = (a, b, cls) => `<span class="cg-gauge ${cls || ""}" role="img" aria-label="${a} sur ${b}"><i style="width:${pct(a, b)}%"></i></span>`;
  function missionToast(r) {
    const m = r && r.missions; if (m && m.gain) C.toast("Mission accomplie : +" + m.gain + " cristaux (" + m.names.join(", ") + ")", "ok");
  }
  async function loadClaims(force) {
    if (!C.user) { claims = {}; return; }
    if (claims && claimsUid === C.user.uid && !force) return;
    try { const s = await C.db.collection("set_claims").doc(C.user.uid).get(); claims = s.exists ? (s.data().done || {}) : {}; } catch (_) { claims = {}; }
    claimsUid = C.user.uid;
  }
  /** point rouge « un album complet attend sa récompense » (attribut sur la page, lu par le CSS) */
  async function albumDot() {
    let n = 0;
    try { await loadClaims(); if (C.user && doc && claims) n = allSets().filter((x) => x.ids.length && x.ids.every((id) => countOf(id) > 0) && !claims[x.id]).length; } catch (_) { n = 0; }
    document.documentElement.toggleAttribute("data-album-ready", n > 0);
  }
  const SC_BG = { carbon: "Carbone", sunset: "Coucher de soleil", night: "Nuit étoilée", garage: "Garage", neon: "Néon", gold: "Or" };
  async function loadShowcase(uid) {
    try { const s = await C.db.collection("showcases").doc(uid).get(); const d = s.exists ? s.data() : {}; return { ids: Array.isArray(d.ids) ? d.ids : [], cars: Array.isArray(d.cars) ? d.cars : [], bg: SC_BG[d.bg] ? d.bg : "" }; } catch (_) { return { ids: [], cars: [] }; }
  }
  async function loadMyShowcase(force) {
    if (!C.user) { showcase = null; return; }
    if (showcase && showcaseUid === C.user.uid && !force) return;
    showcase = await loadShowcase(C.user.uid); showcaseUid = C.user.uid;
  }
  async function saveShowcase(next) {
    const prev = showcase; showcase = Object.assign({ ids: [], cars: [], bg: "" }, showcase, next);
    const base = { ids: showcase.ids.slice(0, 6), cars: showcase.cars.slice(0, 3), updatedAt: C.FieldValue.serverTimestamp() }, ref = C.db.collection("showcases").doc(C.user.uid);
    try {
      if (SC_BG[showcase.bg]) { try { await ref.set(Object.assign({ bg: showcase.bg }, base)); return true; } catch (_) { C.toast("Fond non enregistré : règles Firestore à publier.", "err"); showcase.bg = ""; } }
      await ref.set(base); return true;
    }
    catch (e) { showcase = prev; C.toast("Vitrine indisponible : " + e.message + " (règles Firestore à publier ?)", "err"); return false; }
  }
  function allSets() { indexCars(); if (setsSig !== sig) { setsSig = sig; setsList = G.setsOf(C.cars); } return setsList; }

  // ----- Boutique
  function packRows() {
    indexCars();
    const cars = C.cars;
    const circ = { id: "circuit", label: "Circuit", cost: G.PACKS.circuit.cost, total: G.circuitRows().length, have: G.circuitRows().filter((r) => countOf(r[0]) > 0).length };
    const pres = cars.filter((c) => G.isPrestige && G.isPrestige(c) && rarityOf(c) !== "mythic");
    const prestige = { id: "prestige", label: "Prestige", cost: G.PACKS.prestige.cost, total: pres.length, have: pres.filter((c) => countOf(c.id) > 0).length };
    return [{ id: "world", label: "Monde", cost: G.PACKS.world.cost, total: cars.length, have: cars.filter((c) => countOf(c.id) > 0).length }].concat(circ.total >= 3 ? [circ] : [], [prestige], (G.COUNTRIES || []).map((k) => {
      const list = cars.filter((c) => G.countryOf(c.brand) === k.id && rarityOf(c) !== "mythic");
      return { id: k.id, label: k.label, cost: k.cost, total: list.length, have: list.filter((c) => countOf(c.id) > 0).length };
    }));
  }
  /** temps restant avant minuit (heure de Paris) */
  function leftToday() {
    const ms = Math.max(0, G.parisMidnight(G.dayKey(Date.now() + 86400000)) - Date.now()), h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
    return (h ? h + " h " : "") + String(m).padStart(2, "0") + " min";
  }
  let shownDay = "";
  /** à minuit : la boutique, le pack du jour et les missions se renouvellent sans recharger la page */
  function dayWatch() {
    const t = day();
    if (!shownDay) { shownDay = t; return; }
    document.querySelectorAll("[data-nextday]").forEach((el) => { el.textContent = leftToday(); });
    if (t === shownDay) return;
    shownDay = t;
    if (doc) load(true).then(() => { if (isCardsRoute()) render(); }).catch(() => {});
  }
  /** barres de chance garantie, de Sport à Apex */
  function pityBarsHtml() {
    const op = doc.opened || 0, toRare = G.PITY.rare - (op % G.PITY.rare), toEpic = G.PITY.epic - (op % G.PITY.epic), toLeg = Math.max(1, G.PITY.legend - (doc.pity || 0)), toApex = Math.max(1, G.PITY.apex - (doc.pityApex || 0));
    const bar = (n, tot, name, cls) => `<div class="pity ${cls}"><div class="pity-t"><b>${name} ou mieux</b><small>${n === 1 ? "garanti dans le prochain pack" : "garanti dans " + n + " packs au plus"}</small></div><span class="pity-bar" aria-hidden="true"><u style="width:${Math.round(100 * (tot - n) / tot)}%"></u></span></div>`;
    return bar(toRare, G.PITY.rare, "Sport", "rare") + bar(toEpic, G.PITY.epic, "Élite", "epic") + bar(toLeg, G.PITY.legend, "Prestige", "legendary") + bar(toApex, G.PITY.apex, "Apex", "shiny");
  }
  /** page « Taux et garanties » (ouverte depuis le haut de la Boutique) */
  function ratesOpen() {
    if (!doc) return;
    const o = mountOverlay("rates", "Taux de drop et chances garanties", `<div class="tcg-stage"><button type="button" class="dc-x" data-close aria-label="Fermer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button><div class="gd rt">
      <h2>Taux de drop</h2>
      <p class="tcg-hint">Chaque carte tire un IC et un IP séparément. Les cartes Héritage ne sortent jamais d'un pack.</p>
      ${dropRatesBody()}
      <h2>Chances garanties</h2>
      <p class="tcg-hint">Sur les packs du jour et les packs bonus, la dernière carte est garantie à partir d'un certain nombre de packs.</p>
      <section class="rt-pity">${pityBarsHtml()}</section>
      <div class="tcg-actions"><button type="button" class="cta-btn btn-ghost" data-close>Fermer</button></div></div></div>`);
    o.addEventListener("click", (e) => { if (e.target === o || e.target.closest("[data-close]")) closeOverlay(); });
  }
  /** taux de drop réels d'un pack (mêmes calculs que le tirage), par IC et par IP */
  function dropRatesBody() {
    if (!rarityMap || !G.dropTable) return "";
    let t; try { t = G.dropTable(rarityMap, C.cars.map((c) => c.id), 1); } catch (e) { return ""; }
    const pc = (v) => (v * 100 >= 10 ? (v * 100).toFixed(0) : (v * 100).toFixed(1)).replace(".", ",") + " %";
    const max = (a) => Math.max.apply(null, a.map((x) => x.p)) || 1;
    const rows = (a, col, cls) => a.map((x) => `<div class="dr-row"><span class="dr-chip ${cls}${x.k === "Z" ? " ic-Z" : ""}" style="background:${cls === "ic" && IC_GR[x.k] ? `linear-gradient(135deg, ${IC_GR[x.k].join(", ")})` : col[x.k] || "#888"};color:${INKW.test(x.k) ? "#fff" : "#16231c"}">${x.k}</span><i class="dr-bar"><b style="width:${Math.max(2, Math.round((x.p / max(a)) * 100))}%;background:${col[x.k] || "#888"}"></b></i><em>${pc(x.p)}</em></div>`).join("");
    return `<div class="dr-grid"><section><h4>IC · Collection</h4>${rows(t.ic, IC_COL, "ic")}</section><section><h4>IP · Performance</h4>${rows(t.ip, IP_COL, "ip")}</section></div>`;
  }
  /** tout ce que la page Boutique (js/game/shop.js) a besoin de savoir : elle dessine, ce fichier compte et achète */
  function shopData() {
    indexCars();
    const t = day(), of = doc.offerToday && doc.offerToday.day === t ? doc.offerToday : G.dailyOffers(t, C.cars, rarityMap), used = doc.offers && doc.offers.day === t ? doc.offers : { pack: 0, card: 0 };
    const m = doc.mis && doc.mis.day === t ? doc.mis : { p: {}, done: [] };
    return {
      C, doc, busy, notice, rows: packRows(), left: leftToday(), total: C.cars.length + G.circuitRows().length + G.LIVERIES.length, dups: Object.keys(doc.owned).filter((k) => doc.owned[k] > 1).length,
      daily: doc.lastPack !== t, wheel: doc.wheelDay !== t, offer: { pack: of.pack, packCost: of.pack ? G.offerPackCost(of.pack) : 0, packUsed: !!used.pack, card: of.card, cardCost: of.cardCost, cardFull: of.cardFull, cardUsed: !!used.card },
      missions: G.dailyMissions(t).map((x) => Object.assign({}, x, { n: Math.min(x.goal, m.p[x.id] || 0), ok: (m.done || []).indexOf(x.id) >= 0 })),
      gauge, cardHtml, cardObj, countOf, rarityOf, RAR, pityBars: pityBarsHtml, rates: ratesOpen, face: (id) => packInner(id, id === "prestige" ? "Élite ou mieux" : ""), faceStyle: (id) => packTheme(id).style
    };
  }

  // ----- Mes cartes
  function rarityChips() {
    return ORDER.map((r) => { const all = C.cars.filter((c) => rarityOf(c) === r); if (!all.length) return ""; const have = all.filter((c) => countOf(c.id) > 0).length; return `<span class="tcg-rar-chip ${r}">${RAR[r].label} <b>${have}/${all.length}</b></span>`; }).join("");
  }
  const tt = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), hubA = (k) => { const A = (window.MAEmoji && window.MAEmoji.hubArt) || {}; return A[k] ? A[k]() : ""; };
  /** en-tête commun des pages Albums, Raretés et Ma vitrine */
  const heroOf = (kick, n, total, line, art, act) => `<section class="bq-w pj-hero"><div class="bq-wt"><small>${tt(kick)}</small><b>${n}<i> / ${total}</i></b><span class="pj-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${n}"><u style="width:${pct(n, total)}%"></u></span><p>${line}</p>${act ? `<div class="bq-wa">${act}</div>` : ""}</div>${hubA(art)}</section>`;
  function showcaseHtml() {
    const ids = ((showcase && showcase.ids) || []).filter((id) => isOwned(id) && cardObj(id)).slice(0, 6), slots = [];
    for (let i = 0; i < 6; i++) slots.push(ids[i] ? `<button type="button" class="vi-s" data-card="${C.esc(ids[i])}" aria-label="${C.esc(cardObj(ids[i]).brand + " " + cardObj(ids[i]).model)}">${cardHtml(cardObj(ids[i]), { owned: true, count: 0, lv: lvOf(ids[i]), cls: "tcg-mini" })}</button>` : `<button type="button" class="vi-s empty" data-show-edit aria-label="${tt("Ajouter une carte à ma vitrine")}"><i>+</i></button>`);
    return `<div class="bq pj">${heroOf("Cartes exposées", ids.length, 6, tt("Visibles sur ton profil."), "vitrine", `<button type="button" data-show-edit>${tt("Modifier ma vitrine")}</button>`)}
      <section class="vi-stage" data-bg="${(showcase && showcase.bg) || ""}">${slots.join("")}</section>${myCarsHtml()}</div>`;
  }
  function myCarObj(c) {
    const photos = (c.photos || []).filter((u) => C.safeUrl(u));
    return { id: "mine-" + c.id, mine: true, brand: c.pilot || "Ma voiture", model: c.name || "Ma voiture", image: photos[0] || "", images: photos, category: "", years: c.year || "", stats: { power: Number(c.power) || 0, speed: Number(c.speed) || 0, zero: Number(c.zero) || null } };
  }
  function myCarsHtml() {
    const cars = ((window.MAApp && window.MAApp.getMyCars && window.MAApp.getMyCars()) || []).slice(0, 6), pub = new Set((showcase && showcase.cars) || []);
    return `<section class="bq-s"><header class="bq-h"><h2>${tt("Ta voiture en carte")}</h2></header>${cars.length ? `<div class="vi-m">${cars.map((c) => `<article><div>${cardHtml(myCarObj(c), { owned: true, count: 0 })}</div><button type="button" class="fx-chip${pub.has(c.id) ? " on" : ""}" data-mycar-pub="${C.esc(c.id)}" aria-pressed="${pub.has(c.id)}">${tt(pub.has(c.id) ? "Visible sur mon profil" : "Afficher sur mon profil")}</button></article>`).join("")}</div>`
      : `<p class="pj-lead">${tt("Ajoute une voiture avec une photo dans « Mes voitures » : elle devient une carte unique, que tu peux afficher sur ton profil.")}</p>`}</section>`;
  }
  const kindLabel = { country: "Pays", decade: "Décennies", brand: "Marques", category: "Familles", theme: "Thèmes" };
  const ICN = (d) => `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  /** écran Cartes : Boutique, Fusion et Échanges côte à côte, puis « Plus » ; page Plus (more) : Albums, Raretés, Ma vitrine, Comprendre les cartes */
  /** page « Cartes » : la collection, les quatre rubriques, les plus belles cartes ; la collection complète suit (cg-mine) */
  function cardsHtml(A) {
    const nf = (n) => Number(n || 0).toLocaleString("fr-FR"), total = C.cars.length + G.circuitRows().length + G.LIVERIES.length, t = day();
    const dups = Object.keys(doc.owned).filter((k) => doc.owned[k] > 1).length, gift = window.MADayCard ? window.MADayCard.state(doc) : null;
    const wait = (doc.lastPack !== t ? 1 : 0) + (doc.wheelDay !== t ? 1 : 0) + (gift && !gift.done ? 1 : 0) + (Number(doc.bonus) || 0);
    const tile = (cls, href, key, t2, sub, badge) => `<a class="hub-tile hub-art-tile ${cls} bq-tile" href="${href}">${A[key] ? A[key]() : ""}${badge ? `<span class="bq-tag red">${badge}</span>` : ""}<span class="hub-txt"><b>${tt(t2)}</b><small>${sub}</small></span></a>`;
    const best = Object.keys(doc.owned).filter((id) => isOwned(id) && cardObj(id)).sort((a, b) => ORDER.indexOf(rarityOf(cardObj(a))) - ORDER.indexOf(rarityOf(cardObj(b)))).slice(0, 8);
    return `<div class="bq pj ca"><section class="bq-w pj-hero"><div class="bq-wt"><small>${tt("Ta collection")}</small><b>${nf(G.seenCount(doc.owned))}<i> / ${nf(total)}</i></b><span class="pj-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${G.seenCount(doc.owned)}"><u style="width:${pct(G.seenCount(doc.owned), total)}%"></u></span><p>${pct(doc.count, total)} % ${tt("de toutes les cartes")}</p></div>${A.cartes ? A.cartes() : ""}
        <div class="ca-w"><button type="button" data-dust-log aria-label="${nf(doc.dust)} ${tt("cristaux")}, ${tt("Historique")}"><b>${nf(doc.dust)}</b><small>${window.MA.dustIcon(14)} ${tt("cristaux")}</small></button><button type="button" data-recycle><b>${nf(dups)}</b><small>${tt(dups > 1 ? "doublons" : "doublon")}</small></button><span><b>${nf(doc.frags || 0)}</b><small>${tt((doc.frags || 0) > 1 ? "fragments" : "fragment")}</small></span></div>
        <a class="ca-col" href="#/jouer/collection">${A.collection ? A.collection() : ""}<span><b>${tt("Collection")}</b><small>${tt("Toutes tes cartes, et celles qui te manquent.")}</small></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></a></section>
      <section class="bq-s"><div class="hub-grid ca-g">${tile("hub-full ca-shop", "#/jouer/boutique", "boutique", "Boutique", wait ? `${wait} ${tt(wait > 1 ? "cadeaux t'attendent" : "cadeau t'attend")}` : tt("Packs, offres et cadeaux."), wait ? tt("Gratuit") : "")}${tile("hub-art-s", "#/fusion", "fusion", "Fusion", tt("Fusionne tes doublons."))}${tile("hub-art-s", "#/jouer/echanges", "echanges", "Échanges", tt("Échange tes doublons."))}${tile("hub-full", "#/jouer/plus", "plus", "Plus", tt("Albums, raretés, vitrine, aide."))}</div></section>
      ${best.length ? `<section class="bq-s"><header class="bq-h"><h2>${tt("Tes plus belles cartes")}</h2></header><div class="ca-b">${best.map((id) => `<button type="button" data-card="${C.esc(id)}" aria-label="${C.esc(cardObj(id).brand + " " + cardObj(id).model)}">${cardHtml(cardObj(id), { owned: true, count: 0, lv: lvOf(id), cls: "tcg-mini" })}</button>`).join("")}</div></section>` : ""}</div>`;
  }
  /** page « Plus » : la collection en un coup d'œil, les quatre rubriques, les albums presque finis et chaque rareté */
  function moreHtml(sets, full, nRar, nShow, A) {
    const tile = (tag, attrs, key, t, sub) => `<${tag} ${attrs} class="hub-tile hub-art-tile hub-art-s bq-tile">${A[key] ? A[key]() : ""}<span class="hub-txt"><b>${tt(t)}</b><small>${sub}</small></span></${tag}>`;
    const near = sets.map((s) => ({ s, have: s.ids.filter((id) => countOf(id) > 0).length })).filter((x) => x.have && x.have < x.s.ids.length).sort((a, b) => b.have / b.s.ids.length - a.have / a.s.ids.length).slice(0, 4);
    const ready = sets.filter((s) => s.ids.length && s.ids.every((id) => countOf(id) > 0) && !(claims && claims[s.id])).length;
    const rar = ORDER.map((r) => { const l = C.cars.filter((c) => rarityOf(c) === r); return { r, all: l.length, have: l.filter((c) => countOf(c.id) > 0).length }; }).filter((x) => x.all);
    return `<div class="bq pj"><section class="bq-w pj-hero"><div class="bq-wt"><small>${tt("Albums terminés")}</small><b>${full}<i> / ${sets.length}</i></b><span class="pj-bar"><u style="width:${pct(full, sets.length)}%"></u></span><p>${tt("Chaque album complet rapporte des cristaux.")}</p></div>${A.plus ? A.plus() : ""}</section>
      ${ready ? `<a class="pj-claim" href="#/jouer/albums"><span><b>${ready} ${tt(ready > 1 ? "albums terminés" : "album terminé")}</b><small>${tt("Leurs récompenses t'attendent.")}</small></span><span class="cta-btn fill-btn">${tt("Récupérer")}</span></a>` : ""}
      <section class="bq-s"><div class="hub-grid pj-4">${tile("a", 'href="#/jouer/albums"', "albums", "Albums", `${full} / ${sets.length} ${tt("terminés")}`)}${tile("a", 'href="#/jouer/raretes"', "raretes", "Raretés", `${nRar} ${tt("niveaux")}`)}${tile("a", 'href="#/jouer/vitrine"', "vitrine", "Ma vitrine", `${nShow} / 6 ${tt("cartes exposées")}`)}${tile("button", 'type="button" data-card-guide', "comprendre", "Comprendre", tt("IC, IP et échelons."))}</div></section>
      ${near.length ? `<section class="bq-s"><header class="bq-h"><h2>${tt("Tes albums en cours")}</h2></header><div class="ch-l two">${near.map(({ s, have }) => `<button type="button" class="ch-r" data-album="${C.esc(s.id)}"><span class="su-m on" style="--p:${pct(have, s.ids.length)}%" aria-hidden="true"><i class="n">${pct(have, s.ids.length)}<small>%</small></i></span><span class="ch-t"><b>${C.esc(tt(s.name))}</b><small>${have} / ${s.ids.length} · ${tt("encore")} ${s.ids.length - have}</small><span class="bq-price">+${dust$(s.reward)}</span></span></button>`).join("")}</div></section>` : ""}
      <section class="bq-s"><header class="bq-h"><h2>${tt("Par rareté")}</h2></header><div class="mo-r">${rar.map((x) => `<a href="#/jouer/raretes" class="mo-i" data-rar-pick="${x.r}"><span class="tcg-rar-chip ${x.r}">${tt(RAR[x.r].label)}</span><b>${x.have}<i> / ${x.all}</i></b>${gauge(x.have, x.all)}</a>`).join("")}</div></section></div>`;
  }
  function hubHtml(more) {
    const sets = allSets(), full = sets.filter((s) => s.ids.length && s.ids.every((id) => countOf(id) > 0)).length;
    const nRar = ORDER.filter((r) => C.cars.some((c) => rarityOf(c) === r)).length;
    const nShow = ((showcase && showcase.ids) || []).filter((id) => isOwned(id) && cardObj(id)).length;
    const A = (window.MAEmoji && window.MAEmoji.hubArt) || {};
    if (more) return moreHtml(sets, full, nRar, nShow, A);
    return cardsHtml(A);
  }
  const RAR_T = { mythic: "Se gagnent en complétant un album, jamais dans un pack.", shiny: "Le sommet : IC et IP au plus haut. Environ 1 pack sur 140.", legendary: "Les grandes icônes. Très rares en pack.", epic: "Des voitures d'exception, déjà rares en pack.", rare: "Des sportives et des modèles recherchés.", common: "Les voitures du quotidien et les sportives accessibles." };
  /** page Raretés : une tuile par rareté, avec une vraie carte ; un clic affiche les cartes de cette rareté */
  function raretesHtml() {
    const L = ORDER.map((r) => { const l = C.cars.filter((c) => rarityOf(c) === r), own = l.filter((c) => countOf(c.id) > 0); return { r, all: l.length, have: own.length, card: own.find((c) => c.image) || own[0] || l.find((c) => c.image) || l[0] }; }).filter((x) => x.all);
    const cur = rarSel && L.find((x) => x.r === rarSel), chip = (r) => `<span class="tcg-rar-chip ${r}">${tt(RAR[r].label)}</span>`;
    if (cur) return `<div class="bq pj ra-one"><div class="fx-quick" role="group" aria-label="${tt("Raretés")}"><button type="button" class="fx-chip" data-rar-back>${tt("Toutes les raretés")}</button>${L.map((x) => `<button type="button" class="fx-chip${x.r === rarSel ? " on" : ""}" data-rar-pick="${x.r}" aria-pressed="${x.r === rarSel}">${tt(RAR[x.r].label)}</button>`).join("")}</div><section class="ra-h">${chip(cur.r)}<b>${cur.have}<i> / ${cur.all}</i></b>${gauge(cur.have, cur.all)}<p>${tt(RAR_T[cur.r] || "")}</p></section></div>`;
    const have = L.reduce((t, x) => t + x.have, 0), all = L.reduce((t, x) => t + x.all, 0), top = L.find((x) => x.have);
    return `<div class="bq pj">${heroOf("Toutes raretés", have, all, top ? `${tt("Ta plus haute rareté")} : <b>${tt(RAR[top.r].label)}</b>` : tt("Ouvre un pack pour commencer."), "raretes", `<button type="button" data-card-guide>${tt("Comprendre les cartes")}</button>`)}
      <div class="ra-g">${L.map((x) => `<button type="button" class="ra-c" data-rar-pick="${x.r}"><span class="ra-t">${chip(x.r)}<b>${x.have}<i> / ${x.all}</i></b>${gauge(x.have, x.all)}<small>${tt(RAR_T[x.r] || "")}</small></span><span class="ra-i" aria-hidden="true">${x.card ? cardHtml(x.card, { owned: x.have > 0, count: 0, lv: x.have > 0 ? lvOf(x.card.id) : 0, cls: "tcg-mini" }) : ""}</span></button>`).join("")}</div></div>`;
  }
  function albumsHtml() {
    const sets = allSets().map((s) => { const have = s.ids.filter((id) => countOf(id) > 0).length; return Object.assign({ have, done: !!(claims && claims[s.id]), full: have === s.ids.length }, s); });
    const ready = sets.filter((s) => s.full && !s.done), list = sets.filter((s) => s.kind === albumKind).sort((a, b) => (b.full && !b.done) - (a.full && !a.done) || (a.done - b.done) || (b.have / b.ids.length) - (a.have / a.ids.length));
    /** une tuile d'album : trois voitures de la série (en couleur si tu les as), l'avancement et la récompense */
    const tile = (s) => {
      const leg = s.legend && cardObj(s.legend), got = leg && countOf(leg.id) > 0, p = pct(s.have, s.ids.length), left = s.ids.length - s.have, cs = s.ids.map((id) => C.carsById.get(id)).filter((c) => c && c.image);
      const show = cs.filter((c) => countOf(c.id) > 0).concat(cs.filter((c) => !countOf(c.id))).slice(0, 3);
      return `<button type="button" class="al-c${s.done ? " done" : ""}${s.full && !s.done ? " ready" : ""}" data-album="${C.esc(s.id)}"><span class="al-i" aria-hidden="true">${show.map((c) => `<img src="${C.esc(C.safeUrl(c.image) || "")}" alt="" loading="lazy" decoding="async" data-fallback="car" class="${countOf(c.id) > 0 ? "" : "off"}">`).join("")}</span>
        <span class="al-t"><b>${C.esc(tt(s.name))}</b><em>${p} %</em></span><span class="pj-bar"><u style="width:${p}%"></u></span>
        <span class="al-f"><small>${s.done ? tt("Terminé") : s.full ? tt("À récupérer") : `${s.have} / ${s.ids.length}`}</small>${s.done ? "" : `<span class="bq-price">+${dust$(s.reward)}</span>`}</span>${leg ? `<span class="al-l${got ? " got" : ""}">${tt(got ? "Carte Héritage obtenue" : "Carte Héritage à gagner")}</span>` : ""}</button>`;
    };
    const nd = sets.filter((s) => s.done).length, sum = ready.reduce((t, s) => t + s.reward, 0);
    return `<div class="bq pj">${heroOf("Albums terminés", nd, sets.length, tt("Chaque album complet rapporte des cristaux, et parfois une carte Héritage."), "albums")}
      ${ready.length ? `<div class="pj-claim"><span><b>${ready.length} ${tt(ready.length > 1 ? "albums terminés" : "album terminé")}</b><small>+${dust$(sum)}</small></span><button type="button" class="cta-btn fill-btn" data-set-claim ${busy ? "disabled" : ""}>${tt("Récupérer")}</button></div>` : ""}
      <section class="bq-s"><header class="bq-h"><h2>${tt(kindLabel[albumKind])}</h2><span class="bq-clock"><b>${list.filter((s) => s.full).length}</b> / ${list.length}</span></header><div class="fx-quick" role="group" aria-label="${tt("Type d'album")}">${Object.keys(kindLabel).map((k) => `<button type="button" class="fx-chip${k === albumKind ? " on" : ""}" data-akind="${k}" aria-pressed="${k === albumKind}">${tt(kindLabel[k])}</button>`).join("")}</div>
      <div class="al-g">${list.map(tile).join("") || `<p class="pj-lead">${tt("Aucun album de ce type.")}</p>`}</div></section><section class="bq-s"><header class="bq-h"><h2>${tt("Titres")}</h2></header><div id="cg-titles" class="cg-titles"></div></section></div>`;
  }
  let albumFilt = "all", albumRar = "all", albumShow = 24;
  const albumCars = (cars) => cars.filter((c) => (albumFilt === "all" || (albumFilt === "owned") === (countOf(c.id) > 0)) && (albumRar === "all" || rarityOf(c) === albumRar));
  /** haut de l'album : anneau de progression, récompenses, jalons et raretés (cliquables pour filtrer) */
  function albumHead(cars, s, done, leg) {
    const have = cars.filter((c) => countOf(c.id) > 0).length, p = pct(have, cars.length), left = cars.length - have, full = left === 0;
    const rows = ORDER.map((r) => { const all = cars.filter((c) => rarityOf(c) === r); if (!all.length) return ""; const h = all.filter((c) => countOf(c.id) > 0).length;
      return `<button type="button" class="fx-chip dot${albumRar === r ? " on" : ""}" style="--dot:${RC[r]}" data-arar="${r}" aria-pressed="${albumRar === r}">${tt(RAR[r].label)} <em>${h}/${all.length}</em></button>`; }).join("");
    return `<section class="ao-h"><span class="su-m on" style="--p:${p}%" aria-hidden="true"><i class="n">${p}<small>%</small></i></span><div><b>${have}<i> / ${cars.length}</i></b><small>${done ? tt("Terminé, récompense récupérée") : full ? tt("Complet : récupère ta récompense") : `${tt("Encore")} ${left} ${tt(left > 1 ? "cartes" : "carte")}`}</small></div><span class="ao-r"><span class="bq-price">${dust$(s.reward)}</span>${leg ? `<em>${tt("+ carte Héritage")}</em>` : ""}</span></section>
      <div class="fx-quick" role="group" aria-label="${tt("Filtrer")}">${[["all", "Toutes", cars.length], ["missing", "Manquantes", left], ["owned", "Possédées", have]].map(([k, l, n]) => `<button type="button" class="fx-chip${albumFilt === k ? " on" : ""}" data-afilt="${k}" aria-pressed="${albumFilt === k}">${tt(l)} <em>${n}</em></button>`).join("")}</div>
      <div class="fx-quick" role="group" aria-label="${tt("Raretés")}">${rows}</div>`;
  }
  function albumPage(cars) {
    const list = albumCars(cars);
    if (!list.length) return `<p class="ab3-empty">${albumFilt === "owned" ? "Tu n'as encore aucune carte de cette sélection." : "Rien à afficher : tout est déjà dans ta collection !"}</p>`;
    return list.slice(0, albumShow).map((c) => cardHtml(c, { owned: countOf(c.id) > 0, count: countOf(c.id), lv: lvOf(c.id) })).join("") +
      (list.length > albumShow ? `<button type="button" class="cta-btn btn-ghost ab3-more" data-amore>${tt("Afficher plus")} (${list.length - albumShow})</button>` : "");
  }
  function showAlbum(id) {
    const s = allSets().find((x) => x.id === id); if (!s) return;
    albumFilt = "all"; albumRar = "all"; albumShow = 24;
    const cars = s.ids.map((i) => C.carsById.get(i)).filter(Boolean).sort((a, b) => numberOf(a) - numberOf(b));
    const have = cars.filter((c) => countOf(c.id) > 0).length, done = !!(claims && claims[s.id]), full = have === cars.length, leg = s.legend && cardObj(s.legend);
    const o = mountOverlay("album", "Album " + s.name, `<div class="tcg-stage cg-album-ov ab3">
      <header class="ab3-bar"><button type="button" class="dc-x" data-close aria-label="Fermer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button><div><small>${C.esc(kindLabel[s.kind] || "Album")}</small><h2>${C.esc(s.name)}</h2></div></header>
      <div id="ab-head">${albumHead(cars, s, done, leg)}</div>
      <div class="ab3-grid" id="cg-album-grid">${albumPage(cars)}</div>
      ${leg ? `<section class="ao-l"><div><h3>${tt("Carte Héritage")}</h3><p>${tt(countOf(leg.id) > 0 ? "Tu l'as déjà obtenue." : "Termine l'album pour l'obtenir.")}</p></div><div class="cg-legend-slot">${cardHtml(leg, { owned: countOf(leg.id) > 0, count: 0, lv: lvOf(leg.id) })}</div></section>` : ""}
      ${full && !done ? `<div class="ab3-dock"><button type="button" class="cta-btn fill-btn" data-set-claim>${tt("Récupérer la récompense")}</button></div>` : ""}</div>`);
    const redraw = () => { const g = o.querySelector("#cg-album-grid"), h = o.querySelector("#ab-head"); if (g) g.innerHTML = albumPage(cars); if (h) h.innerHTML = albumHead(cars, s, done, leg); };
    o.addEventListener("click", (e) => {
      if (e.target === o || e.target.closest("[data-close]")) { closeOverlay(); return; }
      const af = e.target.closest("[data-afilt]"); if (af) { albumFilt = af.dataset.afilt; albumShow = 24; redraw(); return; }
      const ar = e.target.closest("[data-arar]"); if (ar) { albumRar = albumRar === ar.dataset.arar ? "all" : ar.dataset.arar; albumShow = 24; redraw(); return; }
      if (e.target.closest("[data-amore]")) { albumShow += 24; const g = o.querySelector("#cg-album-grid"); if (g) g.innerHTML = albumPage(cars); return; }
      const cd = e.target.closest("[data-card]"); if (cd) { showDetail(cd.dataset.card, albumCars(cars).map((c) => c.id)); return; }
      if (e.target.closest("[data-set-claim]")) claimAlbums(true);
    });
  }
  async function claimAlbums(fromOverlay) {
    if (busy) return; busy = true; renderHero();
    try {
      const r = await API("claimSets", {});
      claims = r.done || claims; applyDoc(r.doc); albumDot();
      if (r.claimed && r.claimed.length) {
        C.toast("Album complété : " + r.claimed.map((x) => x.name).join(", ") + " · +" + r.total + " cristaux" + (r.legends && r.legends.length ? " · carte Héritage obtenue !" : ""), "ok");
        if (r.legends && r.legends.length) { buzz([30, 40, 60]); const lg = cardObj(r.legends[0]); if (lg) { busy = false; if (fromOverlay) closeOverlay(); showDetail(lg.id, [], {}); return; } }
      } else C.toast("Aucun album à récupérer.", "ok");
      if (fromOverlay) closeOverlay();
    } catch (e) { C.toast(e.message || "Impossible pour l'instant.", "err"); }
    finally { busy = false; renderHero(); }
  }
  function editShowcase() {
    if (!doc || !C.requireLogin()) return;
    let sel = ((showcase && showcase.ids) || []).filter(isOwned).slice(0, 6), q = "", bg = (showcase && showcase.bg) || "", rf = "";
    const owned = Object.keys(doc.owned).filter((id) => doc.owned[id] > 0 && cardObj(id)).map(cardObj).sort((a, b) => ORDER.indexOf(rarityOf(b)) - ORDER.indexOf(rarityOf(a)) || (b.stats.power || 0) - (a.stats.power || 0));
    const X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">', XC = X + '<path d="M7 7l10 10M17 7L7 17"/></svg>'; let pane = "cards";
    const o = mountOverlay("showcase", tt("Personnaliser ma vitrine"), `<div class="vt">
      <header class="vt-top"><h2>${tt("Ma vitrine")}</h2><span id="sc-count"></span><button type="button" class="dc-x" data-close aria-label="${tt("Fermer")}">${XC}</button></header>
      <div class="vt-in"><div class="vi-stage" id="sc-prev"></div><div class="vt-tabs du-ch" role="group" aria-label="${tt("Personnaliser ma vitrine")}"><button type="button" class="fx-chip" data-sc-pane="cards">${tt("Choisir les cartes")}</button><button type="button" class="fx-chip" data-sc-pane="bg">${tt("Choisir le fond")}</button></div>
        <section data-pane="bg"><div class="vt-bgs" id="sc-bgs" role="group" aria-label="${tt("Fond de la vitrine")}"></div></section>
        <section data-pane="cards"><label class="du-q">${X}<circle cx="11" cy="11" r="7"/><path d="M20.500 20.500 16 16"/></svg><input type="search" id="sc-q" placeholder="${tt("Rechercher parmi tes cartes…")}" aria-label="${tt("Rechercher une carte")}" autocomplete="off"></label><div class="fx-quick" id="sc-rf" role="group" aria-label="${tt("Raretés")}"></div><div class="vt-grid" id="sc-grid"></div></section></div>
      <footer class="vt-foot"><button type="button" class="cta-btn fill-btn" data-sc-save>${tt("Enregistrer ma vitrine")}</button></footer></div>`);
    const slot = (i) => { const c = sel[i] ? cardObj(sel[i]) : null; if (!c) return `<div class="vi-s empty"><i>${i + 1}</i></div>`;
      return `<div class="vi-s">${cardHtml(c, { owned: true, count: 0, lv: lvOf(c.id), cls: "tcg-mini" })}<span class="vi-b"><button type="button" data-sc-mv="${i}" data-d="-1" ${i ? "" : "disabled"} aria-label="${tt("Avancer")}">${X}<path d="M15 6l-6 6 6 6"/></svg></button><button type="button" data-sc-rm="${i}" aria-label="${tt("Retirer")}">${XC}</button><button type="button" data-sc-mv="${i}" data-d="1" ${i < sel.length - 1 ? "" : "disabled"} aria-label="${tt("Reculer")}">${X}<path d="M9 6l6 6-6 6"/></svg></button></span></div>`; };
    const paint = (full) => {
      const nq = C.normalize(q), list = owned.filter((c) => (!rf || rarityOf(c) === rf) && (!nq || C.normalize(c.brand + " " + c.model).includes(nq))).slice(0, 240);
      o.querySelector("#sc-count").textContent = sel.length + " / 6"; o.querySelectorAll("[data-sc-pane]").forEach((x) => { const on = x.dataset.scPane === pane; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); }); o.querySelectorAll("[data-pane]").forEach((x) => { x.hidden = x.dataset.pane !== pane; });
      const pv = o.querySelector("#sc-prev"); pv.dataset.bg = bg; pv.innerHTML = [0, 1, 2, 3, 4, 5].map(slot).join("");
      o.querySelector("#sc-bgs").innerHTML = `<button type="button" class="vt-bg${bg ? "" : " on"}" data-sc-bg="" title="Aucun"><i></i><span>${tt("Aucun")}</span></button>` + Object.keys(SC_BG).map((k) => `<button type="button" class="vt-bg${bg === k ? " on" : ""}" data-sc-bg="${k}" title="${SC_BG[k]}"><i data-bg="${k}"></i><span>${tt(SC_BG[k])}</span></button>`).join("");
      if (full !== false) {
        const have = ORDER.filter((r) => owned.some((c) => rarityOf(c) === r)).reverse();
        o.querySelector("#sc-rf").innerHTML = `<button type="button" class="fx-chip${rf ? "" : " on"}" data-sc-rf="">${tt("Toutes")}</button>` + have.map((r) => `<button type="button" class="fx-chip${rf === r ? " on" : ""}" data-sc-rf="${r}">${C.esc(tt((RAR[r] || {}).label || r))}</button>`).join("");
      }
      o.querySelector("#sc-grid").innerHTML = list.map((c) => `<div class="cg-pickcard${sel.indexOf(c.id) >= 0 ? " on" : ""}" data-pick="${C.esc(c.id)}" role="button" tabindex="0" aria-pressed="${sel.indexOf(c.id) >= 0}">${cardHtml(c, { owned: true, count: 0, lv: lvOf(c.id) })}<span class="cg-tick" aria-hidden="true">${sel.indexOf(c.id) >= 0 ? sel.indexOf(c.id) + 1 : ""}</span></div>`).join("") || `<p class="lap-meta">Aucune carte.</p>`;
    };
    paint();
    o.addEventListener("input", (e) => { if (e.target.id === "sc-q") { q = e.target.value; paint(false); } });
    o.addEventListener("keydown", (e) => { const pk = e.target.closest && e.target.closest("[data-pick]"); if (pk && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pk.click(); } });
    o.addEventListener("click", async (e) => {
      if (e.target === o || e.target.closest("[data-close]")) { closeOverlay(); return; }
      const pn = e.target.closest("[data-sc-pane]"); if (pn) { pane = pn.dataset.scPane; paint(false); return; }
      const mv = e.target.closest("[data-sc-mv]");
      if (mv) { const i = Number(mv.dataset.scMv), j = i + Number(mv.dataset.d); if (j >= 0 && j < sel.length) { const t = sel[i]; sel[i] = sel[j]; sel[j] = t; paint(false); } return; }
      const rm = e.target.closest("[data-sc-rm]"); if (rm) { sel.splice(Number(rm.dataset.scRm), 1); paint(false); return; }
      const rfb = e.target.closest("[data-sc-rf]"); if (rfb) { rf = rfb.dataset.scRf; paint(); return; }
      const gb = e.target.closest("[data-sc-bg]"); if (gb) { bg = gb.dataset.scBg; paint(false); return; }
      const pk = e.target.closest("[data-pick]");
      if (pk) { const id = pk.dataset.pick, i = sel.indexOf(id); if (i >= 0) sel.splice(i, 1); else if (sel.length < 6) sel.push(id); else C.toast("6 cartes maximum.", "err"); paint(false); return; }
      if (e.target.closest("[data-sc-save]")) { if (await saveShowcase({ ids: sel, bg })) { C.toast("Vitrine enregistrée.", "ok"); closeOverlay(); } }
    });
  }
  async function toggleMyCar(id) {
    if (!showcase) await loadMyShowcase();
    const cur = (showcase.cars || []).slice(), i = cur.indexOf(id);
    if (i >= 0) cur.splice(i, 1); else if (cur.length >= 3) { C.toast("3 voitures maximum sur ton profil.", "err"); return; } else cur.push(id);
    if (await saveShowcase({ cars: cur })) { C.toast(i >= 0 ? "Carte masquée de ton profil." : "Carte visible sur ton profil.", "ok"); renderHero(); }
  }

  // ----- collection : recherche, filtres, tri
  let sortBy = store.get("ma_cards_sort", "num"), view = store.get("ma_cards_view", "grid");
  const zeroKey = (c) => Number(c.stats.zero) || 99;
  const COLL_FR = new Intl.Collator("fr");
  const ixN = (c, k) => { const x = G.indexOf(c.id); return x ? x[k] : -1; };
  function sortList(list) {
    const byNum = (a, b) => (numberOf(a) || (a.circuit ? 9000 : 0)) - (numberOf(b) || (b.circuit ? 9000 : 0)) || String(a.id).localeCompare(String(b.id));
    const cmp = {
      num: byNum,
      rar: (a, b) => ORDER.indexOf(rarityOf(a)) - ORDER.indexOf(rarityOf(b)) || byNum(a, b),
      power: (a, b) => b.stats.power - a.stats.power || byNum(a, b),
      speed: (a, b) => b.stats.speed - a.stats.speed || byNum(a, b),
      zero: (a, b) => zeroKey(a) - zeroKey(b) || byNum(a, b),
      brand: (a, b) => COLL_FR.compare(a.brand, b.brand) || COLL_FR.compare(a.model, b.model) || byNum(a, b),
      ic: (a, b) => ixN(b, "icN") - ixN(a, "icN") || ixN(b, "ipN") - ixN(a, "ipN") || byNum(a, b),
      ip: (a, b) => ixN(b, "ipN") - ixN(a, "ipN") || ixN(b, "icN") - ixN(a, "icN") || byNum(a, b),
      owned: (a, b) => countOf(b.id) - countOf(a.id) || byNum(a, b),
      level: (a, b) => lvOf(b.id) - lvOf(a.id) || byNum(a, b),
      year: (a, b) => (G.yearOf(a) || 9999) - (G.yearOf(b) || 9999) || byNum(a, b),
      yeard: (a, b) => (G.yearOf(b) || 0) - (G.yearOf(a) || 0) || byNum(a, b)
    };
    return list.sort(cmp[sortBy] || byNum);
  }
  function visibleList() {
    indexCars();
    const q = C.normalize(query);
    const base = filter === "circuits" ? G.circuitRows().map((r) => cardObj(r[0])).concat(G.LIVERIES.map((r) => cardObj(r[0]))).filter(Boolean) : C.cars;
    const list = base.filter((c) => {
      const n = countOf(c.id);
      if (filter === "owned" && !n) return false;
      if (filter === "missing" && n) return false;
      if (filter === "dups" && n < 2) return false;
      if (filter === "wish" && !(wish || []).includes(c.id)) return false;
      if (rarFilter !== "all" && rarityOf(c) !== rarFilter) return false;
      if (icFilter !== "all" || ipFilter !== "all") { const x = G.indexOf(c.id); if (!x || (icFilter !== "all" && x.ic !== icFilter) || (ipFilter !== "all" && x.ip !== ipFilter)) return false; }
      if (countryFilter !== "all" && !c.circuit && G.countryOf(c.brand) !== countryFilter) return false;
      if (minPower && !c.circuit && c.stats.power < minPower) return false;
      return !q || window.MA.matchText(c.brand + " " + c.model, q);
    });
    return sortList(list);
  }
  let cfx = null, curList = [], gridPage = 0, gridSig = "";
  const PAGE = 25;
  const cardTpl = (c, w, sn) => cardHtml(c, { owned: countOf(c.id) > 0, count: countOf(c.id), wish: w.has(c.id) && !countOf(c.id), isNew: countOf(c.id) > 0 && !sn.has(c.id), lv: lvOf(c.id) });
  /** pagination : 25 cartes par page, boutons Précédent / Suivant */
  function pagerHtml(attr, page, n) {
    const pages = Math.ceil(n / PAGE); if (pages <= 1) return "";
    return `<nav class="cg-pager" aria-label="Pages"><button type="button" class="cta-btn btn-ghost compact-btn" ${attr}="${page - 1}" ${page <= 0 ? "disabled" : ""}>Précédent</button><span class="cg-pg-n">Page ${page + 1} sur ${pages}</span><button type="button" class="cta-btn btn-ghost compact-btn" ${attr}="${page + 1}" ${page >= pages - 1 ? "disabled" : ""}>Suivant</button></nav>`;
  }
  function appendChunk() {
    const el = document.getElementById("tcg-grid"); if (!el) return;
    const old = el.querySelector(".cg-pager"); if (old) old.remove();
    const w = new Set(wish || []), sn = seenSet(), slice = curList.slice(gridPage * PAGE, (gridPage + 1) * PAGE);
    el.insertAdjacentHTML("beforeend", slice.map((c) => cardTpl(c, w, sn)).join("") + pagerHtml("data-gpage", gridPage, curList.length));
    paintSel();
  }
  function renderGrid() {
    const el = document.getElementById("tcg-grid"); if (!el || !doc) return;
    curList = visibleList();
    const sig = [filter, rarFilter, icFilter, ipFilter, countryFilter, minPower, sortBy, query, view].join("|");
    if (sig !== gridSig) { gridSig = sig; gridPage = 0; }
    if (gridPage * PAGE >= curList.length) gridPage = Math.max(0, Math.ceil(curList.length / PAGE) - 1);
    syncToolbar();
    el.className = "tcg-grid" + (view === "compact" ? " compact" : view === "binder" ? " binder" : "");
    const sp = Array.from(specials.values()).filter((s) => (filter === "all" ? (countOf(s.id) > 0 || (s.claimable && s.active !== false)) : filter === "owned" ? countOf(s.id) > 0 : false) && rarFilter === "all" && icFilter === "all" && ipFilter === "all" && countryFilter === "all" && !minPower && sortBy === "num");
    const sn = seenSet();
    el.innerHTML = sp.length && !query ? `<div class="tcg-sec">✦ Éditions limitées</div>${sp.map((s) => cardHtml(cardObj(s.id), { owned: countOf(s.id) > 0, count: countOf(s.id), isNew: countOf(s.id) > 0 && !sn.has(s.id), lv: lvOf(s.id) })).join("")}<div class="tcg-sec">Catalogue</div>` : "";
    if (!curList.length) { el.insertAdjacentHTML("beforeend", `<div class="empty-note tcg-empty">Aucune carte pour ce filtre.</div>`); return; }
    appendChunk();
  }
  /** barre de filtres de la collection (js/filters.js) : la même que dans le catalogue */
  const syncToolbar = () => { if (cfx) cfx.paint(); };
  function cardFilters() {
    const host = document.getElementById("cards-fx"); if (!host) return;
    if (host.classList.contains("fx")) { syncToolbar(); return; }
    const all = (l, list) => [["all", l]].concat(list);
    const put = { filter: (v) => { filter = v; }, rar: (v) => { rarFilter = v; }, ic: (v) => { icFilter = v; }, ip: (v) => { ipFilter = v; }, country: (v) => { countryFilter = v; }, minp: (v) => { minPower = Number(v) || 0; }, query: (v) => { query = v; }, sort: (v) => { sortBy = v; store.set("ma_cards_sort", v); }, view: (v) => { view = v; store.set("ma_cards_view", v); } };
    cfx = window.MAFilters.mount(host, {
      search: { id: "cards-search", ph: "Rechercher une carte…" }, quick: "filter", noun: ["carte", "cartes"], count: () => curList.length,
      get: () => ({ filter, rar: rarFilter, ic: icFilter, ip: ipFilter, country: countryFilter, minp: minPower, query, sort: sortBy, view }),
      set: (k, v, quiet) => { put[k](v); if (!quiet) renderGrid(); }, apply: () => renderGrid(), def: { minp: 0 },
      sort: { opts: [["num", "Numéro"], ["rar", "Échelon"], ["ic", "IC"], ["ip", "IP"], ["owned", "Doublons d'abord"], ["level", "Niveau"], ["power", "Puissance"], ["speed", "Vitesse"], ["zero", "0 à 100"], ["brand", "Marque"], ["year", "Plus anciennes"], ["yeard", "Plus récentes"]] },
      views: { opts: [["grid", "Grille", "grid"], ["compact", "Compact", "dense"], ["binder", "Classeur", "book"]] },
      groups: [
        { key: "filter", label: "Mes cartes", opts: [["all", "Toutes"], ["owned", "Possédées"], ["missing", "Manquantes"], ["dups", "Doublons"], ["wish", "Souhaits"], ["circuits", "Circuits et livrées"]] },
        { key: "rar", label: "Échelon", opts: all("Tous", ORDER.map((r) => [r, RAR[r].label, RC[r]])) },
        { key: "ic", label: "IC (collection)", tag: "IC", opts: all("Tous", G.IC_LEVELS.map((k) => [k, k])) },
        { key: "ip", label: "IP (performance)", tag: "IP", opts: all("Tous", G.IP_LEVELS.map((k) => [k, k])) },
        { key: "country", label: "Pays", opts: all("Tous", (G.COUNTRIES || []).map((k) => [k.id, k.label])) },
        { key: "minp", label: "Puissance", opts: [[0, "Toutes"], [150, "150 ch et plus"], [300, "300 ch et plus"], [500, "500 ch et plus"], [800, "800 ch et plus"]] }
      ] });
  }

  // ------------------------------------------------------------------ Atelier : on choisit des cartes, la barre du bas propose les actions possibles
  let selMode = false, sel = [], atBar = null;
  const FUSE_N = () => (G.FUSE_COUNT || 5);
  const atCars = () => sel.map((id) => cardObj(id)).filter(Boolean);
  function atInfo() {
    const ch = atCars().map((car) => ({ id: car.id, car, qty: countOf(car.id), r: rarityOf(car), sp: !!G.isSpecial(car.id) }));
    const n = ch.length, sameRar = n > 0 && ch.every((c) => c.r === ch[0].r), extra = ch.reduce((t, c) => t + Math.max(0, c.qty - 1), 0);
    return { ch, n, sameRar, extra, anyDup: ch.some((c) => c.qty > 1), noSpecial: ch.every((c) => !c.sp) };
  }
  function atActions() {
    const i = atInfo(), A = (act, label, off, main) => ({ act, label, off: !!off, main: !!main });
    let title = "Aucune carte choisie", hint = "Touche une carte pour la sélectionner.", actions = [];
    if (i.n === 1) {
      const c = i.ch[0], canSell = c.qty > 1 && !c.sp && c.r !== "mythic";
      title = String(c.car.model || c.id).replace(/\s*\(.*$/, ""); hint = c.qty > 1 ? c.qty + " exemplaires : " + (c.qty - 1) + " en trop." : "1 exemplaire.";
      actions = [A("inspect", "Inspecter", 0, 1), A("showcase", "Vitrine"), A("sell", "Vendre", !canSell), A("swap", "Proposer", c.qty < 2 || c.sp)];
    } else if (i.n >= 2) {
      title = i.n + " cartes";
      const plain = i.ch.every((c) => C.cars.some((x) => x.id === c.id)), FN = FUSE_N(), canFuse = i.sameRar && i.noSpecial && !!(G.FUSE_NEXT && G.FUSE_NEXT[i.ch[0].r]);
      if (i.n === 2) {
        hint = i.anyDup ? "Compare-les ou propose un échange." : "Un échange demande au moins un doublon.";
        actions = [A("compare", "Comparer", !plain, 1), A("trade", "Échanger", !i.anyDup)];
        if (canFuse && i.extra >= FN) actions.push(A("fuse", "Fusionner " + FN + " doublons", 0));
      } else if (canFuse && i.extra >= FN) { hint = i.extra + " doublons " + RAR[i.ch[0].r].label + " : " + FN + " = 1 carte de rareté supérieure."; actions = [A("fuse", "Fusionner " + FN + " doublons", 0, 1), A("compare", "Comparer", !plain || i.n > 4)]; }
      else { hint = canFuse ? i.extra + " doublon(s) sur " + FN + " requis pour fusionner." : "La fusion demande une seule rareté (hors éditions)."; actions = [A("fuse", "Fusionner", 1, 1), A("compare", "Comparer", !plain || i.n > 4)]; }
    }
    return { title, hint, actions };
  }
  function atBarEl() {
    if (atBar && document.body.contains(atBar)) return atBar;
    atBar = document.createElement("div"); atBar.id = "atelier-bar"; atBar.className = "at-bar"; atBar.hidden = true; atBar.setAttribute("role", "region"); atBar.setAttribute("aria-label", "Actions sur la sélection");
    document.body.appendChild(atBar); return atBar;
  }
  function paintSel() {
    const grid = document.getElementById("tcg-grid"); if (!grid) return;
    grid.classList.toggle("at-mode", selMode);
    grid.querySelectorAll("[data-card]").forEach((el) => { const on = selMode && sel.indexOf(el.dataset.card) >= 0; el.classList.toggle("at-on", on); if (selMode) el.setAttribute("aria-pressed", String(on)); else el.removeAttribute("aria-pressed"); });
  }
  function atRender() {
    const bar = atBarEl(), on = selMode && ctab === "mine" && isCardsRoute();
    document.querySelectorAll("[data-atelier-toggle]").forEach((b) => { b.setAttribute("aria-pressed", String(selMode)); b.textContent = selMode ? "Terminer" : "Sélectionner"; b.classList.toggle("on", selMode); });
    paintSel();
    bar.hidden = !on; document.body.classList.toggle("at-open", on);
    if (!on) return;
    const a = atActions();
    bar.innerHTML = `<p class="at-hint" role="status" aria-live="polite"><b>${C.esc(a.title)}</b> ${C.esc(a.hint)}</p><div class="at-acts">${a.actions.map((x) => `<button type="button" class="at-btn${x.main ? " main" : ""}" data-at="${x.act}"${x.off ? " disabled" : ""}>${C.esc(x.label)}</button>`).join("")}${sel.length ? `<button type="button" class="at-btn ghost" data-at="clear">Vider</button>` : ""}</div>`;
  }
  function atOff() { selMode = false; sel = []; atRender(); }
  function atToggle(id) {
    if (!countOf(id)) { C.toast("Cette carte n'est pas encore dans ta collection.", "err"); return; }
    const i = sel.indexOf(id);
    if (i >= 0) sel.splice(i, 1); else if (sel.length < 12) sel.push(id); else { C.toast("12 cartes au maximum.", "err"); return; }
    atRender();
  }
  async function atRun(act) {
    const i = atInfo(), first = i.ch[0]; if (!first && act !== "clear") return;
    if (act === "clear") { sel = []; atRender(); return; }
    if (act === "inspect") { showDetail(first.id, [first.id]); return; }
    if (act === "showcase") { editShowcase(); return; }
    if (act === "sell") { const id = first.id; atOff(); if (window.MAExchange) { window.MAHint = "market"; window.MAExchange.sell(id); } C.Router.go("/jouer/echanges"); return; }
    if (act === "swap" || act === "trade") { const id = (i.ch.find((c) => c.qty > 1) || first).id; atOff(); if (window.MATrades) window.MATrades.prefill(id); C.Router.go("/jouer/echanges"); return; }
    if (act === "compare") { const ids = i.ch.map((c) => c.id); atOff(); C.Router.go("/comparer/" + ids.map(encodeURIComponent).join(",")); return; }
    if (act === "fuse") {
      const FN = FUSE_N(), used = [];
      i.ch.forEach((c) => { for (let k = 0; k < c.qty - 1 && used.length < FN; k++) used.push(c.id); });
      if (used.length !== FN || !window.MAExchange) return;
      const r = first.r; atOff();
      await window.MAExchange.fuse(r, used);
      try { await load(true); } catch (_) { /* rechargement facultatif */ }
      render();
    }
  }
  /** ancienne adresse #/fusion : on ouvre l'Atelier avec les doublons les plus nombreux déjà choisis */
  function atPreselectFuse() {
    if (!doc) return;
    const FN = FUSE_N(), by = {};
    Object.keys(doc.owned || {}).forEach((id) => { const q = doc.owned[id] || 0, car = cardObj(id); if (q > 1 && car && !G.isSpecial(id)) { const r = rarityOf(car); if (G.FUSE_NEXT && G.FUSE_NEXT[r]) (by[r] = by[r] || []).push(id); } });
    const best = Object.keys(by).sort((a, b) => by[b].reduce((t, id) => t + doc.owned[id] - 1, 0) - by[a].reduce((t, id) => t + doc.owned[id] - 1, 0))[0];
    selMode = true; sel = [];
    if (best) { let tot = 0; by[best].sort((a, b) => doc.owned[b] - doc.owned[a]).forEach((id) => { if (tot < FN && sel.length < 12) { sel.push(id); tot += doc.owned[id] - 1; } }); }
    atRender();
  }
  const CARD_TABS = { cartes: "hub", plus: "more", albums: "albums", raretes: "raretes", vitrine: "vitrine", collection: "all", boutique: "shop" };
  const isCardsRoute = () => !!(C && C.Router && Object.keys(CARD_TABS).some((t) => C.Router.is("play", { tab: t })));

  // ----- structure de la page
  /** met à jour l'en-tête et le panneau visible (pas la grille de la collection) */
  function renderHero() {
    const top = document.getElementById("cg-top"); if (!top || !doc) return;
    indexCars();
    const total = C.cars.length + G.circuitRows().length + G.LIVERIES.length, owned = G.seenCount(doc.owned), dups = Object.keys(doc.owned).filter((k) => doc.owned[k] > 1).length;
    top.innerHTML = `<div class="cg-prog"><div class="cg-pt"><b>${owned}</b><span> / ${total} cartes</span><em>${pct(owned, total)} %</em></div>${gauge(owned, total, "big")}</div>
      <button type="button" class="cg-dust" data-dust-log title="Historique des cristaux"><span class="cg-di">${window.MA.dustIcon(22)}</span><b>${doc.dust}</b><small>cristaux · ${doc.frags || 0} fragment${(doc.frags || 0) > 1 ? "s" : ""}${dups ? " · " + dups + " doublon" + (dups > 1 ? "s" : "") : ""}</small></button>`;
    document.querySelectorAll("#cards-root [data-ctab]").forEach((b) => { const on = b.dataset.ctab === ctab; b.classList.toggle("active", on); b.setAttribute("aria-selected", String(on)); });
    const shop = document.getElementById("cg-shop"), mine = document.getElementById("cg-mine"), hub = document.getElementById("cg-hub");
    shop.hidden = cview !== "shop"; hub.hidden = cview !== "hub" && cview !== "more"; mine.hidden = cview === "shop" || cview === "more" || cview === "hub";
    const gridOn = cview === "all" || (cview === "raretes" && !!rarSel), blk = mine.querySelector('section[aria-label="Collection"]'); if (blk) blk.hidden = !gridOn;
    top.hidden = true;   // la progression est sur la page Cartes ; la collection commence par la recherche
    mine.classList.toggle("only", cview === "all");
    if (cview === "shop") window.MAShop.draw(shop, shopData());
    else {
      if (cview === "hub" || cview === "more") hub.innerHTML = hubHtml(cview === "more");
      const t = document.getElementById("cg-mine-top");
      if (t) {
        t.innerHTML = cview === "albums" ? albumsHtml() : cview === "vitrine" ? showcaseHtml() : cview === "raretes" ? raretesHtml() : "";
      }
    }
  }
  function fillTitles() {
    const box = document.getElementById("cg-titles"); if (!box || !window.MATitles || !doc) return;
    window.MATitles.pickerHtml(doc.claimed || []).then((h) => { const b = document.getElementById("cg-titles"); if (b) b.innerHTML = h; }).catch(() => {});
  }
  function render() {
    const root = document.getElementById("cards-root"); if (!root) return;
    if (!C.user) { root.innerHTML = `<div class="empty-note">Connecte-toi pour ouvrir des packs et collectionner les cartes du catalogue.<br><button type="button" class="cta-btn fill-btn mt" data-action="open-auth">Me connecter</button></div>`; return; }
    if (!doc) { root.innerHTML = `<div class="tcg-skeleton" aria-busy="true" aria-label="Chargement de ta collection"><i></i><i></i><i></i></div>`; return; }
    if (!document.getElementById("cg-top")) {
      root.innerHTML = `<div class="cg"><div class="cg-top" id="cg-top"></div>
        <div id="cg-hub" hidden></div>
        <div id="cg-shop" role="tabpanel"></div>
        <div id="cg-mine" role="tabpanel" hidden><div id="cg-mine-top"></div>
          <section class="cg-block" aria-label="Collection"><header class="cg-bh"><h3>Collection</h3><button type="button" class="cg-recycle at-toggle" data-atelier-toggle aria-pressed="false">Sélectionner</button><button type="button" class="cg-recycle" data-recycle>♻️ Recycler</button></header>
            <div id="cards-fx"></div>
            <div class="tcg-grid" id="tcg-grid"></div></section></div></div>`;
    }
    cardFilters(); renderHero(); if (cview === "all" || (cview === "raretes" && rarSel)) renderGrid();
    fillTitles();
  }

  // ------------------------------------------------------------------ profil public : collection et wishlist
  function profPage(ids, page) {
    return ids.slice(page * PAGE, (page + 1) * PAGE).map((id) => `<a href="${G.isSpecial(id) ? "#/jouer/collection" : "#/voiture/" + encodeURIComponent(id)}" class="tcg-mini-link">${cardHtml(cardObj(id), { cls: "tcg-mini", lv: pubLv[id] || 1 })}</a>`).join("") + pagerHtml("data-ppage", page, ids.length);
  }
  async function renderProfile(uid) {
    let el = document.getElementById("pub-cards");
    if (!el) { const a = document.getElementById("pub-gamify") || document.getElementById("pub-badges-slot"); if (!a) return; el = document.createElement("div"); el.id = "pub-cards"; el.className = "game-zone"; a.insertAdjacentElement("afterend", el); }
    el._uid = uid; el.innerHTML = "";
    try {
      await loadSpecials();
      const [snap, w] = await Promise.all([col(uid).get(), loadWish(uid)]);
      if (el._uid !== uid) return;
      const d = snap.exists ? snap.data() : { owned: {} }; pubLv = d.lv || {};
      const ids = Object.keys(d.owned || {}).filter((k) => d.owned[k] > 0 && cardObj(k));
      const wl = w.filter((id) => cardObj(id) && !(d.owned && d.owned[id] > 0));
      const give = Object.keys(d.owned || {}).filter((id) => d.owned[id] > 1 && cardObj(id)).sort((a, b) => ORDER.indexOf(rarityOf(cardObj(a))) - ORDER.indexOf(rarityOf(cardObj(b))));
      ids.sort((a, b) => (G.isSpecial(b) ? 1 : 0) - (G.isSpecial(a) ? 1 : 0) || ORDER.indexOf(rarityOf(cardObj(a))) - ORDER.indexOf(rarityOf(cardObj(b))));
      const mine = C.user && C.user.uid !== uid ? await myCollection() : null;
      const offer = (id) => mine && (mine.owned[id] || 0) > 1;
      const sc = await loadShowcase(uid), vit = (sc.ids || []).filter((id) => (d.owned || {})[id] > 0 && cardObj(id)).slice(0, 6);
      const carDocs = await Promise.all((sc.cars || []).slice(0, 3).map((cid) => C.db.collection("community_cars").doc(cid).get().then((x) => (x.exists && x.data().uid === uid ? Object.assign({ id: x.id }, x.data()) : null)).catch(() => null)));
      const pubCars = carDocs.filter(Boolean);
      if (!ids.length && !wl.length && !vit.length && !give.length) return;
      const vitHtml = vit.length || pubCars.length ? `<div class="panel-section-title">Vitrine</div><div class="cg-pshow" data-bg="${sc.bg || ""}">${vit.map((id) => `<div class="cg-pshow-i"><a href="${G.isSpecial(id) ? "#/jouer/collection" : "#/voiture/" + encodeURIComponent(id)}" class="tcg-mini-link">${cardHtml(cardObj(id), { owned: true, count: 0, lv: pubLv[id] || 1 })}</a>${mine && !(mine.owned[id] > 0) ? `<button type="button" class="cta-btn btn-ghost compact-btn" data-wish-add="${C.esc(id)}">★ Je cherche cette carte</button>` : ""}</div>`).join("")}${pubCars.map((c) => `<div class="cg-pshow-i">${cardHtml(myCarObj(c), { owned: true, count: 0 })}<small class="tcg-hint">Sa voiture</small></div>`).join("")}</div>` : "";
      el.innerHTML = `${vitHtml}${ids.length ? `<div class="panel-section-title">Collection de cartes <span class="lap-meta">${G.seenCount(d.owned)} / ${C.cars.length + G.circuitRows().length + G.LIVERIES.length}${d.specials ? " · ✦ " + d.specials : ""}</span></div>
        <div class="tcg-strip" id="pub-cards-strip">${profPage(ids, 0)}</div>` : ""}
        ${give.length ? `<div class="panel-section-title">🔁 Je donne <span class="lap-meta">${give.length} doublon${give.length > 1 ? "s" : ""}</span></div><div class="wish-list give-list">${give.slice(0, 12).map((id) => { const c = cardObj(id); return `<span class="wish-chip give">${C.esc(String(c.model).replace(/\s*\(.*$/, "").slice(0, 26))} ×${(d.owned || {})[id]}</span>`; }).join("")}</div>` : ""}
        ${wl.length ? `<div class="panel-section-title">★ Je cherche <span class="lap-meta">${wl.length}</span></div>
        <div class="wish-list">${wl.slice(0, 12).map((id) => { const c = cardObj(id); return `<span class="wish-chip ${offer(id) ? "match" : ""}" title="${C.esc(c.brand + " " + c.model)}">${C.esc(String(c.model).replace(/\s*\(.*$/, "").slice(0, 26))}${offer(id) ? " · tu l'as en double" : ""}</span>`; }).join("")}</div>
        ${mine && wl.some(offer) ? `<a class="cta-btn fill-btn compact-btn" href="#/jouer/echanges" data-trade-with="${C.esc(uid)}">🔄 Proposer un échange</a>` : ""}` : ""}`;
      el.onclick = (ev) => { const pp = ev.target.closest("[data-ppage]"); if (!pp) return; const st = el.querySelector("#pub-cards-strip"); if (st) st.innerHTML = profPage(ids, Math.max(0, Number(pp.dataset.ppage) || 0)); };
    } catch (e) { /* collection privée ou règles non publiées */ }
  }
  async function myCollection() { try { await load(); return doc; } catch (_) { return null; } }

  document.addEventListener("click", (e) => { const b = e.target.closest("[data-sheet-card]"); if (b && C && C.user) showDetail(b.dataset.sheetCard, [], { peek: true }); else if (b) C && C.toast && C.toast("Connecte-toi pour voir la carte.", "err"); });
  window.MACards = { unveil, redraw: () => { if (isCardsRoute()) renderHero(); }, showReward, albumDot, editShowcase: () => editShowcase(), loadRarOv, sheetBadge, setRarOv: (m) => { rarOv = m || {}; }, rarOv: () => rarOv, autoRarity: (car) => { indexCars(); return rarityMap.get(car.id) || "common"; }, lvOf, pool: () => C.cars, rarityOf, numberOf, cardHtml, cardObj, RAR, RC, IC_COL, IP_COL, IC_GR, load: (f) => load(f), mine: () => doc, myWish: () => wish || [], toggleWish, loadSpecials, specials: () => specials, loadWish, applyDoc, isOwned, countOf };

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    ctx.Router.register("play", { enter: async (p) => {
      if (!CARD_TABS[p.tab]) { if (selMode) atOff(); return; }
      cview = CARD_TABS[p.tab]; ctab = cview === "shop" ? "shop" : "mine";
      if (cview !== "raretes" && rarSel) { rarSel = ""; rarFilter = "all"; }
      if (cview !== "all" && cview !== "raretes" && selMode) atOff();
      const hint = p.tab === "collection" ? window.MAHint : ""; if (hint) window.MAHint = "";
      render();
      await load().catch(() => {});
      await Promise.all([loadClaims(), loadMyShowcase()]).catch(() => {});
      render();
      let want = "";
      try { const u = new URL(location.href); want = u.searchParams.get("carte") || ""; if (want) { u.searchParams.delete("carte"); history.replaceState(null, "", u.pathname + (u.search || "") + u.hash); } } catch (_) { /* facultatif */ }
      if (hint === "fuse") atPreselectFuse();
      if (want) {
        if (/^sp-/.test(want)) await loadSpecials().catch(() => {});
        if (cardObj(want)) showDetail(want, [], { peek: true }); else C.toast("Cette carte n'existe plus.", "err");
      }
    } });
    ctx.Router.register("pilot", { enter: (p) => { renderProfile(p.uid); } });
    window.addEventListener("hashchange", () => { setTimeout(() => { if (selMode && !isCardsRoute()) atOff(); }, 80); });
    document.addEventListener("ma:auth", () => { doc = null; loadedFor = null; wish = null; claims = null; showcase = null; if (isCardsRoute()) { render(); load(true).then(render).catch(() => {}); } });
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-dust-log]")) { showDustLog(); return; }
      if (e.target.closest("#cards-root [data-card-guide]")) { guideOpen(); return; }
      if (e.target.closest("#cards-root [data-recycle]")) { recycleOpen(); return; }
      if (e.target.closest("#cards-root [data-wheel]")) { wheelOpen(); return; }
      const pk = e.target.closest("[data-pack]");
      if (pk) { openPack(pk.dataset.pack, pk.dataset.shop, pk.dataset.offer === "1"); return; }
      const ct = e.target.closest("#cards-root [data-ctab]");
      if (ct) { ctab = ct.dataset.ctab; store.set("ma_cards_tab", ctab); render(); return; }
      const rp = e.target.closest("#cards-root [data-rar-pick]");
      if (rp) { rarSel = rp.dataset.rarPick; rarFilter = rarSel; syncToolbar(); render(); return; }
      if (e.target.closest("#cards-root [data-rar-back]")) { rarSel = ""; rarFilter = "all"; syncToolbar(); render(); return; }
      const ak = e.target.closest("#cards-root [data-akind]");
      if (ak) { albumKind = ak.dataset.akind; store.set("ma_cards_albums", albumKind); renderHero(); return; }
      const al = e.target.closest("#cards-root [data-album]");
      if (al) { showAlbum(al.dataset.album); return; }
      if (e.target.closest("#cards-root [data-show-edit]")) { editShowcase(); return; }
      const mp = e.target.closest("#cards-root [data-mycar-pub]");
      if (mp) { toggleMyCar(mp.dataset.mycarPub); return; }
      const oc = e.target.closest("#cards-root [data-offer-card]");
      if (oc) { buyOffer(oc.dataset.offerCard); return; }
      if (e.target.closest("#cards-root [data-set-claim]")) { claimAlbums(false); return; }
      const wa = e.target.closest("[data-wish-add]");
      if (wa) { addWish(wa.dataset.wishAdd, wa); return; }
      const gp = e.target.closest("[data-gpage]");
      if (gp) { gridPage = Math.max(0, Number(gp.dataset.gpage) || 0); renderGrid(); const g = document.getElementById("tcg-grid"); if (g) g.scrollIntoView({ block: "start", behavior: "smooth" }); return; }
      if (e.target.closest("#cards-root [data-battle]")) { if (window.MABattle) window.MABattle.open(); return; }
      const atg = e.target.closest("#cards-root [data-atelier-toggle]");
      if (atg) { if (selMode) atOff(); else { selMode = true; sel = []; atRender(); } return; }
      const atb = e.target.closest("#atelier-bar [data-at]");
      if (atb) { atRun(atb.dataset.at); return; }
      const cd = e.target.closest("#cards-root [data-card]");
      if (cd && selMode && ctab === "mine") { atToggle(cd.dataset.card); return; }
      if (cd) { const row = cd.closest(".ca-b"); showDetail(cd.dataset.card, row ? Array.from(row.children).map((x) => x.dataset.card) : curList.map((c) => c.id)); }
    });
    document.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("#cards-root [data-card]")) { e.preventDefault(); if (selMode && ctab === "mine") { atToggle(e.target.dataset.card); return; } showDetail(e.target.dataset.card, curList.map((c) => c.id)); }
    });
    document.addEventListener("pointermove", tiltMove, { passive: true });
    document.addEventListener("toggle", (e) => { const d = e.target; if (d && d.matches && d.matches(".tcg-album") && d.open) fillAlbum(d); }, true);
    shownDay = day(); setInterval(dayWatch, 20000); document.addEventListener("visibilitychange", () => { if (!document.hidden) dayWatch(); });
    document.addEventListener("ma:game", () => { if (doc && (isCardsRoute())) load(true).then(render).catch(() => {}); });
  });
})();
