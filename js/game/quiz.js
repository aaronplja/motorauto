/**
 * MOTORAUTO — Quiz (#/quiz) : six façons de jouer, un seul écran de question.
 *   Catégories  dix questions tirées et corrigées par le serveur (quizSubmit) ; Vrai ou faux et L'intrus suivent la même règle ;
 *   Chrono      60 secondes, une erreur coûte du temps (chronoStart, chronoSubmit) ;
 *   Survie      trois vies, de moins en moins de temps (survivalStart, survivalSubmit) ;
 *   Libre       questions construites ici, sans récompense, avec la correction détaillée.
 * window.MA.quiz : addWrong, wrongs, saveWrongs (questions ratées, gardées sur l'appareil) et playList (js/game/quiz-plus.js : mes erreurs, questions des pilotes).
 * « Devine la voiture » (#/quiz/devine) a son fichier : js/game/devine.js.
 */
(function () {
  "use strict";
  const G = window.MAGameCore, K = window.MA.train, T = K.T, esc = K.esc, PAGE = "page-quizgame";
  const ls = { get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* facultatif */ } } };
  let C = null, timer = 0, run = null, tick = 0;   // run : la partie en cours ; tick : numéro de partie, pour ignorer les réponses arrivées après coup
  const M = { mode: "quiz", lv: Math.min(4, Math.max(1, Number(ls.get("ma_qz_lv", 1)) || 1)), best: {}, chrono: {}, month: 0, rows: null, week: {}, busy: false, err: "" };
  const lang = () => (window.MAI18n ? window.MAI18n.lang() : "fr"), root = () => document.getElementById("quizgame-root"), LV = [1, 2, 3, 4], CATS = () => Object.keys(G.QCATS).filter((k) => !G.QSPECIAL[k]);
  const MODES = [["quiz", "Catégories", "books", "Dix questions sur le thème de ton choix."], ["chrono", "Chrono", "stopwatch", "Soixante secondes, le plus de bonnes réponses possible."], ["surv", "Survie", "heart_o", "Trois vies, et de moins en moins de temps pour répondre."], ["intrus", "L'intrus", "eye", "Quatre voitures, une seule n'a pas sa place."], ["vf", "Vrai ou faux", "check_c", "Dix affirmations : vraies ou fausses ?"], ["train", "Libre", "book_o", "Sans récompense, avec la correction après chaque réponse."]];
  const ICON = { brands: "shield", history: "clock", engines: "gear", motorsport: "flag", countries: "globe", circuits: "road", numbers: "chart", trivia: "star_o", japan: "pin", rally: "mountain", ev: "bolt", f1: "flag", france: "globe", italie: "globe", allemagne: "globe", usa: "globe", young: "hourglass", pilotes: "pilot", design: "palette", tech: "wrench", lemans: "trophy", pop: "masks", sigles: "tag" };

  // ------------------------------------------------------------------ questions ratées (gardées sur l'appareil)
  const key = (n) => "ma_" + n + "_" + (C && C.user ? C.user.uid : "anon"), wrongs = () => ls.get(key("wrongs"), []), saveWrongs = (l) => ls.set(key("wrongs"), l.slice(-120));
  function addWrong(q) { const l = wrongs(); if (l.some((x) => x.q === q.q)) return; l.push({ q: q.q, o: q.o.slice(), a: q.m ? q.m.slice() : Array.isArray(q.a) ? q.a.slice() : [q.a], t: Date.now() }); saveWrongs(l); }

  // ------------------------------------------------------------------ fabrication des questions
  const pool = () => (C.cars || []).map((c) => ({ id: c.id, power: Number(c.stats && c.stats.power) || 0, speed: Number(c.stats && c.stats.speed) || 0, zero: Number(c.stats && c.stats.zero) || 0, name: K.name(c), brand: c.brand || "", category: c.category || "", year: G.yearOf(c) }));
  /** questions reçues du serveur : textes mis dans la langue du site (le serveur les construit en français) */
  const tr = (qs) => (lang() === "fr" ? qs : qs.map((q) => Object.assign({}, q, { q: T(q.q), o: q.o.map((o) => T(o)) })));
  const opt = () => ({ t: T, lang: lang() }), has = (r) => r && Array.isArray(r.qs) && r.qs.length;
  const seed = () => { const a = new Uint32Array(2); (window.crypto || window.msCrypto).getRandomValues(a); return a[0].toString(36) + a[1].toString(36); };
  async function build(sd, cat, level) { try { await G.ensureBank(); } catch (_) { /* banque indisponible : questions du catalogue seules */ } return G.quizBuild(sd, cat, level, pool(), opt()); }
  const right = (q, a) => (q.m ? Array.isArray(a) && a.length === q.m.length && q.m.every((x) => a.includes(x)) : a === q.a);

  // ------------------------------------------------------------------ menu
  function menu(el) {
    const m = MODES.find((x) => x[0] === M.mode) || MODES[0], k = m[0], cats = CATS(), at = (c, l) => M.best[c + "_" + l], full = (l) => cats.filter((c) => at(c, l) === G.QUIZ_N).length, surv = ls.get(key("survbest"), {});
    if (M.rows === null) { M.rows = []; K.board(G.quizField(Date.now()), 10).then((r) => { M.rows = r; if (!run) render(); }).catch(() => {}); }
    if (k === "chrono" && !M.week[M.lv]) { const l = M.lv; M.week[l] = []; K.board(G.chronoField(Date.now(), l), 10).then((r) => { M.week[l] = r; if (!run) render(); }).catch(() => {}); }
    const info = (l) => (k === "quiz" ? `${full(l)} / ${cats.length}` : k === "train" ? "∞" : k === "chrono" ? (M.chrono[l] || "–") : k === "surv" ? (surv[l] || "–") : at(k, l) === undefined ? "–" : `${at(k, l)} / ${G.QUIZ_N}`);
    const gain = { quiz: `${G.QUIZ_REWARD} ${T("cristaux par bonne réponse")}`, intrus: `${G.QUIZ_REWARD} ${T("cristaux par bonne réponse")}`, vf: `1 ${T("cristal par bonne réponse")}`, chrono: `${G.CHRONO.reward} ${T("cristaux par bonne réponse")}`, surv: `${G.SURVIVAL.reward} ${T("cristal par bonne réponse")}`, train: "" }[k];
    const grid = `<div class="tn-cats">${cats.map((c) => { const b = at(c, M.lv); return `<button type="button" class="tn-cat${b === G.QUIZ_N && k === "quiz" ? " full" : ""}" data-qz-cat="${c}"${M.busy ? " disabled" : ""}><i>${K.icon(ICON[c] || "star_o")}</i><b>${T(G.QCATS[c])}</b>${k === "train" ? "" : `<span class="pj-bar"><u style="width:${10 * (b || 0)}%"></u></span><small data-no-i18n>${b === undefined ? "–" : b} / ${G.QUIZ_N}</small>`}</button>`; }).join("")}</div>`;
    const board = k === "chrono" ? K.sec("Classement de la semaine", K.rows(M.week[M.lv] || [], T("bonnes réponses")), { side: T(G.QLEVELS[M.lv]), note: T("Le classement repart à zéro chaque semaine (lundi).") }) : K.sec("Classement des quiz", K.rows(M.rows || [], T("pts")), { side: G.monthLabel(G.monthKey(Date.now())), note: T("Une bonne réponse vaut 1 point. Le classement repart de zéro chaque mois.") });
    el.innerHTML = K.page(K.cover({ art: "quiz", title: "Quiz", nums: [[String(LV.reduce((s, l) => s + full(l), 0)), "/ " + cats.length * LV.length, "sans faute"], [String(M.month), "", "points du mois"], [String(wrongs().length), "", "erreurs à revoir"]] })
      + (C.user ? K.sec("Choisis ton jeu", `<div class="tn-md" role="group" aria-label="${T("Choisis ton jeu")}">${MODES.map((x) => `<button type="button" data-qz-mode="${x[0]}" class="${x[0] === k ? "on" : ""}" aria-pressed="${x[0] === k}"><i>${K.icon(x[2])}</i><b>${T(x[1])}</b></button>`).join("")}</div>`, { note: `${T(m[3])}${gain ? ` <b>${gain}.</b>` : ""}` })
        + (M.err ? `<p class="tn-err" role="alert">${esc(M.err)}</p>` : "")
        + K.sec("Difficulté", K.levels(LV.map((l) => [l, G.QLEVELS[l], info(l)]), M.lv, "data-qz-lv") + (k === "quiz" || k === "train" ? "" : K.go("data-qz-go", "Jouer", M.busy)))
        + (k === "quiz" || k === "train" ? K.sec("Choisis une catégorie", grid) : "") : K.login("jouer au quiz"))
      + (C.user ? K.sec("Pour aller plus loin", K.links([{ attr: 'data-qz-x="review"', icon: "refresh", t: "Mes erreurs", s: "Rejoue les questions que tu as ratées.", n: wrongs().length || "" }, { attr: 'data-qz-x="communityPlay"', icon: "people", t: "Questions des pilotes", s: "Dix questions écrites par la communauté." }, { attr: 'data-qz-x="propose"', icon: "pencil", t: "Proposer une question", s: "Elle est relue avant d'être publiée." }])) : "")
      + (k === "train" ? "" : board));
  }

  // ------------------------------------------------------------------ parties
  const stop = () => { clearInterval(timer); timer = 0; };
  function quit() { stop(); tick++; run = null; render(); K.top(); }
  function open(r) { stop(); tick++; run = Object.assign({ i: 0, answers: [], marks: [], sel: [], picked: false, state: "play", id: tick }, r); M.busy = false; render(); K.top(); }
  async function begin(fn) { if (M.busy) return; M.busy = true; M.err = ""; if (!run) render(); const t = ++tick; try { const r = await fn(); if (t !== tick && run) return; if (!r.qs || !r.qs.length) throw new Error(T("Pas assez de questions pour cette catégorie.")); open(r); } catch (e) { run = null; M.err = (e && e.message) || T("Impossible de préparer le quiz."); M.busy = false; render(); } }
  /** partie notée : le serveur tire les questions et garde la clé de correction ; un serveur plus ancien rejoue la graine envoyée à la fin */
  const graded = (cat, level) => begin(async () => {
    let r = null; try { r = await window.MAGameAPI.call("quizSubmit", { op: "start", cat, level, lang: lang() }); } catch (e) { if (!e || e.code !== "invalid-argument") throw e; }
    if (has(r)) return { kind: "graded", cat, level, seed: r.seed, qs: tr(r.qs) }; const sd = seed(); return { kind: "graded", cat, level, seed: sd, qs: await build(sd, cat, level) };
  });
  const free = (cat, level) => begin(async () => ({ kind: "free", cat, level, qs: await build(seed(), cat, level) }));
  const chrono = (level) => begin(async () => { const r = await window.MAGameAPI.call("chronoStart", { level, lang: lang() }), qs = has(r) ? tr(r.qs) : G.chronoQuestions(r.seed, r.level, pool(), opt()); setTimeout(() => clock(), 0); return { kind: "chrono", level: r.level || level, qs, ok: 0, end: Date.now() + G.CHRONO.secs * 1000 }; });
  const survival = (level) => begin(async () => { const r = await window.MAGameAPI.call("survivalStart", { level, lang: lang() }), qs = has(r) ? tr(r.qs) : G.survivalQuestions(r.seed, r.level || level, pool(), opt()); setTimeout(() => life(), 0); return { kind: "surv", level: r.level || level, qs, ok: 0, lives: G.SURVIVAL.lives, end: Date.now() + G.survivalSecs(0) * 1000 }; });
  /** liste de questions { q, o, a: [indices] } sans récompense ; h : { right, wrong, text } */
  function playList(title, list, h) { open({ kind: "list", title, h: h || {}, qs: list.map((q) => { const o = q.o.map((_, i) => i); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return { q: q.q, o: o.map((i) => q.o[i]), src: q, m: q.a.length > 1 ? o.map((i, n) => (q.a.includes(i) ? n : -1)).filter((n) => n >= 0) : null, a: o.indexOf(q.a[0]) }; }) }); }

  const left = () => Math.max(0, (run.end - Date.now()) / 1000);
  function secs(f) { stop(); timer = setInterval(() => { if (!run || !run.end) { stop(); return; } const v = left(), b = document.querySelector("#tn-badge b"); if (b) b.textContent = Math.ceil(v); if (v <= 0) { stop(); f(); } }, 150); }
  const clock = () => secs(() => finish()), life = () => secs(() => hit(-1));
  /** réponse en chrono et en survie : elle compte tout de suite */
  function hit(n) {
    const r = run, q = r.qs[r.i]; if (!q || r.picked) return; const ok = n === q.a; r.answers.push(n); if (!ok) addWrong(q);
    if (r.kind === "chrono") { if (ok) r.ok++; else r.end -= G.CHRONO.penalty * 1000; r.flash = ok ? "ok" : "ko"; r.i++; if (left() <= 0 || !r.qs[r.i]) { finish(); return; } render(); return; }
    stop(); if (ok) r.ok++; else r.lives--; r.picked = true; r.choice = n; render(); const id = r.id;
    setTimeout(() => { if (!run || run.id !== id) return; r.i++; r.picked = false; if (r.lives <= 0 || !r.qs[r.i]) { finish(); return; } r.end = Date.now() + G.survivalSecs(r.ok) * 1000; render(); life(); }, ok ? 450 : 1300);
  }
  function choose(n) {
    const r = run; if (!r || r.state !== "play" || r.picked) return; const q = r.qs[r.i]; if (r.kind === "chrono" || r.kind === "surv") { hit(n); return; }
    if (q.m) { const at = r.sel.indexOf(n); if (at >= 0) r.sel.splice(at, 1); else r.sel.push(n); render(); return; } settle(n);
  }
  function settle(a) { const r = run, q = r.qs[r.i], ok = right(q, a); r.answers[r.i] = a; r.choice = a; r.picked = true; r.marks[r.i] = ok; if (r.kind === "list") { const f = ok ? r.h.right : r.h.wrong; if (f) f(q.src); } else if (!ok) addWrong(q); render(); const b = root().querySelector("[data-qz-next]"); if (b) b.focus({ preventScroll: true }); }
  function next() { const r = run; if (!r || !r.picked) return; if (r.i + 1 >= r.qs.length) { finish(); return; } r.i++; r.picked = false; r.sel = []; render(); K.top(); }
  async function finish() {
    const r = run, id = r.id; stop(); if (r.state !== "play") return;
    if (r.kind === "free" || r.kind === "list") { r.state = "end"; r.res = { score: r.marks.filter(Boolean).length, total: r.qs.length }; render(); K.top(); return; }
    r.state = "wait"; render();
    try {
      const o = await window.MAGameAPI.call(r.kind === "chrono" ? "chronoSubmit" : r.kind === "surv" ? "survivalSubmit" : "quizSubmit", r.kind === "graded" ? { seed: r.seed, cat: r.cat, level: r.level, answers: r.answers } : { answers: r.answers }); K.applyDoc(o);
      if (r.kind === "graded") { M.best[r.cat + "_" + r.level] = o.best; if (o.month) M.month = o.month; M.rows = null; if (window.MAGame) window.MAGame.invalidate(); } else if (r.kind === "chrono") { M.chrono[r.level] = o.best; M.week = {}; } else { const b = ls.get(key("survbest"), {}); b[r.level] = Math.max(b[r.level] || 0, o.best || o.score); ls.set(key("survbest"), b); }
      if (!run || run.id !== id) return; r.state = "end"; r.res = o; render(); K.top();
    } catch (e) { if (!run || run.id !== id) return; run = null; M.err = e.message; render(); }
  }

  // ------------------------------------------------------------------ écrans
  /** correction détaillée (Libre) : la bonne réponse et les chiffres des fiches */
  function explain(q) {
    const link = (id, t) => (id ? `<a href="#/voiture/${encodeURIComponent(id)}">${esc(t)}</a>` : esc(t)), good = q.m ? q.m.map((i) => q.o[i]).join(" · ") : q.o[q.a];
    return `<div class="tn-ex" role="status"><b>${T("Bonne réponse")} : ${esc(good)}</b>${q.ex ? `<ul>${q.o.map((o, i) => `<li class="${i === q.a ? "good" : ""}">${link(q.ids && q.ids[i], o)}<small>${esc(q.ex[i] || "")}</small></li>`).join("")}</ul>` : q.note ? `<p>${q.ids && q.ids[0] ? link(q.ids[0], q.note) : esc(q.note)}</p>` : ""}</div>`;
  }
  function play(el) {
    const r = run, q = r.qs[r.i], done = r.picked, live = r.kind === "chrono" || r.kind === "surv", got = (i) => (q.m ? r.sel.includes(i) : i === r.choice), ok = (i) => (q.m ? q.m.includes(i) : i === q.a);
    const cls = (i) => (!done ? (q.m && got(i) ? "sel" : "") : ok(i) ? (q.m && !got(i) ? "miss" : "good") : got(i) ? "bad" : "");
    const hearts = r.kind === "surv" ? `<span class="tn-hp" aria-label="${r.lives} ${T("vies")}">${Array.from({ length: G.SURVIVAL.lives }, (_, i) => `<i class="${i < r.lives ? "on" : ""}">${K.icon("heart_o")}</i>`).join("")}</span>` : "";
    const kick = r.kind === "list" ? esc(r.title) : r.kind === "chrono" ? `${T("Chrono")} · ${T(G.QLEVELS[r.level])} · ${r.ok} ${T("bonnes réponses")}` : r.kind === "surv" ? `${hearts}<span>${r.ok} ${T("bonnes réponses")}</span>` : `${T(G.QCATS[r.cat])} · ${T(G.QLEVELS[r.level])}`;
    const after = live ? "" : `${q.m && !done ? K.go("data-qz-ok", "Valider", !r.sel.length) : ""}${done && r.kind === "free" ? explain(q) : ""}${done ? K.go("data-qz-next", r.i + 1 >= r.qs.length ? "Voir mon résultat" : "Question suivante") : ""}`;
    el.innerHTML = K.page(K.ask({ kicker: kick, q: q.q, total: live ? 0 : r.qs.length, marks: r.marks, badge: live ? `<b class="${r.flash || ""}">${Math.ceil(left())}</b><small>${T("secondes")}</small>` : `<b>${r.i + 1}</b><small>/ ${r.qs.length}</small>`, multi: !!q.m, off: done, attr: "data-qz-pick", opts: q.o.map((o, i) => [o, cls(i), got(i)]), after }), "play"); r.flash = "";
  }
  function over(el) {
    const r = run, o = r.res, live = r.kind === "chrono" || r.kind === "surv", share = o.total ? o.score / o.total : 0, again = `<button type="button" class="cta-btn fill-btn" data-qz-again>${T("Rejouer")}</button>`, menu = `<button type="button" class="cta-btn btn-ghost" data-qz-menu>${T("Autre quiz")}</button>`;
    const title = live ? (o.record || (o.best === o.score && o.score) ? T("Nouveau record !") : T("bonnes réponses")) : share === 1 ? T("Sans faute, bravo !") : share >= .7 ? T("Très bien joué !") : share >= .4 ? T("Pas mal, tu peux faire mieux.") : T("Courage, la prochaine sera la bonne.");
    const nums = r.kind === "graded" ? [[String(o.best), "/ " + o.total, "ton record"], ["+" + (o.reward || 0), "", "cristaux"], [String(o.month || M.month), "", "points du mois"]] : r.kind === "chrono" ? [[String(o.best), "", "ton record"], [String(o.weekBest || o.score), "", "cette semaine"], ["+" + (o.reward || 0), "", "cristaux"]] : r.kind === "surv" ? [[String(o.best || o.score), "", "ton record"], ["+" + (o.reward || 0), "", "cristaux"]] : [];
    el.innerHTML = K.page(K.end({ big: o.score, of: live ? 0 : o.total, title, marks: live ? [] : r.marks, nums, text: r.kind === "list" ? esc(r.h.text ? r.h.text() : "") : r.kind === "free" ? T("Partie libre : aucune récompense.") : live && !o.reward && o.score ? T("Plafond de cristaux du jour atteint.") : "", acts: (r.kind === "list" ? "" : again) + menu, after: r.kind === "graded" ? K.sec("Classement des quiz", K.rows(M.rows || [], T("pts"))) : "" }), "play");
    if (M.rows === null) { M.rows = []; K.board(G.quizField(Date.now()), 10).then((l) => { M.rows = l; if (run === r) over(el); }).catch(() => {}); }
  }
  function render() {
    const el = root(); if (!el || M.mode === "devine") return; K.run(PAGE, !!run, quit);
    if (!run) menu(el); else if (run.state === "wait") el.innerHTML = K.page(`<section class="tn-q"><div class="tn-top"><div class="tn-band"><div class="tn-pn end"><h2>${T("Correction par le serveur…")}</h2></div></div></div></section>`, "play"); else if (run.state === "end") over(el); else play(el);
  }
  const again = () => { const r = run; if (!r) return; if (r.kind === "free") free(r.cat, r.level); else if (r.kind === "chrono") chrono(r.level); else if (r.kind === "surv") survival(r.level); else graded(r.cat, r.level); };

  async function enter(p) {
    const rt = p ? { params: p } : C.Router.current(), md = rt && rt.params && rt.params.mode, h = document.querySelector("#" + PAGE + " .page-title"), was = M.mode; if (h) h.textContent = T(md === "devine" ? "Devine la voiture" : "Quiz");
    if (md === "devine") { stop(); run = null; M.mode = "devine"; window.MA.devine.enter(root()); return; }
    M.mode = md === "vraifaux" ? "vf" : was === "devine" ? "quiz" : was; M.err = ""; M.rows = null; M.week = {}; M.busy = false; if (run && (run.kind === "chrono" || run.kind === "surv" || run.state !== "play")) { stop(); run = null; }
    const g = await K.stats(); if (C.Router.current().name !== "quizgame" || M.mode === "devine") return;
    M.best = (g && g.quizBest) || {}; M.chrono = (g && g.chronoBest) || {}; M.month = Number(g && g[G.quizField(Date.now())]) || 0; render();
  }
  window.MA.quiz = { addWrong, wrongs, saveWrongs, playList };
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx; ctx.Router.register("quizgame", { enter });
    document.addEventListener("click", (e) => {
      const t = e.target.closest && e.target.closest("#quizgame-root button"); if (!t) return; const d = t.dataset;
      if (d.qzMode) { M.mode = d.qzMode; M.err = ""; render(); }
      else if (d.qzLv) { M.lv = Number(d.qzLv) || 1; ls.set("ma_qz_lv", M.lv); render(); }
      else if (d.qzCat) (M.mode === "train" ? free : graded)(d.qzCat, M.lv);
      else if ("qzGo" in d) { if (M.mode === "chrono") chrono(M.lv); else if (M.mode === "surv") survival(M.lv); else graded(M.mode, M.lv); }
      else if (d.qzPick) choose(Number(d.qzPick));
      else if ("qzOk" in d) { if (run && run.sel.length && !run.picked) settle(run.sel.slice().sort((x, y) => x - y)); }
      else if ("qzNext" in d) next(); else if ("qzAgain" in d) again(); else if ("qzMenu" in d) quit();
      else if (d.qzX) { const f = () => { if (window.MAQuizPlus) window.MAQuizPlus[d.qzX](); }; if (window.MAQuizPlus || !window.MALazy) f(); else window.MALazy.load("quiz").then(f); }
    });
    document.addEventListener("ma:route", (e) => { if (e.detail.name !== "quizgame" && run && (run.kind === "chrono" || run.kind === "surv")) { stop(); run = null; } });
    document.addEventListener("ma:auth", () => { stop(); run = null; M.rows = null; M.best = {}; if (ctx.Router.current() && ctx.Router.current().name === "quizgame") enter(); });
  });
})();
