/**
 * MOTORAUTO — mini-jeux et succès.
 *   #/plusmoins  Plus ou moins : deux voitures, laquelle a la plus grande valeur ? Série sans faute = cristaux (pmPlay, côté serveur).
 *   #/quiz       Quiz par catégorie et niveau : questions tirées du catalogue + questions écrites ; le serveur rejoue la graine et corrige (quizSubmit).
 *   #/succes     tous les badges, avec la progression et un filtre.
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  let C = null;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const lang = () => (window.MAI18n ? window.MAI18n.lang() : "fr");
  const dust = (n, px) => `${window.MA.dustIcon(px || 14)} <b>${n}</b>`;
  const rootOf = (n) => document.getElementById(n + "-root");
  const loginNote = (what) => `<div class="empty-note">${T("Connecte-toi pour")} ${what}.<br><button type="button" class="cta-btn fill-btn mt" data-action="open-auth">${T("Me connecter")}</button></div>`;
  let variantMap = null;
  /** une voiture, ou un modèle séparé d'une fiche multi-modèles (identifiant « fiche~n », cf. js/catalogue/car-variants.js) */
  const car = (id) => {
    const k = String(id).split("~"), b = (C.carsById && C.carsById.get(k[0])) || null;
    if (!b || k.length < 2) return b;
    if (!variantMap) variantMap = new Map((window.MA_VARIANTS || []).map((v) => [v[0], v]));
    const v = variantMap.get(String(id));
    return v ? Object.assign({}, b, { id: String(id), model: v[2], stats: { power: v[3], speed: v[4], zero: v[5] } }) : b;
  };
  const carName = (c) => (c ? String(((c.brand || "") + " " + (c.model || "")).trim()) : "");
  const pilotName = (users, uid) => (users.get(uid) && users.get(uid).username) || T("Pilote");
  async function usersMap() { try { const a = await window.MAGame.loadAll(); return a.users || new Map(); } catch (_) { return new Map(); } }
  const myStats = async () => { if (!C.user) return null; try { const s = await C.db.collection("gstats").doc(C.user.uid).get(); return s.exists ? s.data() : null; } catch (_) { return null; } };
  async function board(field, n) {
    try {
      const snap = await C.db.collection("gstats").orderBy(field, "desc").limit(n || 10).get(), users = await usersMap();
      return snap.docs.map((d) => ({ uid: d.id, v: Number(d.data()[field]) || 0, name: pilotName(users, d.id), avatar: (users.get(d.id) || {}).avatar })).filter((r) => r.v > 0);
    } catch (_) { return []; }
  }
  const boardHtml = (rows, unit) => window.MA.rank(rows.map((r) => ({ img: C.avatarImg(r.avatar || "", "rk-av"), name: C.esc(r.name), sub: "", val: r.v, unit, attr: `href="#/pilote/${encodeURIComponent(r.uid)}"`, me: !!(C.user && C.user.uid === r.uid) })), { empty: "Personne n'est encore classé. Sois le premier !" });

  // ====================================================================== PLUS OU MOINS
  let pm = { state: "idle", pair: null, streak: 0, best: 0, res: null, reward: 0, busy: false, err: "", rows: null };
  const statVal = (c, stat) => {
    if (!c) return "";
    const st = c.stats || {};
    if (stat === "power") return (st.power || 0) + " ch";
    if (stat === "speed") return (st.speed || 0) + " km/h";
    if (stat === "zero") return (st.zero || 0) + " s";
    return String(G.yearOf(c) || "");
  };
  function pmCar(id, side, res) {
    const c = car(id), win = res && res.answer === side, img = c && C.safeUrl(c.image || "");
    return `<button type="button" class="pm-car${res ? (win ? " win" : " lose") : ""}" data-pm-pick="${side}" ${res || pm.busy ? "disabled" : ""} aria-label="${C.esc(carName(c))}">
      <span class="pm-img">${img ? `<img src="${C.esc(img)}" alt="" loading="lazy" data-fallback="car">` : ""}</span><b>${C.esc(carName(c))}</b><small>${pm.pair && pm.pair.stat === "year" && !res ? "" : C.esc((c && c.years) || "")}</small>
      <span class="pm-val">${res ? C.esc(statVal(c, res.pair.stat)) : "?"}</span></button>`;
  }
  async function pmRender() {
    const root = rootOf("plusmoins"); if (!root) return;
    if (pm.rows === null) { pm.rows = []; board("pmBest", 10).then((r) => { pm.rows = r; if (pm.state === "idle" || pm.state === "over") pmRender(); }).catch(() => {}); }
    const rules = `<section class="bq-s"><header class="bq-h"><h2>${T("Séries qui rapportent")}</h2></header><dl class="en-k">${G.PM_REWARDS.map((r) => `<div><dt>${r[0]} ${T("de suite")}</dt><dd>${dust(r[1], 18)}</dd></div>`).join("")}</dl><p class="x-lead">${T("Plafond")} : ${G.PM_DAILY_CAP} ${T("cristaux")} ${T("par jour")}</p></section>`;
    const lb = `<section class="bq-s"><header class="bq-h"><h2>${T("Meilleures séries")}</h2></header>${boardHtml(pm.rows || [], T("de suite"))}</section>`;
    if (!C.user) { root.innerHTML = loginNote(T("jouer à Plus ou moins")) + lb; return; }
    if (pm.err) { root.innerHTML = `<div class="empty-note error">${C.esc(pm.err)}</div>`; return; }
    if (pm.state === "idle") { root.innerHTML = `<div class="bq rk">${window.MA.rankHero({ small: "Ton record", big: String(pm.best), text: T("On te montre deux voitures : devine laquelle a la plus grande valeur. Une mauvaise réponse arrête la série."), art: "duel", actions: `<button type="button" data-pm-start ${pm.busy ? "disabled" : ""}>${T("Commencer")}</button>` })}${rules}${lb}</div>`; return; }
    const stat = pm.pair ? pm.pair.stat : "power", res = pm.res;
    root.innerHTML = `<section class="mg-card pm-card">
      <div class="pm-bar"><div><small>${T("Série")}</small><b>${pm.streak}</b></div><div><small>${T("Record")}</small><b>${pm.best}</b></div>${pm.reward ? `<div class="pm-gain">+${dust(pm.reward, 14)}</div>` : ""}</div>
      <p class="pm-q">${T(G.PM_STATS[stat].q)}</p>
      <div class="pm-duel">${pmCar(pm.pair.a, "a", res)}<span class="pm-vs">VS</span>${pmCar(pm.pair.b, "b", res)}</div>
      ${pm.state === "over" ? `<div class="pm-over"><b>${T("Perdu !")}</b> ${T("Ta série s'arrête à")} ${pm.final}.<br><button type="button" class="cta-btn fill-btn mt" data-pm-start>${T("Rejouer")}</button></div>` : res ? `<p class="pm-ok">${T("Bonne réponse !")}</p>` : ""}
    </section>${pm.state === "over" ? `<div class="bq rk">${lb}</div>` : ""}`;
  }
  async function pmStart() {
    if (pm.busy) return; pm.busy = true; pm.err = "";
    try { const r = await window.MAGameAPI.call("pmPlay", { action: "start" }); pm.pair = r.next; pm.streak = 0; pm.best = Number(r.best) || pm.best; pm.res = null; pm.reward = 0; pm.state = pm.pair ? "ask" : "idle"; }
    catch (e) { pm.err = e.message; }
    pm.busy = false; pmRender();
  }
  async function pmPick(side) {
    if (pm.busy || pm.state !== "ask") return; pm.busy = true; pmRender();
    try {
      const r = await window.MAGameAPI.call("pmPlay", { action: "answer", pick: side });
      pm.res = r.result; pm.best = r.best; pm.reward = r.reward || 0; if (r.doc) { window.MACards.applyDoc(r.doc); document.dispatchEvent(new CustomEvent("ma:cards")); }
      if (r.result.ok) {
        pm.streak = r.streak; pm.busy = false; pmRender();
        if (pm.reward) C.toast(`${T("Série de")} ${r.streak} : +${pm.reward} ${T("cristaux")}`, "ok");
        const next = r.next; setTimeout(() => { if (pm.state !== "ask") return; pm.pair = next; pm.res = null; pm.reward = 0; pmRender(); }, 1500);
        return;
      }
      pm.final = pm.streak; pm.state = "over"; pm.rows = null;
    } catch (e) { pm.err = e.message; }
    pm.busy = false; pmRender();
  }
  async function pmEnter() {
    pm.err = ""; pm.rows = null; if (pm.state === "ask" && !pm.pair) pm.state = "idle";
    const g = await myStats(); if (g) pm.best = Number(g.pmBest) || 0;
    pmRender();
  }

  // ====================================================================== QUIZ
  let qz = { lv: (() => { try { return Math.min(4, Math.max(1, Number(localStorage.getItem("ma_qz_lv")) || 1)); } catch (_) { return 1; } })(), mode: "quiz", state: "menu", cat: "", level: 1, seed: "", qs: [], i: 0, answers: [], picked: -1, result: null, best: {}, busy: false, rows: null, err: "" };
  const SV = (d) => '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + "</svg>";
  const IC = (n) => (window.MAEmoji ? window.MAEmoji.icon(n) : "");   // dessins communs : js/emoji-icons.js
  const QICON = { brands: SV(IC("shield")), history: SV(IC("clock")), engines: SV(IC("gear")), motorsport: SV(IC("flag")), countries: SV(IC("globe")), circuits: SV(IC("road")), numbers: SV(IC("chart")), trivia: SV(IC("star_o")), japan: SV(IC("pin")), rally: SV(IC("mountain")), ev: SV(IC("bolt")) };
  const QDESC = { brands: "Logos, pays, constructeurs", history: "Dates, modèles, légendes", engines: "Puissance, cylindres, technique", motorsport: "Rallye, Le Mans, circuits", countries: "D'où vient chaque constructeur", circuits: "Le Mans, Spa, Nürburgring, Monza", numbers: "Puissance, 0 à 100, vitesse, années", trivia: "Codes moteurs, anecdotes, records", japan: "Toyota, Nissan, Honda, drift, kei cars", rally: "WRC, Dakar, Groupe B, légendes", ev: "Batteries, recharge, hybrides, Formule E" };
  Object.assign(QICON, { f1: QICON.motorsport, france: QICON.countries, italie: QICON.countries, allemagne: QICON.countries, usa: QICON.countries, 
    vf: SV(IC("check_c")), intrus: SV(IC("eye")), devine: SV(IC("search")),
    young: SV(IC("hourglass")), pilotes: SV(IC("pilot")), design: SV(IC("palette")), tech: SV(IC("wrench")), lemans: SV(IC("trophy")), pop: SV(IC("masks")), sigles: SV(IC("tag")) });
  Object.assign(QDESC, { f1: "Pilotes, écuries, titres et records", lemans: "Légendes de la Sarthe, victoires, pilotes", sigles: "GTI, RS, Type R : ce que veulent dire les lettres", pop: "Films, séries et jeux vidéo", tech: "Moteurs, boîtes, turbo, différentiel", france: "Citroën, Peugeot, Renault, Alpine…", italie: "Ferrari, Lamborghini, Alfa Romeo, Fiat…", allemagne: "BMW, Mercedes, Audi, Porsche, Volkswagen…", usa: "Ford, Chevrolet, Dodge et muscle cars", young: "Les années 80 et 90 qui reviennent", pilotes: "Champions de F1, de rallye et d'endurance", design: "Carrosseries, designers, lignes mythiques", vf: "Vraies ou fausses : à toi de trancher", intrus: "Trois voitures ont un point commun, pas la quatrième" });
  function quizPool() {
    return (C.cars || []).map((c) => ({ id: c.id, power: Number(c.stats && c.stats.power) || 0, speed: Number(c.stats && c.stats.speed) || 0, zero: Number(c.stats && c.stats.zero) || 0, name: ((c.brand || "") + " " + (c.model || "")).trim(), brand: c.brand || "", category: c.category || "", year: G.yearOf(c) }));
  }
  /** questions reçues du serveur : textes mis dans la langue du site (le serveur les construit en français) */
  const fromServer = (qs) => (lang() === "fr" ? qs : qs.map((q) => Object.assign({}, q, { q: T(q.q), o: q.o.map((o) => T(o)) })));
  const newSeed = () => { const a = new Uint32Array(2); (window.crypto || window.msCrypto).getRandomValues(a); return a[0].toString(36) + a[1].toString(36); };
  function qzRender() {
    const root = rootOf("quizgame"); if (!root) return;
    if (qz.rows === null) { qz.rows = []; board(G.quizField(Date.now()), 10).then((r) => { qz.rows = r; if (qz.state === "menu" || qz.state === "end") qzRender(); }).catch(() => {}); }
    const lb = `<section class="bq-s"><header class="bq-h"><h2>${T("Classement des quiz")}</h2><span class="bq-clock">${G.monthLabel(G.monthKey(Date.now()))}</span></header>${boardHtml(qz.rows || [], T("pts"))}<p class="x-lead">${T("Points du mois : chaque bonne réponse, à chaque partie, rapporte 1 point. Rejouer compte, sans limite. Le classement repart de zéro chaque mois.")}</p></section>`;
    if (!C.user) { root.innerHTML = `<div class="bq qz">${loginNote(T("jouer au quiz"))}${lb}</div>`; return; }
    if (qz.err) { root.innerHTML = `<div class="empty-note error">${C.esc(qz.err)}</div><button type="button" class="cta-btn btn-ghost" data-qz-menu>${T("Retour")}</button>`; return; }
    if (qz.state === "menu") {
      const solo = qz.mode === "devine" || qz.mode === "vf";   // Devine la voiture et Vrai ou faux ont leur propre tuile dans Jeux : pas d'onglets ici
      const tabs = solo ? "" : `<div class="fx-quick qz-tabs" role="tablist">${[["quiz", "Quiz"], ["train", "Entraînement"], ["chrono", "Chrono"], ["intrus", "L'intrus"]].map(([k, l]) => `<button type="button" role="tab" aria-selected="${qz.mode === k}" class="fx-chip${qz.mode === k ? " on" : ""}" data-qz-mode="${k}">${T(l)}</button>`).join("")}</div>`;
      const LV = [1, 2, 3, 4], lv = qz.lv || 1, hero = window.MA.rankHero;
      // la difficulté se choisit une fois, en haut ; un toucher sur une catégorie lance la partie
      const lvBar = (info) => `<div class="dv-d" role="group" aria-label="${T("Difficulté")}">${LV.map((l) => `<button type="button" data-qz-lv="${l}" class="${l === lv ? "on" : ""}" aria-pressed="${l === lv}"><span class="dv-g" aria-hidden="true">${LV.map((k) => `<i${k <= l ? ' class="f"' : ""}></i>`).join("")}</span><b>${T(G.QLEVELS[l])}</b><small>${info(l)}</small></button>`).join("")}</div>`;
      const page = (h, x) => { root.innerHTML = `<div class="bq qz">${tabs}${h}${x}</div>`; const r = root.querySelector(".qz-tabs"), on = r && r.querySelector(".on"); if (on) r.scrollLeft = on.offsetLeft - (r.clientWidth - on.offsetWidth) / 2; };
      if (qz.mode === "devine") { dvRender(root, tabs); return; }
      if (qz.mode === "vf" || qz.mode === "intrus") {
        const sp = qz.mode, per = sp === "vf" ? 1 : G.QUIZ_REWARD, b = (l) => qz.best[sp + "_" + l];
        page(hero({ small: "Ton record", big: `${b(lv) || 0}<i>/ ${G.QUIZ_N}</i>`, text: `${sp === "vf" ? T("Dix affirmations : vraies ou fausses ?") : T("Dix séries de quatre voitures : trouve celle qui n'a pas sa place.")} <b>${per}</b> ${per > 1 ? T("cristaux par bonne réponse") : T("cristal par bonne réponse")}.`, art: "devine", actions: `<button type="button" data-qz-start="${sp}" data-level="${lv}" ${qz.busy ? "disabled" : ""}>${T("Commencer")}</button>` }),
          lvBar((l) => (b(l) !== undefined ? b(l) + " / " + G.QUIZ_N : "—")) + lb);
        return;
      }
      if (qz.mode === "chrono") {
        const wk = qz.cRows && qz.cRows[lv], b = (l) => (qz.cBest && qz.cBest[l]) || 0;
        if (!qz.cRows) { qz.cRows = {}; }
        if (!wk) board(G.chronoField(Date.now(), lv), 10).then((r) => { qz.cRows[lv] = r; if (qz.state === "menu" && qz.mode === "chrono") qzRender(); }).catch(() => {});
        page(hero({ small: "Ton record", big: String(b(lv)), text: `${G.CHRONO.secs} ${T("secondes, toutes catégories mélangées")}. +1 ${T("par bonne réponse")}, −${G.CHRONO.penalty} s ${T("par erreur")}. <b>${G.CHRONO.reward}</b> ${T("cristaux par bonne réponse")} (${T("plafond")} ${G.CHRONO.cap} ${T("par jour")}).`, art: "chronos", actions: `<button type="button" data-qz-chrono="${lv}" ${qz.busy ? "disabled" : ""}>${T("Commencer")}</button>` }),
          lvBar((l) => (b(l) ? T("record") + " " + b(l) : "—")) + `<section class="bq-s"><header class="bq-h"><h2>${T("Classement de la semaine")}</h2><span class="bq-clock">${T(G.QLEVELS[lv])}</span></header>${boardHtml(wk || [], T("bonnes réponses"))}<p class="x-lead">${T("Le classement repart à zéro chaque semaine (lundi).")}</p></section>`);
        return;
      }
      const train = qz.mode === "train", attr = train ? "data-qz-train" : "data-qz-start", K = Object.keys(G.QCATS).filter((k) => !G.QSPECIAL[k]);
      const at = (k, l) => qz.best[k + "_" + l], full = (l) => K.filter((k) => at(k, l) === G.QUIZ_N).length, all = LV.reduce((s, l) => s + full(l), 0);
      page(train ? hero({ small: "Entraînement", big: "∞", text: T("Entraînement : questions illimitées, sans récompense, avec la correction et les chiffres de la fiche après chaque réponse."), art: "comprendre" })
        : hero({ small: "Quiz sans faute", big: `${all}<i>/ ${K.length * LV.length}</i>`, text: `${G.QUIZ_N} ${T("questions par partie")}. <b>${G.QUIZ_REWARD}</b> ${T("cristaux par bonne réponse")}, ${T("sans plafond")}.`, art: "succes" }),
        lvBar((l) => (train ? "∞" : `${full(l)} / ${K.length}`)) + `<section class="bq-s"><header class="bq-h"><h2>${T("Choisis une catégorie")}</h2></header><div class="qz-g">${K.map((k) => { const b = at(k, lv); return `<button type="button" class="qz-c${b === G.QUIZ_N && !train ? " full" : ""}" ${attr}="${k}" data-level="${lv}" ${qz.busy ? "disabled" : ""}><i aria-hidden="true">${QICON[k]}</i><b>${T(G.QCATS[k])}</b><small>${T(QDESC[k])}</small>${train ? "" : `<span class="pj-bar"><u style="width:${Math.round(100 * (b || 0) / G.QUIZ_N)}%"></u></span><em data-no-i18n>${b === undefined ? "–" : b} / ${G.QUIZ_N}</em>`}</button>`; }).join("")}</div></section>${train ? "" : lb}`);
      return;
    }
    if (qz.state === "chrono") { chronoRender(root); return; }
    if (qz.state === "play") {
      const q = qz.qs[qz.i], picked = qz.picked, done = picked >= 0, multi = !!q.m, sel = qz.sel || [];
      const cls = (i) => multi ? (done ? (q.m.includes(i) ? (sel.includes(i) ? " good" : " miss") : sel.includes(i) ? " bad" : "") : (sel.includes(i) ? " sel" : "")) : (done ? (i === q.a ? " good" : i === picked ? " bad" : "") : "");
      root.innerHTML = `<section class="mg-card qz-card"><div class="qz-head"><span>${T(G.QCATS[qz.cat])} · ${T(G.QLEVELS[qz.level])}${qz.train ? " · " + T("entraînement") : ""}</span><b>${qz.i + 1} / ${qz.qs.length}</b></div>
        <div class="xp-bar small" aria-hidden="true"><i style="width:${(qz.i / qz.qs.length) * 100}%"></i></div>
        <h2 class="qz-q">${C.esc(q.q)}</h2>${multi ? `<p class="qz-multi">${T("Plusieurs réponses possibles : coche-les toutes, puis valide.")}</p>` : ""}
        <div class="qz-opts">${q.o.map((o, i) => `<button type="button" class="qz-opt${cls(i)}" data-qz-pick="${i}" ${multi ? `role="checkbox" aria-checked="${sel.includes(i)}"` : ""} ${done ? "disabled" : ""}>${multi ? `<i class="qz-box" aria-hidden="true">${sel.includes(i) || (done && q.m.includes(i)) ? "✓" : ""}</i>` : ""}${C.esc(o)}</button>`).join("")}</div>
        ${multi && !done ? `<button type="button" class="cta-btn fill-btn mt" data-qz-ok ${sel.length ? "" : "disabled"}>${T("Valider")}</button>` : ""}
        ${done && qz.train ? explainHtml(q) : ""}
        ${done ? `<button type="button" class="cta-btn fill-btn mt" data-qz-next autofocus>${qz.i + 1 >= qz.qs.length ? T("Voir mon résultat") : T("Question suivante")}</button>` : ""}</section>`;
      const key = qz.seed + ":" + qz.i; if (qz._top !== key) { qz._top = key; topOf(root); }
      return;
    }
    if (qz.state === "sending") { root.innerHTML = `<div class="empty-note">${T("Correction par le serveur…")}</div>`; return; }
    const r = qz.result || { score: 0, total: G.QUIZ_N, reward: 0, best: 0 };
    root.innerHTML = `<section class="mg-card qz-end"><h2>${r.score} / ${r.total}</h2><p>${r.score === r.total ? T("Sans faute, bravo !") : r.score >= r.total * 0.7 ? T("Très bien joué !") : r.score >= r.total * 0.4 ? T("Pas mal, tu peux faire mieux.") : T("Courage, la prochaine sera la bonne.")}</p>
      <p class="lap-meta">${qz.train ? T("Entraînement : aucune récompense.") : `${T("Ton meilleur score ici")} : ${r.best} / ${r.total}${r.reward ? ` · +${dust(r.reward, 13)}` : ""}${r.month ? ` · ${T("Points du mois")} : ${r.month}` : ""}`}</p>
      <div class="fz-actions"><button type="button" class="cta-btn fill-btn" ${qz.train ? "data-qz-train" : "data-qz-start"}="${qz.cat}" data-level="${qz.level}">${T("Rejouer")}</button><button type="button" class="cta-btn btn-ghost" data-qz-menu>${T("Autre quiz")}</button></div></section><div class="bq qz qz-after">${lb}</div>`;
  }
  /** correction détaillée (entraînement) : bonne réponse + chiffres de la fiche, avec lien vers chaque voiture */
  function explainHtml(q) {
    const good = q.m ? q.m.map((i) => q.o[i]).join(" · ") : q.o[q.a];
    const link = (id, label) => id ? `<a href="#/voiture/${encodeURIComponent(id)}">${C.esc(label)}</a>` : C.esc(label);
    let body = "";
    if (q.ex) body = `<ul class="qz-ex">${q.o.map((o, i) => `<li class="${i === q.a ? "good" : ""}">${link(q.ids && q.ids[i], o)}<small>${C.esc(q.ex[i] || "")}</small></li>`).join("")}</ul>`;
    else if (q.note) body = `<p class="qz-note">${q.ids && q.ids[0] ? link(q.ids[0], q.note) : C.esc(q.note)}</p>`;
    return `<div class="qz-explain" role="status"><b>${T("Bonne réponse")} : ${C.esc(good)}</b>${body}</div>`;
  }
  /** ramène en haut de la zone de jeu (sinon on arrive au milieu / en bas de la page après le menu) */
  function topOf(el) { try { const y = el.getBoundingClientRect().top + window.pageYOffset - 70; window.scrollTo({ top: Math.max(0, y), behavior: "auto" }); } catch (_) { /* ignoré */ } }
  async function qzTrain(cat, level) {
    try { await G.ensureBank(); } catch (_) { /* ignoré */ }
    qz.train = true; qz.cat = cat; qz.level = level; qz.seed = newSeed(); qz.i = 0; qz.answers = []; qz.picked = -1; qz.sel = []; qz.result = null; qz.err = "";
    try { qz.qs = G.quizBuild(qz.seed, cat, level, quizPool(), { t: T, lang: lang() }); } catch (e) { qz.err = T("Impossible de préparer le quiz."); }
    if (!qz.qs.length) qz.err = qz.err || T("Pas assez de questions pour cette catégorie.");
    qz.state = qz.err ? "menu" : "play"; qzRender();
  }
  // ---- chrono : 60 s, +1 / bonne réponse, −5 s / erreur
  let ch = { qs: [], i: 0, ok: 0, wrong: 0, answers: [], end: 0, timer: 0, left: 0, flash: "", seed: "", level: 2, result: null, lock: false };
  function chronoRender(root) {
    root = root || rootOf("quizgame"); if (!root) return;
    if (ch.result) {
      const r = ch.result;
      root.innerHTML = `<section class="mg-card qz-end"><h2>${r.score}</h2><p>${T("bonnes réponses en")} ${G.CHRONO.secs} s</p><p class="lap-meta">${T("Record")} : ${r.best} · ${T("Meilleur de la semaine")} : ${r.weekBest}${r.reward ? ` · +${dust(r.reward, 13)}` : ` · ${T("plafond de cristaux du jour atteint")}`}</p>
        <div class="fz-actions"><button type="button" class="cta-btn fill-btn" data-qz-chrono="${ch.level}">${T("Rejouer")}</button><button type="button" class="cta-btn btn-ghost" data-qz-menu>${T("Autre quiz")}</button></div></section>`;
      return;
    }
    const q = ch.qs[ch.i];
    if (!q) { chronoStop(); return; }
    root.innerHTML = `<section class="mg-card qz-card qz-chrono"><div class="qz-head"><span>${T(G.QLEVELS[ch.level])} · ${T("Chrono")}</span><b>✓ ${ch.ok}</b></div>
      <div class="qz-clock"><b id="qz-left">${Math.ceil(ch.left)}</b><span>s</span>${ch.flash ? `<em class="qz-fl ${ch.flash[0] === "-" ? "bad" : "good"}">${C.esc(ch.flash)}</em>` : ""}</div>
      <h2 class="qz-q">${C.esc(q.q)}</h2><div class="qz-opts">${q.o.map((o, i) => `<button type="button" class="qz-opt" data-qz-cpick="${i}">${C.esc(o)}</button>`).join("")}</div></section>`;
    if (!ch._t) { ch._t = 1; topOf(root); }
  }
  function chronoTick() {
    ch.left = Math.max(0, (ch.end - Date.now()) / 1000);
    const el = document.getElementById("qz-left"); if (el) el.textContent = Math.ceil(ch.left);
    if (ch.left <= 0) chronoStop();
  }
  async function chronoStart(level) {
    if (qz.busy) return; qz.busy = true; qz.err = ""; qzRender();
    try {
      const r = await window.MAGameAPI.call("chronoStart", { level, lang: lang() });
      // le serveur envoie les questions qu'il corrigera ; un serveur plus ancien n'envoie que la graine (questions alors construites ici)
      ch = { qs: Array.isArray(r.qs) && r.qs.length ? fromServer(r.qs) : G.chronoQuestions(r.seed, r.level, quizPool(), { t: T, lang: lang() }), i: 0, ok: 0, wrong: 0, answers: [], end: Date.now() + G.CHRONO.secs * 1000, timer: 0, left: G.CHRONO.secs, flash: "", seed: r.seed, level: r.level, result: null, lock: false };
      if (!ch.qs.length) throw new Error(T("Pas assez de questions pour cette catégorie."));
      qz.state = "chrono"; qz.busy = false; chronoRender();
      ch.timer = setInterval(chronoTick, 200);
    } catch (e) { qz.err = e.message; qz.state = "menu"; qz.busy = false; qzRender(); }
  }
  function chronoPick(n) {
    if (ch.lock || !ch.qs[ch.i]) return;
    const q = ch.qs[ch.i]; ch.answers.push(n);
    if (n === q.a) { ch.ok++; ch.flash = "+1"; }
    else { ch.wrong++; ch.end -= G.CHRONO.penalty * 1000; ch.flash = "−" + G.CHRONO.penalty + " s"; }
    ch.i++; chronoTick();
    if (ch.left > 0) { chronoRender(); setTimeout(() => { ch.flash = ""; }, 600); }
  }
  async function chronoStop() {
    if (ch.timer) { clearInterval(ch.timer); ch.timer = 0; }
    if (ch.lock) return; ch.lock = true;
    qz.state = "sending"; qzRender();
    try {
      const r = await window.MAGameAPI.call("chronoSubmit", { answers: ch.answers });
      ch.result = r; qz.cBest = Object.assign(qz.cBest || {}, { [ch.level]: r.best }); qz.cRows = null;
      if (r.doc) { window.MACards.applyDoc(r.doc); document.dispatchEvent(new CustomEvent("ma:cards")); }
      qz.state = "chrono";
    } catch (e) { qz.err = e.message; qz.state = "menu"; }
    qzRender();
  }
  /** partie notée : le serveur tire les questions, les envoie et garde la clé de correction — le score affiché à la fin correspond donc toujours aux questions vues */
  async function qzBegin(cat, level) {
    if (qz.busy) return;
    qz.busy = true; qz.train = false; qz.err = "";
    let r = null, old = false;
    try { r = await window.MAGameAPI.call("quizSubmit", { op: "start", cat, level, lang: lang() }); }
    catch (e) { if (e && e.code === "invalid-argument") old = true; else qz.err = (e && e.message) || T("Impossible de préparer le quiz."); }
    qz.busy = false;
    qz.cat = cat; qz.level = level; qz.i = 0; qz.answers = []; qz.picked = -1; qz.sel = []; qz.result = null; qz.qs = [];
    if (!qz.err) {
      if (r && Array.isArray(r.qs) && r.qs.length) { qz.seed = r.seed; qz.qs = fromServer(r.qs); }
      else if (old || r) { // serveur de jeu pas encore à jour : questions construites ici et rejouées par le serveur, comme avant
        qz.seed = newSeed();
        try { await G.ensureBank(); } catch (_) { /* ignoré */ }
        try { qz.qs = G.quizBuild(qz.seed, cat, level, quizPool(), { t: T, lang: lang() }); } catch (e) { qz.err = T("Impossible de préparer le quiz."); }
      }
      if (!qz.qs.length) qz.err = qz.err || T("Pas assez de questions pour cette catégorie.");
    }
    qz.state = qz.err ? "menu" : "play"; qzRender();
  }
  async function qzFinish() {
    if (qz.train) { qz.result = { score: G.quizScore(qz.qs, qz.answers), total: qz.qs.length, reward: 0, best: 0 }; qz.state = "end"; qzRender(); return; }
    qz.state = "sending"; qzRender();
    try {
      const r = await window.MAGameAPI.call("quizSubmit", { seed: qz.seed, cat: qz.cat, level: qz.level, answers: qz.answers });
      qz.result = r; qz.best[qz.cat + "_" + qz.level] = r.best; qz.rows = null;
      if (r.doc) { window.MACards.applyDoc(r.doc); document.dispatchEvent(new CustomEvent("ma:cards")); }
      if (window.MAGame) window.MAGame.invalidate();
      qz.state = "end";
    } catch (e) { qz.err = e.message; qz.state = "menu"; }
    qzRender();
  }
  const ctxRouter = () => (C && C.Router) || window.Router;
  async function qzEnter(p) {
    // Devine la voiture et Vrai ou faux sont des jeux à part (#/quiz/devine, #/quiz/vraifaux) ; le reste reste dans le quiz
    const rt = p ? { params: p } : (ctxRouter() && ctxRouter().current && ctxRouter().current()), md = rt && rt.params && rt.params.mode;
    qz.mode = md === "devine" ? "devine" : md === "vraifaux" ? "vf" : (qz.mode === "devine" || qz.mode === "vf" ? "quiz" : qz.mode);
    const pg = document.getElementById("page-quizgame");
    if (pg) {
      const h = pg.querySelector(".page-title"), sub = pg.querySelector(".page-sub");
      if (h) h.textContent = T(qz.mode === "devine" ? "Devine la voiture" : qz.mode === "vf" ? "Vrai ou faux" : "Quiz");
      if (sub) sub.textContent = T(qz.mode === "devine" ? "Une voiture mystère par jour et par difficulté : un indice de plus après chaque erreur." : qz.mode === "vf" ? "Dix affirmations : vraies ou fausses ?" : "Marques, histoire, moteurs, sport auto : choisis ta catégorie et ton niveau.");
    }
    dv.s = null; dv.err = ""; dv.msg = ""; dv.pool = null; dv.brand = "";
    qz.err = ""; qz.rows = null; qz.cRows = null; if (ch.timer) { clearInterval(ch.timer); ch.timer = 0; } if (qz.state !== "play") qz.state = "menu";
    const g = await myStats(); qz.best = g && g.quizBest ? g.quizBest : {}; qz.cBest = g && g.chronoBest ? g.chronoBest : {};
    qzRender();
  }

  // ====================================================================== DEVINE LA VOITURE
  /** une voiture mystère par jour, la même pour tous : 6 essais, un indice de plus après chaque erreur, plus de cristaux si on trouve avec peu d'indices.
   *  La partie est tenue par le serveur (quizSubmit, op « devine » / « devineGuess ») : la voiture n'est révélée qu'à la fin. */
  let dv = { s: null, busy: false, err: "", msg: "", pool: null, brand: "", level: (() => { try { const v = localStorage.getItem("ma_dv_lv"); return ["easy", "medium", "hard", "expert"].indexOf(v) >= 0 ? v : "medium"; } catch (_) { return "medium"; } })() };
  const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const HINT = { country: "Pays d'origine", category: "Catégorie", decade: "Décennie", power: "Puissance", speed: "Vitesse maximale", zero: "0 à 100 km/h", letters: "Lettres dans le nom", initial: "Initiale de la marque", brand: "Marque" };
  const hintVal = (h) => (h.k === "decade" ? T("années") + " " + h.v : h.k === "power" ? h.v + " " + (lang() === "fr" ? "ch" : "hp") : h.k === "speed" ? h.v + " km/h" : h.k === "zero" ? h.v + " s" : h.k === "country" || h.k === "category" ? T(h.v) : h.v);
  async function dvLoad() {
    dv.busy = true; dv.err = "";
    try { dv.s = await window.MAGameAPI.call("quizSubmit", { op: "devine", level: dv.level }); }
    catch (e) { dv.err = (e && e.message) || T("Impossible de charger la partie."); }
    dv.busy = false; if (qz.mode === "devine" && qz.state === "menu") qzRender();
  }
  function dvRender(root, tabs) {
    tabs = tabs || "";
    if (!dv.s && !dv.busy && !dv.err) dvLoad();
    if (dv.s && dv.s.levels) dv.levels = dv.s.levels;   // la barre reste affichée pendant un changement de difficulté
    const s = dv.s, lvs = dv.levels || [],
      lvBar = `<div class="dv-d" role="group" aria-label="${T("Difficulté")}">${lvs.map((l, i) => `<button type="button" data-dv-lv="${l.k}" class="${l.k === dv.level ? "on" : ""}${l.done ? " done" : ""}" aria-pressed="${l.k === dv.level}"><span class="dv-g" aria-hidden="true">${lvs.map((_, k) => `<i${k <= i ? ' class="f"' : ""}></i>`).join("")}</span><b>${C.esc(T(l.label))}</b><small>${l.done ? T("Terminée") : l.max + " " + T("essais")}</small></button>`).join("")}</div>`;
    if (lvs.length) tabs = tabs + lvBar;
    if (dv.err) { root.innerHTML = `${tabs}<div class="empty-note error">${C.esc(dv.err)}</div><button type="button" class="cta-btn btn-ghost" data-dv-retry>${T("Réessayer")}</button>`; return; }
    if (!dv.s) { root.innerHTML = `${tabs}<div class="empty-note" aria-busy="true">${T("Chargement…")}</div>`; return; }
    const ph = (s.hints = s.hints || []).find((h) => h.k === "photo"), pc = ph && car(ph.v), pimg = pc && C.safeUrl(pc.image || "");
    const chip = (ok, l) => `<span class="dv-chip ${ok ? "ok" : "ko"}">${T(l)}</span>`;
    const tr = (t) => `<li class="dv-try${t.ok ? " ok" : ""}"><b>${C.esc(t.name)}</b>${t.ok ? "" : `<span class="dv-fb">${chip(t.brand, "Marque")}${chip(t.country, "Pays")}${chip(t.category, "Catégorie")}<span class="dv-chip ${t.year === 0 ? "ok" : "ko"}">${t.year === 0 ? T("même époque") : t.year > 0 ? "↑ " + T("plus récente") : "↓ " + T("plus ancienne")}</span><span class="dv-chip ${t.power === 0 ? "ok" : "ko"}">${t.power === 0 ? T("puissance proche") : t.power > 0 ? "↑ " + T("plus puissante") : "↓ " + T("moins puissante")}</span></span>`}</li>`;
    const ans = s.answer && car(s.answer.id), aimg = ans && C.safeUrl(ans.image || "");
    const rw = `<ol class="dv-rw" aria-label="${T("Cristaux selon le nombre d'essais")}">${s.rewards.map((v, i) => `<li class="${!s.done && i === s.n ? "cur" : ""}${s.won && i === s.n - 1 ? " won" : ""}"><span>${i + 1}</span>${dust(v, 12)}</li>`).join("")}</ol>`;
    const end = !s.done ? "" : `<div class="dv-end ${s.won ? "won" : "lost"}"><h3>${s.won ? fmtN(T("Trouvée en {0} essai(s) !"), [s.n]) : T("Raté : c'était")}</h3>
      ${s.answer ? `<a class="dv-ans" href="#/voiture/${encodeURIComponent(s.answer.id)}">${aimg ? `<img src="${C.esc(aimg)}" alt="" loading="lazy" decoding="async">` : ""}<b>${C.esc(s.answer.name)}</b></a>` : ""}
      ${s.won ? `<p class="lap-meta">+${dust(s.reward, 13)}${s.streak > 1 ? " · " + T("Série") + " " + s.streak + " " + T("jours") : ""}</p>` : ""}
      <p class="lap-meta">${T("Reviens demain pour une nouvelle voiture.")}</p>
      <button type="button" class="cta-btn btn-ghost" data-dv-share>${T("Copier mon résultat")}</button></div>`;
    const lockFam = dvLocked(), brandVal = lockFam || dv.brand || "";
    const form = s.done ? "" : `<form class="dv-form" data-dv-form autocomplete="off">
      <div class="dv-field${lockFam ? " locked" : ""}"><label for="dv-brand">${T("Marque")}${lockFam ? ` <em>${T("trouvée")}</em>` : ""}</label><input class="dv-in dv-brand" id="dv-brand" type="text" value="${C.esc(brandVal)}" placeholder="${T("Marque")}" autocomplete="off" autocapitalize="off" spellcheck="false" ${lockFam || dv.busy ? "disabled" : ""}><ul class="dv-sugg" id="dv-sugg-b" role="listbox"></ul></div>
      <div class="dv-field"><label for="dv-model">${T("Modèle")}</label><input class="dv-in dv-model" id="dv-model" type="text" name="q" placeholder="${brandVal ? T("Modèle") : T("Choisis d'abord la marque")}" aria-label="${T("Proposer une voiture")}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" ${brandVal && !dv.busy ? "" : "disabled"}><ul class="dv-sugg" id="dv-sugg" role="listbox"></ul></div></form>${dv.msg ? `<p class="dv-msg" role="alert">${C.esc(dv.msg)}</p>` : ""}`;
    const hero = window.MA.rankHero({ small: s.done ? "Voiture mystère du jour" : "Essai", big: `${s.done ? (s.won ? s.n : "×") : s.n + 1}<i>/ ${s.max}</i>`, art: "devine", text: s.done ? "" : `${T("Trouve la voiture mystère du jour.")}${s.rewards && s.rewards.length ? ` ${T("Jusqu'à")} <b>${s.rewards[Math.min(s.n, s.rewards.length - 1)]}</b> ${T("cristaux")}.` : ""}${s.streak > 0 ? ` ${T("Série")} : <b>${s.streak}</b> ${T(s.streak > 1 ? "jours" : "jour")}.` : ""}` });
    const hl = s.hints.filter((h) => h.k !== "photo");
    root.innerHTML = `<div class="bq dv">${hero}${tabs}<section class="dv-card">
      ${hl.length ? `<header class="bq-h"><h2>${T("Indices")}</h2></header><dl class="en-k">${hl.map((h) => `<div><dt>${T(HINT[h.k])}</dt><dd>${C.esc(hintVal(h))}</dd></div>`).join("")}</dl>` : ""}
      ${pimg && !s.done ? `<div class="dv-photo"><img src="${C.esc(pimg)}" alt="${T("Photo floutée de la voiture mystère")}" decoding="async"></div>` : ""}
      ${end}${form}
      ${s.tries.length ? `<header class="bq-h"><h2>${T("Tes essais")}</h2></header><ol class="dv-tries">${s.tries.map(tr).join("")}</ol>` : ""}
      ${rw}<p class="lap-meta">${T("Une voiture par jour et par difficulté, la même pour tous. Facile : voitures répandues et indices dès le départ. Expert : voitures rares, peu d'essais, plus de cristaux.")}</p></section></div>`;
    const inp = root.querySelector(lockFam ? ".dv-model" : ".dv-brand"); if (inp && !s.done && !dv.busy && window.matchMedia && !window.matchMedia("(pointer: coarse)").matches) { try { inp.focus({ preventScroll: true }); } catch (_) { /* ignoré */ } }
  }
  const fmtN = (str, a) => String(str).replace(/\{(\d)\}/g, (m, i) => (a && a[i] !== undefined ? a[i] : m));
  /** voitures proposables : nom, marque (famille) et modèle */
  function dvPool() {
    if (!dv.pool) dv.pool = quizPool().filter((c) => String(c.id).indexOf("~") < 0).map((c) => {
      const fam = G.familyOf(c.brand) || c.brand, nm = c.name, model = norm(nm).indexOf(norm(c.brand)) === 0 ? nm.slice(c.brand.length).trim() : nm;
      return { id: c.id, name: nm, fam, model: model || nm, nf: norm(fam), n: norm(model || nm) };
    });
    return dv.pool;
  }
  /** marque déjà trouvée (une proposition de la bonne marque, ou l'indice « marque » du dernier essai) : elle ne peut plus changer */
  function dvLocked() {
    const s = dv.s; if (!s) return "";
    const good = (s.tries || []).find((t) => t.brand || t.ok);
    if (good) { const c = car(good.id); if (c) return G.familyOf(c.brand) || c.brand; }
    const h = (s.hints || []).find((x) => x.k === "brand"); if (h) return G.familyOf(h.v) || h.v;
    return "";
  }
  function dvBrands() { const m = new Map(); dvPool().forEach((c) => { if (!m.has(c.fam)) m.set(c.fam, c.nf); }); return Array.from(m, ([fam, nf]) => ({ fam, nf })).sort((x, y) => x.fam.localeCompare(y.fam, "fr")); }
  function dvSuggBrand(v) {
    const ul = document.getElementById("dv-sugg-b"); if (!ul) return;
    const q = norm(v).trim(); if (!q) { ul.innerHTML = ""; return; }
    const res = dvBrands().filter((b) => b.nf.indexOf(q) >= 0).sort((x, y) => (x.nf.indexOf(q) === 0 ? 0 : 1) - (y.nf.indexOf(q) === 0 ? 0 : 1)).slice(0, 8);
    ul.innerHTML = res.length ? res.map((b) => `<li role="option"><button type="button" class="dv-opt" data-dv-brand="${C.esc(b.fam)}">${C.esc(b.fam)}</button></li>`).join("") : `<li class="dv-none">${T("Aucune marque trouvée.")}</li>`;
  }
  function dvSetBrand(fam) {
    dv.brand = fam;
    const bi = document.getElementById("dv-brand"), mi = document.getElementById("dv-model"), ul = document.getElementById("dv-sugg-b");
    if (ul) ul.innerHTML = ""; if (bi) bi.value = fam;
    if (mi) { mi.disabled = false; mi.placeholder = T("Modèle"); mi.value = ""; mi.focus(); }
    dvSugg("");
  }
  function dvSugg(v) {
    const ul = document.getElementById("dv-sugg"); if (!ul) return;
    const fam = dvLocked() || dv.brand; if (!fam) { ul.innerHTML = ""; return; }
    const words = norm(v).trim().split(/\s+/).filter(Boolean), tried = new Set(((dv.s && dv.s.tries) || []).map((t) => t.id)), res = [];
    for (const c of dvPool()) { if (c.fam !== fam || tried.has(c.id)) continue; if (words.every((w) => c.n.indexOf(w) >= 0)) { res.push(c); if (res.length >= 12) break; } }
    ul.innerHTML = res.length ? res.map((c) => `<li role="option"><button type="button" class="dv-opt" data-dv-pick="${C.esc(c.id)}">${C.esc(c.model)}</button></li>`).join("") : `<li class="dv-none">${T("Aucune voiture trouvée.")}</li>`;
  }
  async function dvGuess(id) {
    if (dv.busy || !dv.s || dv.s.done) return;
    dv.busy = true; dv.msg = ""; dv.brand = ""; qzRender();
    try {
      const r = await window.MAGameAPI.call("quizSubmit", { op: "devineGuess", guess: id, level: dv.level });
      dv.s = r;
      if (r.doc) { window.MACards.applyDoc(r.doc); document.dispatchEvent(new CustomEvent("ma:cards")); }
      if (r.done && window.MAGame) window.MAGame.invalidate();
    } catch (e) { dv.msg = (e && e.message) || T("Impossible de valider ta proposition."); }
    dv.busy = false; qzRender();
  }
  function dvShare() {
    const s = dv.s; if (!s || !s.done) return;
    const txt = "MOTORAUTO · " + T("Devine la voiture") + " · " + (s.won ? s.n : "X") + "/" + s.max + " · motorauto.fr";
    const ok = () => { dv.msg = T("Résultat copié."); qzRender(); };
    try { navigator.clipboard.writeText(txt).then(ok, () => { dv.msg = txt; qzRender(); }); } catch (_) { dv.msg = txt; qzRender(); }
  }

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    ctx.Router.register("plusmoins", { enter: () => pmEnter() });
    ctx.Router.register("quizgame", { enter: (p) => qzEnter(p) });
    document.addEventListener("click", (e) => {
      const t = e.target; let b;
      if ((b = t.closest("[data-pm-start]"))) { pmStart(); return; }
      if ((b = t.closest("[data-pm-pick]"))) { pmPick(b.dataset.pmPick); return; }
      if ((b = t.closest("[data-dv-pick]"))) { dvGuess(b.dataset.dvPick); return; }
      if ((b = t.closest("[data-dv-brand]"))) { dvSetBrand(b.dataset.dvBrand); return; }
      { const lv = t.closest("[data-dv-lv]"); if (lv) { dv.level = lv.dataset.dvLv; try { localStorage.setItem("ma_dv_lv", dv.level); } catch (_) { /* ignoré */ } dv.s = null; dv.brand = ""; dv.msg = ""; qzRender(); return; } }
      if (t.closest("[data-dv-retry]")) { dv.err = ""; dv.s = null; qzRender(); return; }
      if (t.closest("[data-dv-share]")) { dvShare(); return; }
      if ((b = t.closest("[data-qz-start]"))) { qzBegin(b.dataset.qzStart, Number(b.dataset.level) || 1); return; }
      if ((b = t.closest("[data-qz-train]"))) { qzTrain(b.dataset.qzTrain, Number(b.dataset.level) || 1); return; }
      if ((b = t.closest("[data-qz-mode]"))) { qz.mode = b.dataset.qzMode; qzRender(); return; }
      if ((b = t.closest("[data-qz-chrono]"))) { chronoStart(Number(b.dataset.qzChrono) || 2); return; }
      if ((b = t.closest("[data-qz-lv]"))) { qz.lv = Number(b.dataset.qzLv) || 1; try { localStorage.setItem("ma_qz_lv", String(qz.lv)); } catch (_) { /* facultatif */ } qzRender(); return; }
      if ((b = t.closest("[data-qz-cpick]"))) { chronoPick(Number(b.dataset.qzCpick)); return; }
      if ((b = t.closest("[data-qz-pick]"))) {
        if (qz.picked >= 0) return; const n = Number(b.dataset.qzPick), q = qz.qs[qz.i];
        if (q && q.m) { qz.sel = qz.sel || []; const at = qz.sel.indexOf(n); if (at >= 0) qz.sel.splice(at, 1); else qz.sel.push(n); qzRender(); return; }
        qz.picked = n; qz.answers[qz.i] = n; qzRender(); return;
      }
      if (t.closest("[data-qz-ok]")) { if (qz.picked >= 0 || !(qz.sel && qz.sel.length)) return; qz.answers[qz.i] = qz.sel.slice().sort((x, y) => x - y); qz.picked = 0; qzRender(); return; }
      if (t.closest("[data-qz-next]")) { if (qz.i + 1 >= qz.qs.length) { qzFinish(); } else { qz.i++; qz.picked = -1; qz.sel = []; qzRender(); } return; }
      if (t.closest("[data-qz-menu]")) { qz.state = "menu"; qz.err = ""; qzRender(); return; }
    });
    document.addEventListener("input", (e) => {
      const t = e.target; if (!t || !t.classList) return;
      if (t.classList.contains("dv-brand")) { dv.brand = ""; const mi = document.getElementById("dv-model"); if (mi) { mi.disabled = true; mi.value = ""; mi.placeholder = T("Choisis d'abord la marque"); } const u = document.getElementById("dv-sugg"); if (u) u.innerHTML = ""; dvSuggBrand(t.value); }
      else if (t.classList.contains("dv-model")) dvSugg(t.value);
    });
    document.addEventListener("submit", (e) => { const f = e.target; if (f && f.matches && f.matches("[data-dv-form]")) { e.preventDefault(); const m = f.querySelector("#dv-sugg .dv-opt"), br = f.querySelector("#dv-sugg-b .dv-opt"); if (m) dvGuess(m.dataset.dvPick); else if (br) dvSetBrand(br.dataset.dvBrand); } });
    document.addEventListener("ma:auth", () => { dv = { s: null, busy: false, err: "", msg: "", pool: null, brand: "", level: dv.level }; pm.state = "idle"; pm.rows = null; qz.state = "menu"; qz.rows = null; const n = ctx.Router.current() && ctx.Router.current().name; if (n === "plusmoins") pmEnter(); else if (n === "quizgame") qzEnter(); });
  });
})();
