/**
 * MOTORAUTO — mode duel : recherche de deux voitures (catalogue, communauté, tes voitures), épreuve au choix
 * (0-100, 0-200, 400 m, 1000 m), sol sec ou mouillé, pilote. Le calcul vient de js/game/duel-engine.js (rapports de boîte,
 * adhérence, aérodynamique, poids). Tout est une ESTIMATION calée sur le 0-100 et la vitesse maxi publiés.
 */
(function () {
  "use strict";
  let C = null, raf = 0, st = { mode: "100", surface: "dry", driver: "normal", a: null, b: null }, SA = null, SB = null, comm = [];
  const E = () => window.MADuelEngine;
  const nf = (n, d) => Number(n).toLocaleString("fr-FR", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  const bestEngine = (c) => c.phases.flatMap((p) => p.engines).reduce((m, e) => (!m || e.power > m.power ? e : m), null) || { power: c.stats.power, torque: 0, name: "", zeroToHundred: c.stats.zero };
  const MODES = { "100": ["0 → 100 km/h", "t100"], "200": ["0 → 200 km/h", "t200"], "400": ["400 m D.A.", "t400"], "1000": ["1000 m D.A.", "t1000"] };
  const shortModel = (c) => String(c.model || "").replace(/\s*\(.*$/, "");
  const label = (c) => (c.brand ? c.brand + " " : "") + shortModel(c);

  // ------------------------------------------------------------------ fiches -> caractéristiques
  function specOf(car) {
    if (car._spec) return car._spec;
    const e = bestEngine(car), x_ = window.MAExtra ? window.MAExtra.carExtra(car) : { kg: 1300, est: true, drive: "R" };
    const sp = { hp: Math.max(30, car.stats.power || e.power || 80), kg: x_.kg, drive: x_.drive, est: x_.est, vmax: e.speed || (car.stats && car.stats.speed) || 0,
      zero: car.stats.zero > 0 ? car.stats.zero : (e.zeroToHundred > 0 ? e.zeroToHundred : 0), year: E().firstYear(car.years), category: car.category, name: (car.model || "") + " " + (e.name || "") };
    return sp;
  }
  /** voiture de la communauté -> pseudo-fiche du catalogue */
  function commToCar(d) {
    const num = (v) => { const m = String(v == null ? "" : v).replace(",", ".").match(/[\d.]+/); return m ? Number(m[0]) : 0; };
    const hp = num(d.power), zero = num(d.zero), vm = num(d.speed), year = Number(String(d.year || "").match(/\d{4}/)) || 2005;
    const spec = { hp: hp || 100, kg: hp > 0 ? Math.round(900 + hp * 1.1) : 1200, drive: "R", est: true, vmax: vm, zero, year, category: "Coupé", name: (d.name || "") + " " + (d.engine || "") };
    // voiture liée à une fiche du catalogue : on reprend ses caractéristiques réelles pour le duel (sauf ce que le pilote a renseigné)
    const base = d.catalogId ? C.carsById.get(d.catalogId) : null;
    if (base) { try { const bs = specOf(base); spec.hp = hp || bs.hp; spec.kg = bs.kg || spec.kg; spec.drive = bs.drive || spec.drive; spec.vmax = vm || bs.vmax || 0; spec.est = hp ? true : bs.est; spec.category = bs.category || spec.category; } catch (_) { /* fiche sans specs : estimation */ } }
    const name = String(d.name || "Voiture");
    return { id: "com-" + d.id, brand: d.pilot ? "@" + d.pilot : "Communauté", model: name, category: "Communauté", years: String(d.year || ""), image: (d.photos && d.photos[0]) || "", stats: { power: spec.hp, zero, speed: spec.vmax || 0 }, phases: [], community: true, _spec: spec };
  }
  const findCar = (id) => (C.carsById.get(id)) || comm.find((c) => c.id === id) || null;
  async function ensureComm() {
    try { const list = await (window.MAApp.loadCommunityOnce ? window.MAApp.loadCommunityOnce() : []); const mine = window.MAApp.getMyCars ? window.MAApp.getMyCars() : []; const seen = new Set(); comm = [...mine, ...list].filter((d) => d && !seen.has(d.id) && seen.add(d.id)).map(commToCar); } catch (_) { comm = []; }
  }

  /** profil de performance (compatible comparateur) */
  function profile(car) {
    const sp = specOf(car), S = E().simulate(sp, { surface: "dry" });
    return { car, t0: S.t100 || 0, T: S.t400 || 0, kg: sp.kg + 0, est: sp.est, hp: sp.hp, S };
  }

  // ------------------------------------------------------------------ choix d'une voiture : fenêtre au centre
  let where = "all";
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  function pickCar(slot) {
    const o = window.MAShop.pop(T("Choisir une voiture"), `<h2>${T(slot === "a" ? "Voiture 1" : "Voiture 2")}</h2><label class="du-q"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20.500 20.500 16 16"/></svg><input type="search" id="duel-q" placeholder="${T("Marque, modèle, pilote…")}" autocomplete="off" aria-label="${T("Rechercher une voiture")}"></label>
      <div class="du-ch" role="group" aria-label="${T("Origine")}">${[["all", "Toutes"], ["cat", "Catalogue"], ["com", "Communauté"]].map(([k, l]) => `<button type="button" class="fx-chip" data-du-from="${k}">${T(l)}</button>`).join("")}</div><div class="du-list" id="duel-list"></div>`, "wide du-pop");
    const input = o.querySelector("#duel-q"), list = o.querySelector("#duel-list");
    const paint = () => {
      const q = norm(input.value).split(/\s+/).filter(Boolean), src = where === "cat" ? C.cars : where === "com" ? comm : [...comm, ...C.cars];
      const res = src.filter((c) => q.every((w) => norm(c.brand + " " + c.model + " " + c.years + " " + c.category).includes(w))).slice(0, 60);
      o.querySelectorAll("[data-du-from]").forEach((b) => { const on = b.dataset.duFrom === where; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      list.innerHTML = res.length ? res.map((c) => `<button type="button" class="du-opt${c.id === st[slot] ? " on" : ""}" data-pick="${C.esc(c.id)}">${photo(c)}<span><b data-no-i18n>${C.esc(label(c))}</b><small>${C.esc(c.years || "")} · ${c.stats.power || "?"} ch</small></span></button>`).join("") : `<p class="bq-ab">${T("Aucune voiture trouvée.")}</p>`;
      list.scrollTop = 0;
    };
    input.addEventListener("input", paint); paint();
    o.addEventListener("click", (e) => {
      const f = e.target.closest("[data-du-from]"); if (f) { where = f.dataset.duFrom; paint(); return; }
      const p = e.target.closest("[data-pick]"); if (!p) return;
      st[slot] = p.dataset.pick; o.close(); go();
    });
    if (window.matchMedia && window.matchMedia("(hover: hover)").matches) input.focus();   // au téléphone, le clavier ne cache pas la liste
  }
  function go() { C.Router.go({ name: "duel", params: { a: st.a, b: st.b } }); }

  // ------------------------------------------------------------------ page : les deux voitures, les réglages, la piste, le verdict, la comparaison
  const $ = (id) => document.getElementById(id), T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const photo = (c) => `<img src="${C.esc(C.safeUrl(c.image) || "")}" alt="" loading="lazy" data-fallback="car" draggable="false">`;
  const GROUPS = [["mode", "Épreuve", [["100", "0-100", "km/h"], ["200", "0-200", "km/h"], ["400", "400 m", "départ arrêté"], ["1000", "1000 m", "départ arrêté"]]], ["surface", "Sol", [["dry", "Sec"], ["wet", "Mouillé"], ["dirt", "Terre"], ["snow", "Neige"]]], ["driver", "Pilote", [["amateur", "Amateur"], ["normal", "Normal"], ["pro", "Pro"]]]];
  const DRIVE = { F: "Traction", R: "Propulsion", A: "4×4", M: "Moteur central" };
  const tm = (S) => S[MODES[st.mode][1]];
  const side = (i) => { const c = window.MAEmoji && window.MAEmoji.car; return c ? `<svg class="du-car" id="dc${i}" viewBox="50 122 575 218" aria-hidden="true"><g transform="translate(675 0) scale(-1 1)"><path class="bo" d="${c.body}"/><path class="gl" d="${c.win}"/>${c.wheels.map((w) => `<circle class="ty" cx="${w[0]}" cy="${w[1]}" r="${c.wr}"/><circle class="ri" cx="${w[0]}" cy="${w[1]}" r="${c.hr}"/>`).join("")}</g></svg>` : `<i class="du-car" id="dc${i}"></i>`; };
  const slot = (car, k) => { const sp = specOf(car); return `<button type="button" class="du-slot ${k}" data-slot="${k}" aria-label="${T("Changer")} : ${C.esc(label(car))}"><span class="du-ph">${photo(car)}</span><span class="du-n"><small data-no-i18n>${C.esc(car.brand || "")}</small><b data-no-i18n>${C.esc(shortModel(car))}</b><em>${nf(sp.hp)} ch · ${nf(sp.kg)} kg</em><u>${T("Changer")}</u></span></button>`; };
  const lane = (car, i) => `<div class="du-lane ${i ? "b" : "a"}"><div class="du-lh"><b data-no-i18n>${C.esc(label(car))}</b><span id="dg${i}" class="du-gear">N</span><strong><span id="dv${i}">0</span><small>km/h</small></strong></div><div class="du-road">${side(i)}<i class="du-line" aria-hidden="true"></i></div><span class="du-rpm" aria-hidden="true"><u id="dr${i}"></u></span></div>`;
  const cars = () => [findCar(st.a), findCar(st.b)];
  function render() {
    const root = $("duel-root"); if (!root) return; stop();
    const ca = findCar(st.a) || C.cars[0], cb = findCar(st.b) || C.cars[1]; st.a = ca.id; st.b = cb.id;
    root.innerHTML = `<div class="bq pj du"><section class="du-vs">${slot(ca, "a")}<span class="du-x" aria-hidden="true">VS</span>${slot(cb, "b")}
        <div class="du-tools"><button type="button" class="fx-chip" id="duel-swap">${T("Inverser")}</button><button type="button" class="fx-chip" id="duel-rand">${T("Au hasard")}</button></div></section>
      <section class="bq-s du-set">${GROUPS.map(([k, t, l]) => `<div class="du-g"><h2>${T(t)}</h2><div class="du-${k === "mode" ? "m" : "ch"}" role="group" aria-label="${T(t)}">${l.map((o) => `<button type="button" class="${k === "mode" ? "" : "fx-chip"}" data-opt="${k}" data-val="${o[0]}"><b>${T(o[1])}</b>${o[2] ? `<small>${T(o[2])}</small>` : ""}</button>`).join("")}</div></div>`).join("")}</section>
      <section class="du-race" id="du-race"><header><span class="du-lights" id="du-lights" aria-hidden="true"><i></i><i></i><i></i></span><b id="duel-clock">0,00 s</b></header>${lane(ca, 0)}${lane(cb, 1)}<button type="button" class="cta-btn fill-btn" id="duel-go"></button></section>
      <div id="duel-result" aria-live="polite" hidden></div><div id="duel-detail" class="bq"></div></div>`;
    paint();
  }
  /** réglages, calcul, piste remise au départ et tableau : sans toucher aux photos */
  function paint() {
    stop(); const [ca, cb] = cars(), opt = { surface: st.surface, driver: st.driver };
    SA = E().simulate(specOf(ca), opt); SB = E().simulate(specOf(cb), opt); last = null;
    document.querySelectorAll("#duel-root [data-opt]").forEach((b) => { const on = st[b.dataset.opt] === b.dataset.val; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    $("du-race").dataset.surface = st.surface; $("duel-result").hidden = true; $("duel-go").textContent = T("Lancer la course"); place(0); detail();
  }

  // ------------------------------------------------------------------ comparaison
  const fmt = (v, d, u) => (v == null || !isFinite(v) ? "—" : nf(v, d) + (u ? " " + u : ""));
  /** une mesure : deux barres qui partent du centre ; la meilleure valeur est en gras */
  function row(l, x, y, d, u, low) {
    const ok = (v) => v != null && isFinite(v) && v > 0, best = !ok(x) || !ok(y) ? (ok(x) ? 0 : ok(y) ? 1 : -1) : fmt(x, d) === fmt(y, d) ? -1 : (x < y) === !!low ? 0 : 1, top = Math.max(ok(x) ? x : 0, ok(y) ? y : 0) || 1, w = (v) => (ok(v) ? Math.max(4, (v / top) * 100) : 0);
    return `<div class="du-r"><span class="${best === 0 ? "win" : ""}">${fmt(x, d, u)}</span><b>${T(l)}</b><span class="${best === 1 ? "win" : ""}">${fmt(y, d, u)}</span><i class="a" aria-hidden="true"><u style="width:${w(x)}%"></u></i><i class="b" aria-hidden="true"><u style="width:${w(y)}%"></u></i></div>`;
  }
  const text = (l, x, y) => `<div class="du-r t"><span>${x}</span><b>${T(l)}</b><span>${y}</span></div>`;
  function detail() {
    const [ca, cb] = cars(), pa = specOf(ca), pb = specOf(cb), R = (l, k, d, u, low) => row(l, SA[k], SB[k], d, u, low), est = pa.est || pb.est ? " (≈)" : "";
    $("duel-detail").innerHTML = `<section class="bq-s"><header class="bq-h"><h2>${T("Comparaison")}</h2></header><div class="du-cmp"><div class="du-top"><b class="a" data-no-i18n>${C.esc(shortModel(ca))}</b><b class="b" data-no-i18n>${C.esc(shortModel(cb))}</b></div>
        ${row("Puissance", pa.hp, pb.hp, 0, "ch", false)}${row(T("Poids") + est, pa.kg, pb.kg, 0, "kg", true)}${row("Poids / puissance", pa.kg / pa.hp, pb.kg / pb.hp, 1, "kg/ch", true)}${R("0 → 100 km/h", "t100", 2, "s", true)}${R("0 → 200 km/h", "t200", 1, "s", true)}${R("400 m D.A.", "t400", 2, "s", true)}${R("Vitesse aux 400 m", "v400", 0, "km/h", false)}${R("1000 m D.A.", "t1000", 1, "s", true)}${R("Vitesse maxi", "vmax", 0, "km/h", false)}
        ${text("Transmission", T(DRIVE[pa.drive] || "—"), T(DRIVE[pb.drive] || "—"))}${text("Boîte (estimée)", `${SA.gears} ${T("rapports")} · ${SA.shiftKind}`, `${SB.gears} ${T("rapports")} · ${SB.shiftKind}`)}</div></section>
      <section class="bq-s"><header class="bq-h"><h2>${T("Pourquoi ce résultat ?")}</h2></header><ul class="du-why">${why(ca, cb).map((t) => `<li>${t}</li>`).join("")}</ul>
        <p class="pj-lead">${T("Simulation à partir du 0-100 et de la vitesse maxi publiés. Les poids et le nombre de rapports sont des estimations : ce n'est pas un chrono officiel.")}</p></section>`;
  }
  function why(ca, cb) {
    const out = [], nm = [label(ca), label(cb)], S = [SA, SB], sp = [specOf(ca), specOf(cb)];
    const t = tm(SA), u = tm(SB);
    if (t == null && u == null) out.push(`Aucune des deux voitures n'atteint cette épreuve (vitesse maxi trop faible).`);
    else if (t == null || u == null) out.push(`<b>${C.esc(nm[t == null ? 1 : 0])}</b> est la seule à aller au bout de l'épreuve : l'autre n'atteint pas ${MODES[st.mode][0].replace("0 → ", "")}.`);
    // qui mène au départ, qui passe devant ensuite
    const eng = E(), tEnd = Math.max(t || 0, u || 0, 1);
    let lead = null, change = null;
    for (let x = 0.2; x <= tEnd; x += 0.1) { const a = eng.at(SA, x), b = eng.at(SB, x), l = a.x > b.x + 0.2 ? 0 : b.x > a.x + 0.2 ? 1 : lead; if (lead === null) lead = l; else if (l !== null && l !== lead && !change) change = { t: x, to: l, v: (l === 0 ? a : b).v }; }
    if (change) out.push(`<b>${C.esc(nm[1 - change.to])}</b> part devant, mais <b>${C.esc(nm[change.to])}</b> repasse devant à ${nf(change.t, 1)} s (≈ ${nf(change.v, 0)} km/h) : sa puissance prend le dessus quand la vitesse monte.`);
    else if (lead !== null && lead >= 0) out.push(`<b>${C.esc(nm[lead])}</b> mène du début à la fin.`);
    [0, 1].forEach((i) => {
      const P = S[i].P, d = sp[i].drive;
      if (P.muBoost > 1.05 || (d === "F" && sp[i].hp / sp[i].kg > 0.18)) out.push(`<b>${C.esc(nm[i])}</b> ${d === "F" ? "(traction)" : d === "R" ? "(propulsion)" : ""} est limitée par l'adhérence au départ : une partie de la puissance se perd en patinage.`);
      if (st.surface === "wet" && d === "R" && sp[i].hp / sp[i].kg > 0.12) out.push(`Sol mouillé : la propulsion <b>${C.esc(nm[i])}</b> patine beaucoup et perd plusieurs secondes.`);
      else if (st.surface === "wet" && d === "A") out.push(`Sol mouillé : le 4×4 <b>${C.esc(nm[i])}</b> garde le meilleur appui.`);
      if (st.surface === "dirt" || st.surface === "snow") {
        const lib = st.surface === "dirt" ? "Sur terre" : "Sur la neige";
        if (P.fit) out.push(`${lib} : <b>${C.esc(nm[i])}</b> est faite pour ça (rallye, 4×4 ou tout-terrain) : elle garde de l'adhérence et sa suspension encaisse.`);
        else if (P.poorFit) out.push(`${lib} : <b>${C.esc(nm[i])}</b> est trop basse et chaussée pour la route ou la piste : elle perd énormément d'adhérence.`);
        else if (d === "R" && sp[i].hp / sp[i].kg > 0.1) out.push(`${lib} : la propulsion <b>${C.esc(nm[i])}</b> patine, la puissance ne passe pas au sol.`);
        else if (d === "A") out.push(`${lib} : la transmission intégrale de <b>${C.esc(nm[i])}</b> répartit la puissance sur les quatre roues.`);
      }
    });
    if (st.surface === "dirt" || st.surface === "snow") out.push(`Sur ${st.surface === "dirt" ? "terre" : "neige"}, la vitesse est limitée (≈ ${nf(Math.min(SA.vmax, SB.vmax), 0)} km/h pour la plus lente) et la résistance au roulement fait perdre de l'énergie.`);
    if (SA.gears !== SB.gears || SA.shiftKind !== SB.shiftKind) { const f = SA.P.shift < SB.P.shift ? 0 : 1; if (Math.abs(SA.P.shift - SB.P.shift) > 0.08) out.push(`Boîte : <b>${C.esc(nm[f])}</b> passe ses rapports plus vite (${S[f].shiftKind}, ≈ ${nf(S[f].P.shift * 1000, 0)} ms) : moins de temps sans accélérer.`); }
    const pw = [sp[0].kg / sp[0].hp, sp[1].kg / sp[1].hp];
    if (Math.abs(pw[0] - pw[1]) / Math.max(pw[0], pw[1]) > 0.1) { const f = pw[0] < pw[1] ? 0 : 1; out.push(`Rapport poids / puissance : avantage <b>${C.esc(nm[f])}</b> (${nf(pw[f], 1)} contre ${nf(pw[1 - f], 1)} kg/ch).`); }
    return out;
  }

  // ------------------------------------------------------------------ course
  let timer = 0, last = null;
  const reduced = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) || document.documentElement.dataset.anim === "reduced";
  function stop() { cancelAnimationFrame(raf); clearTimeout(timer); const r = $("du-race"), b = $("duel-go"); if (r) r.classList.remove("run"); if (b) b.disabled = false; lights(0); }
  /** 0 : éteints ; 1 à 3 : rouges ; 4 : vert */
  function lights(n) { const l = $("du-lights"); if (l) { l.dataset.n = n; Array.from(l.children).forEach((x, i) => { x.className = n === 4 ? "go" : i < n ? "on" : ""; }); } }
  function place(t) {
    const end = (S) => { const T_ = tm(S); return T_ == null ? 0 : E().at(S, T_).x; };
    const D = st.mode === "400" || st.mode === "1000" ? Number(st.mode) : Math.max(end(SA), end(SB)) || 1;
    [SA, SB].forEach((S, i) => {
      const T_ = tm(S), f = E().at(S, T_ == null ? t : Math.min(t, T_)), x = E().at(S, t).x;   // la voiture roule jusqu'à la ligne commune
      const car = $("dc" + i); if (!car) return; car.style.setProperty("--pos", Math.min(1, Math.max(f.x, x) / D));
      $("dv" + i).textContent = Math.round(f.v); $("dg" + i).textContent = t <= 0 ? "N" : f.g; $("dr" + i).style.transform = `scaleX(${t <= 0 ? 0 : f.r.toFixed(3)})`;
    });
    const ck = $("duel-clock"); if (ck) ck.textContent = nf(t, 2) + " s";
  }
  function run() {
    stop(); $("duel-result").hidden = true; $("duel-go").disabled = true; place(0);
    const tA = tm(SA), tB = tm(SB), end = Math.max(tA || 0, tB || 0) || Math.max(...[SA, SB].map((S) => S.samples.t[S.samples.t.length - 1] || 8)), speed = reduced() ? 12 : Math.max(1.4, end / 8);
    let n = 0, t0 = null;
    const r = $("du-race").getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight) $("du-race").scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" });
    const step = (ts) => { if (!$("du-race")) return; if (t0 === null) t0 = ts; const t = Math.min(end, ((ts - t0) / 1000) * speed); place(t); if (t < end) raf = requestAnimationFrame(step); else finish(tA, tB); };
    const tick = () => { n++; lights(n); if (n < 4) { timer = setTimeout(tick, reduced() ? 50 : 650); return; } $("du-race").classList.add("run"); raf = requestAnimationFrame(step); };
    tick();
  }
  function finish(tA, tB) {
    document.dispatchEvent(new CustomEvent("ma:duel-done"));
    const [ca, cb] = cars(), aOK = tA != null, bOK = tB != null, win = !aOK && !bOK ? -1 : !bOK ? 0 : !aOK ? 1 : tA === tB ? -1 : tA < tB ? 0 : 1, w = win === 1 ? cb : ca, res = $("duel-result");
    $("du-race").classList.remove("run"); $("duel-go").disabled = false; $("duel-go").textContent = T("Rejouer"); [aOK, bOK].forEach((ok, i) => { if (ok) $("dc" + i).style.setProperty("--pos", 1); });   // les deux finissent sur la ligne
    last = { a: ca, b: cb, tA: aOK ? tA : 99, tB: bOK ? tB : 99, win, mode: st.mode };
    const tw = Math.min(aOK ? tA : 99, bOK ? tB : 99), gap = aOK && bOK ? Math.abs(E().at(SA, tw).x - E().at(SB, tw).x) : 0;
    const say = win < 0 ? (aOK ? T("Les deux passent la ligne en même temps.") : T("Aucune ne va au bout de l'épreuve.")) : !aOK || !bOK ? T("L'autre n'atteint pas l'objectif.") : `<b>${nf(Math.abs(tA - tB), 2)} s</b> ${T("d'avance")} (≈ ${nf(gap, 0)} m)`;
    res.innerHTML = `<section class="du-win ${win === 1 ? "b" : "a"}">${win < 0 ? "" : `<span class="du-ph">${photo(w)}</span>`}<div><small>${T(win < 0 ? "Résultat" : "Gagnante")}</small><h2 ${win < 0 ? "" : "data-no-i18n"}>${win < 0 ? T(aOK ? "Égalité parfaite" : "Pas de gagnante") : C.esc(label(w))}</h2><p>${say}</p>
      <dl><div class="${win === 0 ? "win" : ""}"><dt data-no-i18n>${C.esc(shortModel(ca))}</dt><dd>${fmt(tA, 2, "s")}</dd></div><div class="${win === 1 ? "win" : ""}"><dt data-no-i18n>${C.esc(shortModel(cb))}</dt><dd>${fmt(tB, 2, "s")}</dd></div></dl>
      <button type="button" class="cta-btn btn-ghost" id="duel-share">${T("Partager le résultat")}</button></div></section>`;
    res.hidden = false; $("duel-clock").textContent = nf(Math.max(tA || 0, tB || 0), 2) + " s";
  }

  // ------------------------------------------------------------------ comparateur : courbes estimées
  function curve(car) {
    const e = bestEngine(car), n = [];
    const turbo = /turbo|tdi|tfsi|tsi|\bt\b|gti? ?t|bi-?turbo|compress|kompressor|vtec turbo|ecoboost|sti|evo/i.test((e.name || "") + " " + (car.model || ""));
    const pk = turbo ? 0.78 : 0.88, tpk = turbo ? 0.38 : 0.66;
    const tq = e.torque > 0 ? e.torque : (e.power * 7120) / (pk * 6500);
    for (let i = 0; i <= 40; i++) {
      const r = 0.12 + (i / 40) * 0.88;
      let s = turbo ? (r < tpk ? 0.55 + 0.45 * Math.pow((r - 0.12) / (tpk - 0.12), 0.6) : 1 - 0.55 * Math.pow((r - tpk) / (1 - tpk), 1.7))
        : (r < tpk ? 0.62 + 0.38 * Math.pow((r - 0.12) / (tpk - 0.12), 1.2) : 1 - 0.32 * Math.pow((r - tpk) / (1 - tpk), 1.5));
      n.push({ r, t: tq * Math.max(0.2, s) });
    }
    const maxP = Math.max(...n.map((q) => q.t * q.r));
    n.forEach((q) => { q.p = e.power > 0 ? (q.t * q.r / maxP) * e.power : 0; });
    return n;
  }
  function curvesSvg(cars, key, unit) {
    const cs = cars.map(curve), max = Math.max(...cs.flatMap((c) => c.map((q) => q[key]))) * 1.08 || 1;
    const W = 520, H = 250, L = 44, B_ = 30, T = 12, R = 12, COL = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#14b8a6"];
    const X = (r) => L + ((r - 0.12) / 0.88) * (W - L - R), Y = (v) => H - B_ - (v / max) * (H - B_ - T);
    const step = max > 600 ? 200 : max > 300 ? 100 : max > 120 ? 50 : 20;
    const grid = []; for (let v = 0; v <= max; v += step) grid.push(`<line class="cc-grid" x1="${L}" y1="${Y(v)}" x2="${W - R}" y2="${Y(v)}"/><text class="cc-tick" x="${L - 6}" y="${Y(v)}" text-anchor="end" dominant-baseline="middle">${v}</text>`);
    const lines = cs.map((c, i) => `<polyline fill="none" stroke="${COL[i % COL.length]}" stroke-width="2.4" stroke-linejoin="round" points="${c.map((q) => X(q.r).toFixed(1) + "," + Y(q[key]).toFixed(1)).join(" ")}"/>`).join("");
    return `<svg class="cc-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Courbe de ${unit === "Nm" ? "couple" : "puissance"} estimée">${grid.join("")}${lines}<text class="cc-axis" x="${(L + W - R) / 2}" y="${H - 4}" text-anchor="middle">Régime (du ralenti à la zone rouge)</text><text class="cc-axis" transform="translate(11 ${(T + H - B_) / 2}) rotate(-90)" text-anchor="middle">${unit}</text></svg>`;
  }
  function compareExtras(cars) {
    const box = document.getElementById("cmp-extra"); if (!box) return;
    const ps = cars.map(profile);
    const legend = cars.map((c, i) => `<span class="cc-key"><i style="background:${["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#14b8a6"][i % 6]}"></i>${C.esc(c.brand + " " + c.model)}</span>`).join("");
    box.innerHTML = `<section class="cmp-charts"><div class="cc-legend">${legend}</div>
      <div class="cc-row"><figure class="cc-card cc-wide"><figcaption>Couple <small>(courbe estimée à partir du couple max)</small></figcaption>${curvesSvg(cars, "t", "Nm")}</figure>
      <figure class="cc-card cc-wide"><figcaption>Puissance <small>(courbe estimée)</small></figcaption>${curvesSvg(cars, "p", "ch")}</figure></div>
      <div class="cmp-race-bar">${cars.length === 2 ? `<a class="cta-btn fill-btn compact-btn" href="#/duel/${encodeURIComponent(cars[0].id)}/${encodeURIComponent(cars[1].id)}" data-close-compare>🏁 Lancer le duel</a>` : `<span class="lap-meta">Le duel se lance avec deux voitures.</span>`}
        <span class="lap-meta">0-100 le plus rapide : <b>${C.esc(ps.slice().sort((x, y) => x.t0 - y.t0)[0].car.model)}</b> · meilleur rapport poids/puissance : <b>${C.esc(ps.slice().sort((x, y) => x.kg / x.hp - y.kg / y.hp)[0].car.model)}</b></span></div></section>`;
  }


  window.MADuel = { profile };

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    ctx.Router.register("duel", { enter: async (p) => {
      let a = p.a, b = p.b;
      if (!a || !b) { let ids = []; try { ids = JSON.parse(localStorage.getItem("motorauto_compare") || "[]"); } catch (_) { /* stockage ou API indisponible : sans effet */ } ids = ids.filter((id) => ctx.carsById.has(id)); a = ids[0] || ctx.cars[0].id; b = ids[1] || ctx.cars[1].id; }
      st.a = a; st.b = b;
      if (/^com-/.test(a + b)) await ensureComm(); else ensureComm();
      render();
    } });
    document.addEventListener("ma:compare-opened", (e) => compareExtras(e.detail.cars));
    document.addEventListener("click", (e) => {
      const t = e.target; if (!t.closest) return;
      if (t.closest("[data-close-compare]")) { const b = $("close-compare-modal"); if (b) b.click(); return; }
      if (!t.closest("#duel-root")) return; let b;
      if ((b = t.closest("[data-opt]"))) { st[b.dataset.opt] = b.dataset.val; paint(); }
      else if ((b = t.closest("[data-slot]"))) pickCar(b.dataset.slot);
      else if (t.closest("#duel-swap")) { const x = st.a; st.a = st.b; st.b = x; go(); }
      else if (t.closest("#duel-rand")) { const l = C.cars, r = () => l[Math.floor(Math.random() * l.length)].id; st.a = r(); do st.b = r(); while (st.b === st.a && l.length > 1); go(); }
      else if (t.closest("#duel-go")) run();
      else if (t.closest("#duel-share") && last && window.MAShare) window.MAShare.duelImage(last);
    });
    document.addEventListener("ma:route", (e) => { if (e.detail.name !== "duel") stop(); });
  });
})();
