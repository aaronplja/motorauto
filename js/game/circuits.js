/**
 * MOTORAUTO — circuits : liste, page d'un circuit (record, courbe de progression,
 * comparaison de deux pilotes sur le même tour). Tout est calculé à partir de global_laps.
 */
(function () {
  "use strict";
  let C = null;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const COLORS = ["var(--accent)", "#38bdf8"];
  const tsMs = (t) => (t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : typeof t === "number" ? t : 0);
  const fmtDate = (ms) => (ms ? new Date(ms).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : "—");

  async function laps() { return (await C.app.getLaps()).slice(); }
  const keyOf = (l) => (window.MACircuits && l.track ? window.MACircuits.canonKey(l.track) : (l.trackKey || C.MA.trackKey(l.track || "")));
  const nameOf = (l, k) => { const c = window.MACircuits && l.track ? window.MACircuits.canon(l.track) : null; return c ? c.name : (l.track || k); };

  function groupTracks(all) {
    const m = new Map();
    all.forEach((l) => {
      const k = keyOf(l); if (!k || !(l.chronoMs > 0)) return;
      if (!m.has(k)) m.set(k, { key: k, name: nameOf(l, k), laps: [] });
      m.get(k).laps.push(l);
    });
    return Array.from(m.values()).map((t) => { t.laps.sort((a, b) => a.chronoMs - b.chronoMs); t.best = t.laps[0]; t.pilots = new Set(t.laps.map((l) => l.pilotUid)).size; return t; })
      .sort((a, b) => b.laps.length - a.laps.length || a.name.localeCompare(b.name, "fr"));
  }

  // ---------- liste
  let tracksCache = [];
  async function renderList() {
    const box = document.getElementById("circuits-list");
    if (!box) return;
    box.innerHTML = `<div class="skel-wrap" aria-busy="true"><i class="skel" style="height:64px"></i><i class="skel" style="height:64px"></i><i class="skel" style="height:64px;width:70%"></i></div>`;
    try { tracksCache = groupTracks(await laps()); } catch (e) { box.innerHTML = `<div class="empty-note error">Circuits indisponibles.</div>`; return; }
    drawList();
  }
  const st = { q: "", country: "all", sort: "n" }; let fx = null, found = 0;
  /** tracé officiel d'un circuit (ceux des cartes Circuit) ou, à défaut, l'illustration des classements */
  let traces = null;
  function trace(key) {
    if (!traces || !window.MACircuitTraces) { traces = {}; const M = window.MACircuits, G = window.MAGameCore; if (M && G) (G.CIRCUIT_CARDS || []).forEach((r) => { const c = M.canon(r[1]); if (c && (window.MACircuitTraces || {})[r[0]]) traces[c.key] = window.MACircuitTraces[r[0]]; }); }
    const d = traces[key], A = window.MAEmoji && window.MAEmoji.hubArt;
    return d ? `<svg class="ck-tr" viewBox="-4 -4 108 108" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>` : A && A.circuits ? A.circuits() : "";
  }
  const countryOf = (k) => { const c = window.MACircuits && window.MACircuits.list.find((x) => x.key === k); return c ? c.country : ""; };
  function drawList() {
    const box = document.getElementById("circuits-list"), esc = C.esc, q = C.normalize(st.q), all = tracksCache, nl = all.reduce((s, t) => s + t.laps.length, 0);
    document.getElementById("circuits-hero").innerHTML = window.MA.rankHero({ small: "Circuits avec un chrono", big: String(all.length), text: `${nl} ${T(nl > 1 ? "chronos enregistrés" : "chrono enregistré")}`, art: "circuits", actions: `<a href="#/classement/chronos">${T("Chronos")}</a>` });
    if (!fx) fx = window.MAFilters.mount(document.getElementById("circuits-fx"), { search: { id: "circuits-search", key: "q", ph: "Rechercher un circuit…", label: "Rechercher un circuit" }, quick: "country", noun: ["circuit", "circuits"], count: () => found, def: { sort: "n" }, get: () => st, set: (k, v, quiet) => { st[k] = v; if (!quiet) drawList(); }, apply: () => drawList(),
      groups: [{ key: "country", label: "Pays", opts: () => [["all", "Tous"]].concat(Array.from(new Set(tracksCache.map((t) => countryOf(t.key)).filter(Boolean))).sort((x, y) => x.localeCompare(y, "fr")).map((c) => [c, c])) }], sort: { key: "sort", opts: [["n", "Les plus disputés"], ["az", "Nom (A-Z)"]] } });
    const list = all.filter((t) => (st.country === "all" || countryOf(t.key) === st.country) && (!q || window.MA.matchText(t.name, q))); if (st.sort === "az") list.sort((x, y) => x.name.localeCompare(y.name, "fr")); found = list.length;
    box.innerHTML = list.length ? `<div class="en-g ck-g">${list.map((t) => `<a class="en-c" href="#/circuit/${encodeURIComponent(t.key)}"><span class="en-p">${trace(t.key)}<em data-no-i18n>${esc(t.best.chrono)}</em></span><span class="en-t"><b data-no-i18n>${esc(t.name)}</b><small>${esc(t.best.pilot || "Pilote")}</small><span class="en-n">${t.laps.length} ${T(t.laps.length > 1 ? "chronos" : "chrono")}</span></span></a>`).join("")}</div>`
      : `<div class="empty-note">${T(all.length ? "Aucun circuit ne correspond." : "Aucun circuit pour l'instant : enregistre un chrono depuis une fiche voiture.")}</div>`;
    fx.paint();
  }

  // ---------- graphique
  function lineChart(series, label) {
    const W = 640, H = 240, L = 62, R = 14, T = 14, B = 34;
    const pts = series.flatMap((s) => s.pts);
    if (!pts.length) return `<div class="empty-note small">Pas assez de données.</div>`;
    let t0 = Math.min(...pts.map((p) => p.t)), t1 = Math.max(...pts.map((p) => p.t));
    if (t1 === t0) { t0 -= 86400000; t1 += 86400000; }
    let m0 = Math.min(...pts.map((p) => p.ms)), m1 = Math.max(...pts.map((p) => p.ms));
    if (m1 === m0) { m0 -= 1000; m1 += 1000; }
    const pad = (m1 - m0) * 0.08; m0 -= pad; m1 += pad;
    const x = (t) => L + ((t - t0) / (t1 - t0)) * (W - L - R);
    const y = (ms) => T + ((ms - m0) / (m1 - m0)) * (H - T - B); // plus rapide = en haut
    const f = C.MA.formatLapTime;
    let g = "";
    for (let i = 0; i <= 3; i++) { const ms = m0 + ((m1 - m0) * i) / 3, yy = y(ms); g += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="var(--stroke-line)" stroke-dasharray="3 4"/><text x="${L - 8}" y="${yy + 4}" text-anchor="end" font-size="11" fill="var(--color-muted)">${f(Math.round(ms))}</text>`; }
    g += `<text x="${L}" y="${H - 8}" font-size="11" fill="var(--color-muted)">${fmtDate(t0)}</text><text x="${W - R}" y="${H - 8}" text-anchor="end" font-size="11" fill="var(--color-muted)">${fmtDate(t1)}</text>`;
    series.forEach((s, i) => {
      const color = COLORS[i % COLORS.length];
      if (s.pts.length > 1) g += `<polyline fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" points="${s.pts.map((p) => x(p.t).toFixed(1) + "," + y(p.ms).toFixed(1)).join(" ")}"/>`;
      s.pts.forEach((p) => { g += `<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.ms).toFixed(1)}" r="4" fill="${color}"><title>${C.esc(s.name)} — ${f(p.ms)} le ${fmtDate(p.t)}</title></circle>`; });
    });
    const legend = series.map((s, i) => `<span><i style="background:${COLORS[i % COLORS.length]}"></i>${C.esc(s.name)}</span>`).join("");
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${C.esc(label)}">${g}</svg><div class="legend">${legend}<span>↑ plus rapide</span></div>`;
  }
  // meilleur temps « à la date t » : la courbe ne fait que s'améliorer
  function progression(ls) {
    const sorted = ls.filter((l) => tsMs(l.createdAt)).sort((a, b) => tsMs(a.createdAt) - tsMs(b.createdAt));
    let best = Infinity; const out = [];
    sorted.forEach((l) => { if (l.chronoMs < best) { best = l.chronoMs; out.push({ t: tsMs(l.createdAt), ms: l.chronoMs }); } });
    return out;
  }

  // ---------- fiche éditoriale du circuit : circuit_info/{key} { length, turns, record, recordBy, recordYear, photo, text, updatedAt }
  async function renderInfo(key, t) {
    const box = document.getElementById("circ-info"); if (!box) return;
    let info = {};
    try { const d = await C.db.collection("circuit_info").doc(key).get(); info = d.exists ? d.data() : {}; } catch (_) { /* règles non publiées : fiche vide */ }
    if (!document.getElementById("circ-info")) return;
    const esc = C.esc, cars = new Map();
    t.laps.forEach((l) => { const k = l.carId || l.carName; if (!k) return; const e = cars.get(k) || { name: l.carName || k, id: l.carId, n: 0 }; e.n++; cars.set(k, e); });
    const carList = Array.from(cars.values()).sort((a, b) => b.n - a.n).slice(0, 14);
    const winRows = String(info.winners || "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 80).map((l) => { const m = /^(\d{4}(?:\s*[-–]\s*\d{4})?)\s*[—–:|-]\s*(.+)$/.exec(l); return m ? { year: m[1], text: m[2] } : { year: "", text: l }; });
    const ph = window.MA.circBook.get(key) ? "" : C.safeUrl(info.photo);
    const edit = C.isAdmin ? `<details class="circ-edit"><summary class="cta-btn btn-ghost compact-btn">Éditer la fiche du circuit</summary><form id="circ-info-form" class="maint-form" novalidate>
      <div class="input-stack"><label for="ci-length">Longueur (km)</label><input type="text" id="ci-length" inputmode="decimal" value="${esc(info.length || "")}"></div>
      <div class="input-stack"><label for="ci-turns">Virages</label><input type="number" id="ci-turns" min="0" max="99" value="${esc(info.turns || "")}"></div>
      <div class="input-stack"><label for="ci-record">Record absolu (temps)</label><input type="text" id="ci-record" maxlength="20" placeholder="1:32.4" value="${esc(info.record || "")}"></div>
      <div class="input-stack"><label for="ci-by">Détenteur / voiture</label><input type="text" id="ci-by" maxlength="80" value="${esc(info.recordBy || "")}"></div>
      <div class="input-stack"><label for="ci-year">Année du record</label><input type="number" id="ci-year" min="1900" max="2100" value="${esc(info.recordYear || "")}"></div>
      <div class="input-stack wide"><label for="ci-text">Présentation</label><textarea id="ci-text" rows="4" maxlength="1200">${esc(info.text || "")}</textarea></div>
      <div class="input-stack wide"><label for="ci-winners">Palmarès : un vainqueur par ligne (ex. « 2023 — Ferrari 499P · Fuoco / Molina / Nielsen »)</label><textarea id="ci-winners" rows="6" maxlength="4000" placeholder="2023 — Ferrari 499P · Fuoco / Molina / Nielsen">${esc(info.winners || "")}</textarea></div>
      <div class="wide"><div class="form-feedback error-txt" id="ci-error" role="alert"></div><button type="submit" class="cta-btn fill-btn">Enregistrer</button></div></form></details>` : "";
    if (ph) { const art = document.querySelector("#page-circuit .fv-art"); if (art) { art.className = "car-slides single"; art.innerHTML = `<img src="${esc(ph)}" alt="${esc(t.name)}" draggable="false" data-fallback="car">`; } }
    box.innerHTML = `${info.text ? `<div class="history-prose"><p>${esc(info.text)}</p></div>` : ""}
      ${winRows.length ? `<h3 class="fv-h">${T("Historique des vainqueurs")}</h3><dl class="fv-recs">${winRows.map((r) => `<div>${r.year ? `<dt>${esc(r.year)}</dt>` : ""}<dd>${esc(r.text)}</dd></div>`).join("")}</dl>` : ""}
      ${carList.length ? `<h3 class="fv-h">${T("Voitures qui y ont roulé")}</h3><div class="club-cars">${carList.map((c) => (c.id && C.carsById.has(c.id) ? `<a class="chip" href="#/voiture/${encodeURIComponent(c.id)}">${esc(c.name)} · ${c.n}</a>` : `<span class="chip">${esc(c.name)} · ${c.n}</span>`)).join("")}</div>` : ""}${edit}`;
    const f = document.getElementById("circ-info-form");
    if (f) f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = (id) => document.getElementById(id).value.trim(), n = (id) => { const x = parseFloat(v(id).replace(",", ".")); return Number.isFinite(x) && x >= 0 ? x : 0; };
      const err = document.getElementById("ci-error"); err.textContent = "";
      try {
        await C.db.collection("circuit_info").doc(key).set({ length: n("ci-length"), turns: Math.round(n("ci-turns")), record: v("ci-record").slice(0, 20), recordBy: v("ci-by").slice(0, 80), recordYear: Math.round(n("ci-year")), photo: String(info.photo || "").slice(0, 400), text: v("ci-text").slice(0, 1200), winners: v("ci-winners").slice(0, 4000), updatedAt: C.FieldValue.serverTimestamp() });
        if (window.MALog) window.MALog.log("circuit-edit", { target: key, detail: "fiche circuit modifiée" });
        C.toast("Fiche du circuit enregistrée.", "ok"); renderInfo(key, t);
      } catch (ex) { err.textContent = "Enregistrement impossible : " + ex.message; }
    });
  }

  // ---------- page circuit : la fiche (js/catalogue/circuit-book.js, js/circuits/circ-data.js) puis les chronos des pilotes
  const hueOf = (k) => { let h = 7; for (const c of String(k)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return [204, 14, 152, 34, 268, 344, 186, 226, 96, 312][h % 10]; };
  const nk = (n) => String(n).replace(".", ",");
  /** « 2026 Max Verstappen, 2025 … » : une ligne par information */
  const recs = (l) => (l.length ? `<dl class="fv-recs">${l.map((x) => `<div><dt>${C.esc(x[0])}</dt><dd>${C.esc(x[1])}</dd></div>`).join("")}</dl>` : "");
  async function renderCircuit(key) {
    const body = document.getElementById("circuit-body"), esc = C.esc, Z = window.MAFicheMag, B = window.MA.circBook;
    if (body.dataset.k !== key) body.innerHTML = `<div class="skel-wrap" aria-busy="true"><i class="skel" style="height:320px"></i><i class="skel" style="height:64px"></i></div>`; body.dataset.k = key;
    await B.load().catch(() => {}); const hit = B.get(key), k = hit ? hit.key : key, shot = hit ? B.photo(hit) : "", cat = !window.MA.pages.off("circuits"), book = hit && cat && (shot || C.isAdmin) ? hit : null;   // circuits du catalogue désactivés : seulement les chronos ; sans photo : seulement pour l'administrateur
    let t = null, down = false; try { t = groupTracks(await laps()).find((x) => x.key === k) || null; } catch (e) { down = true; }
    if (!C.Router.is("circuit") || body.dataset.k !== key) return;
    if (!t && !book) { body.innerHTML = `<div class="empty-note${down ? " error" : ""}">${T(down ? "Circuit indisponible." : "Ce circuit n'a pas encore de fiche ni de chrono.")} <a href="#/classement/circuits">${T("Tous les circuits")}</a></div>`; return; }
    if (!t) t = { key: k, name: book.name, laps: [], pilots: 0, best: null };
    const d = book ? book.d : {}, name = book ? book.name : t.name, g = d.g, r = d.r, country = book ? book.country : countryOf(k), opened = (/\d{4}/.exec(d.o || "") || [""])[0];
    document.title = name + " | MOTORAUTO";
    const pilots = new Map();
    t.laps.forEach((l) => { if (!pilots.has(l.pilotUid) || pilots.get(l.pilotUid).chronoMs > l.chronoMs) pilots.set(l.pilotUid, l); });
    const plist = Array.from(pilots.values()).sort((a, b) => a.chronoMs - b.chronoMs);
    const opts = plist.map((l) => `<option value="${esc(l.pilotUid)}">${esc(l.pilot || "Pilote")} — ${esc(l.chrono)}</option>`).join("");
    const car = (l) => { const c = l.carId && C.carsById.get(l.carId); return c && C.safeUrl(c.image || ""); };
    const nums = [d.l ? [nk(d.l), "km", "longueur"] : null, d.t ? [d.t, "", "virages"] : null, opened ? [opened, "", "création"] : null, !book && t.best ? [t.best.chrono, "", "record"] : null, !book ? [t.laps.length, "", t.laps.length > 1 ? "chronos" : "chrono"] : null].filter(Boolean).slice(0, 3);
    const races = g ? [[T("Grands Prix de Formule 1"), g[0] > 1 ? `${g[0]} ${T("courses, de")} ${g[1]} ${T("à")} ${g[2]}` : `${T("Une seule course, en")} ${g[1]}`], g[3] ? [T("Les plus titrés"), g[3]] : null, [T(g[0] > 1 ? "Derniers vainqueurs" : "Vainqueur"), g[4]]].filter(Boolean) : [];
    const lap = plist.length ? `${window.MA.rank(plist.slice(0, 30).map((l, i) => ({ img: `<img class="rk-car" src="${esc(car(l) || window.MA.FALLBACK_CAR)}" alt="" loading="lazy" data-fallback="car">`, name: esc(l.pilot || "Pilote"), sub: esc([l.carName, l.note].filter(Boolean).join(" · ")), val: esc(l.chrono), unit: "", me: !!(C.user && l.pilotUid === C.user.uid), attr: `data-circ-profile="${esc(l.pilotUid)}"`, extra: i ? `<small data-no-i18n>+${esc(C.MA.formatLapTime(l.chronoMs - plist[0].chronoMs).replace(/^0:/, ""))}</small>` : "" })))}
        <h3 class="fv-h">${T("Progression du record")}</h3><div class="chart-box" id="circ-prog"></div>
        ${plist.length > 1 ? `<h3 class="fv-h">${T("Comparer deux pilotes")}</h3><div class="compare-pick"><label class="lb-field"><span>${T("Pilote A")}</span><select id="cmp-a" class="custom-select">${opts}</select></label><label class="lb-field"><span>${T("Pilote B")}</span><select id="cmp-b" class="custom-select">${opts}</select></label></div><div id="cmp-out" aria-live="polite"></div>` : ""}`
      : `<div class="empty-note"><b>${T("Aucun chrono pour l'instant")}</b><span>${T("Enregistre le premier depuis la fiche d'une voiture.")}</span></div>`;
    const art = (id) => B.trace(id) || B.art();
    body.innerHTML = `<div class="fv fv-m fv-ck">
      ${Z.hero({ src: shot, plan: B.plan(shot), art: shot ? "" : book ? art(book.id) : trace(k), alt: name, lead: `<span>${esc(T(country) || T("Circuit"))}</span>`, title: name, nums, text: book && !shot ? "Sans photo : ce circuit et sa carte sont invisibles pour les pilotes. Ajoute une photo dans Administration, Voitures, Circuits." : "", chips: [], acts: [["tune", "Chronos des pilotes", 'data-fv-go="chronos"']].concat(races.length || d.e ? [["star", "Palmarès", 'data-fv-go="palmares"']] : []), share: "data-circ-share" })}
      ${Z.facts([["Ouverture", d.o || ""], ["Pays", T(country)], ["Record du tour", r ? r[0] : ""], ["Grands Prix de F1", g ? String(g[0]) : ""], ["Chronos des pilotes", t.laps.length ? String(t.laps.length) : ""]].filter((x) => x[1]))}
      ${Z.body([
        ["histoire", "Histoire", d.h ? `<div class="history-prose">${d.h.map((p) => `<p>${esc(p)}</p>`).join("")}</div>` : ""],
        ["palmares", "Palmarès", recs(races.concat(d.e || []))],
        ["trace", "Tracé", book && !B.plan(shot) && B.trace(book.id) ? `<div class="fv-trace">${B.trace(book.id)}</div>` : ""],
        ["records", "Records", r || d.f ? `<div class="fv-notes">${r ? `<div><b>${esc(r[0])}</b><p>${T("Record du tour en course")} : ${esc(r[1])}, ${esc(r[2])}, ${esc(r[3])}.</p></div>` : ""}${(d.f || []).map((x) => `<div><b>${esc(x[0])}</b><p>${esc(x[1])}</p></div>`).join("")}</div>` : ""],
        ["chronos", "Chronos des pilotes", lap + '<div id="circ-info"></div>']
      ])}</div>`;
    const l = book ? B.list() : [], at = l.findIndex((x) => x.id === (book || {}).id), near = (n) => { if (at < 0) return null; const x = l[(at + n + l.length) % l.length]; return { path: "/circuit/" + encodeURIComponent(x.key), src: B.photo(x), plan: B.plan(B.photo(x)), title: x.name }; };
    Z.show({ key: k, page: "page-circuit", src: shot, hue: shot && !B.plan(shot) ? null : hueOf(book ? book.id : k), words: ["Circuit précédent", "Circuit suivant", "Suivant"], near });
    body.querySelector("[data-circ-share]").onclick = () => Z.share(name, "/circuit/" + encodeURIComponent(k));
    renderInfo(k, t);
    if (!plist.length) return;
    const prog = progression(t.laps);
    document.getElementById("circ-prog").innerHTML = lineChart([{ name: "Record du circuit", pts: prog.length ? prog : [{ t: tsMs(t.best.createdAt) || Date.now(), ms: t.best.chronoMs }] }], "Évolution du record du circuit " + name);
    const a = document.getElementById("cmp-a"), b = document.getElementById("cmp-b");
    if (b) b.selectedIndex = 1;
    const compare = () => {
      const la = pilots.get(a.value), lb = pilots.get(b.value), out = document.getElementById("cmp-out");
      if (!la || !lb) { out.innerHTML = ""; return; }
      if (a.value === b.value) { out.innerHTML = `<div class="empty-note small">Choisis deux pilotes différents.</div>`; return; }
      const d = Math.abs(la.chronoMs - lb.chronoMs), fast = la.chronoMs <= lb.chronoMs ? la : lb;
      const col = (l) => `<div class="cmp-col ${l === fast ? "win" : ""}"><b>${esc(l.pilot || "Pilote")}</b><div class="cmp-time">${esc(l.chrono)}</div><small class="lap-meta">${esc(l.carName || "")}</small>${l === fast ? `<small class="due">Plus rapide</small>` : `<small class="due late">+${(d / 1000).toFixed(3).replace(".", ",")} s</small>`}</div>`;
      const sa = t.laps.filter((l) => l.pilotUid === a.value), sb = t.laps.filter((l) => l.pilotUid === b.value);
      out.innerHTML = `<div class="compare-out">${col(la)}${col(lb)}</div>
        <div class="chart-box">${lineChart([{ name: la.pilot || "Pilote A", pts: sa.filter((l) => tsMs(l.createdAt)).map((l) => ({ t: tsMs(l.createdAt), ms: l.chronoMs })) }, { name: lb.pilot || "Pilote B", pts: sb.filter((l) => tsMs(l.createdAt)).map((l) => ({ t: tsMs(l.createdAt), ms: l.chronoMs })) }], "Tous les tours de " + (la.pilot || "A") + " et " + (lb.pilot || "B"))}</div>
        <p class="lap-meta">Écart sur leurs meilleurs tours : ${(d / 1000).toFixed(3).replace(".", ",")} s (${(d / fast.chronoMs * 100).toFixed(2).replace(".", ",")} %).</p>`;
    };
    if (a) { a.addEventListener("change", compare); b.addEventListener("change", compare); compare(); }
    body.querySelectorAll("[data-circ-profile]").forEach((x) => x.addEventListener("click", () => C.openProfile(x.dataset.circProfile)));
  }

  window.MA.register("CircuitsPage", { group: groupTracks });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx); C.app = window.MAApp;
    ctx.Router.register("leaderboard", { enter: (p) => { if (p.tab === "circuits") renderList(); } });
    ctx.Router.register("circuit", { enter: (p) => renderCircuit(p.key) });
  });
})();
