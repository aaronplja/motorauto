/**
 * MOTORAUTO — Plus ou moins (#/plusmoins) : deux voitures, laquelle a la plus grande valeur ? Une série sans faute rapporte des cristaux (pmPlay, côté serveur).
 */
(function () {
  "use strict";
  const G = window.MAGameCore, K = window.MA.train, T = K.T, esc = K.esc, PAGE = "page-plusmoins";
  let C = null, s = { state: "menu", pair: null, streak: 0, best: 0, res: null, reward: 0, final: 0, busy: false, err: "", rows: null };
  const root = () => document.getElementById("plusmoins-root");
  const val = (c, k) => { const st = (c && c.stats) || {}; return !c ? ["", ""] : k === "power" ? [st.power || 0, "ch"] : k === "speed" ? [st.speed || 0, "km/h"] : k === "zero" ? [String(st.zero || 0).replace(".", ","), "s"] : [G.yearOf(c) || "", ""]; };
  const next = () => G.PM_REWARDS.find((r) => r[0] > s.streak);
  const paliers = () => K.steps(G.PM_REWARDS.map((r) => [`${r[0]} ${T("de suite")}`, r[1], s.state !== "menu" && (s.res && !s.res.ok ? s.final : s.streak) >= r[0] ? "done" : ""]));

  function answer(c, side) {
    const r = s.res, won = r && r.answer === side, v = r ? val(c, r.pair.stat) : ["?", ""], year = s.pair.stat === "year" && !r;
    return `<button type="button" class="tn-c${r ? (won ? " good" : " bad") : ""}" data-pm-pick="${side}"${r || s.busy ? " disabled" : ""}><b data-no-i18n>${esc(K.name(c))}</b>${year ? "" : `<small data-no-i18n>${esc((c && c.years) || "")}</small>`}<em data-no-i18n>${esc(v[0])}${v[1] ? `<i>${v[1]}</i>` : ""}</em></button>`;
  }
  function render() {
    const el = root(); if (!el) return;
    if (s.rows === null) { s.rows = []; K.board("pmBest", 10).then((r) => { s.rows = r; if (s.state !== "ask") render(); }).catch(() => {}); }
    const lb = K.sec("Meilleures séries", K.rows(s.rows, T("de suite")));
    K.run(PAGE, s.state !== "menu", () => { s.state = "menu"; s.pair = null; s.res = null; render(); K.top(); });
    if (s.state === "menu") {
      el.innerHTML = K.page(K.cover({ art: "plusmoins", title: "Plus ou moins", nums: [[String(s.best), "", "ton record"], [String(G.PM_REWARDS[G.PM_REWARDS.length - 1][1]), "", "cristaux à gagner"], [String(G.PM_DAILY_CAP), "", "maximum par jour"]], text: T("Deux voitures s'affichent. Touche celle qui a la plus grande valeur : une erreur arrête la série."), act: C.user ? K.go("data-pm-start", "Jouer", s.busy) : "" })
        + (C.user ? "" : K.login("jouer à Plus ou moins")) + (s.err ? `<p class="tn-err" role="alert">${esc(s.err)}</p>` : "") + K.sec("Ce que ta série rapporte", paliers()) + lb);
      return;
    }
    const a = K.car(s.pair.a), b = K.car(s.pair.b), r = s.res, n = next(), over = s.state === "over", cls = (x) => (r ? (r.answer === x ? "win" : "lose") : ""), can = !r && !s.busy;
    el.innerHTML = K.page(K.duo({ a, b, attr: can ? ['data-pm-pick="a"', 'data-pm-pick="b"'] : null, cls: [cls("a"), cls("b")], badge: `<b>${over ? s.final : s.streak}</b><small>${T("Série")}</small>` })
      + `<section class="tn-pm"><h1 class="fv-title">${over ? T("Série terminée") : T(G.PM_STATS[s.pair.stat].q)}</h1><div class="tn-two">${answer(a, "a")}${answer(b, "b")}</div>
        <p class="tn-say ${r ? (r.ok ? "ok" : "ko") : ""}" role="status">${over ? `${T("Raté.")} ${T("Ton record")} : <b>${s.best}</b>` : r ? (s.reward ? `${T("Bonne réponse !")} +${K.dust(s.reward, 15)}` : T("Bonne réponse !")) : n ? `${T("Prochain palier")} : <b>${n[0]}</b> ${T("de suite")}, ${K.dust(n[1], 15)}` : `${T("Ton record")} : <b>${s.best}</b>`}</p>
        ${over ? K.go("data-pm-start", "Rejouer") : `<div class="pj-bar" aria-hidden="true"><u style="width:${n ? Math.round(100 * s.streak / n[0]) : 100}%"></u></div>`}</section>` + (over ? lb : ""), "play");
  }
  async function start() {
    if (s.busy) return; s.busy = true; s.err = "";
    try { const r = await window.MAGameAPI.call("pmPlay", { action: "start" }); Object.assign(s, { pair: r.next, streak: 0, best: Number(r.best) || s.best, res: null, reward: 0, state: r.next ? "ask" : "menu" }); } catch (e) { s.err = e.message; s.state = "menu"; }
    s.busy = false; render(); K.top();
  }
  async function pick(side) {
    if (s.busy || s.state !== "ask" || s.res) return; s.busy = true;
    try {
      const r = await window.MAGameAPI.call("pmPlay", { action: "answer", pick: side }); if (s.state !== "ask") { s.busy = false; return; }
      s.res = r.result; s.best = r.best; s.reward = r.reward || 0; s.busy = false; K.applyDoc(r);
      if (r.result.ok) { s.streak = r.streak; render(); setTimeout(() => { if (s.state !== "ask" || !s.res) return; s.pair = r.next; s.res = null; s.reward = 0; render(); }, 1500); return; }
      s.final = s.streak; s.state = "over"; s.rows = null;
    } catch (e) { s.err = e.message; s.state = "menu"; }
    s.busy = false; render();
  }
  async function enter() {
    s.err = ""; s.rows = null; if (s.state !== "ask" || !s.pair) s.state = "menu";
    const g = await K.stats(); if (g) s.best = Number(g.pmBest) || 0; render();
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx; ctx.Router.register("plusmoins", { enter });
    document.addEventListener("click", (e) => { const t = e.target, b = t.closest("[data-pm-pick]"); if (b) pick(b.dataset.pmPick); else if (t.closest("[data-pm-start]")) start(); });
    document.addEventListener("ma:auth", () => { s.state = "menu"; s.rows = null; s.best = 0; if (ctx.Router.is("plusmoins")) enter(); });
  });
})();
