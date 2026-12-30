/**
 * MOTORAUTO — Entraînement : les pièces communes à tous les jeux (js/game/plusmoins.js, quiz.js, quiz-plus.js, devine.js, duel.js, card-battle.js).
 * Même construction partout, celle des fiches du site : une couverture qui finit en courbe, le titre, trois tuiles de chiffres, les réglages, le bouton « Jouer », puis le reste.
 *   window.MA.train
 *     cover(o)   haut de page : { art | src, blur, title, own, nums: [[valeur, unité, libellé]], text, act }
 *     duo(o)     deux voitures face à face : { a, b (voitures), attr: [attributs du bouton a, b], badge, cls: [classe a, classe b] }
 *     levels(l, cur, attr)   difficultés : l = [[clé, libellé, détail, terminé]]
 *     sec(titre, balisage, { side, note, cls })   une partie de la page
 *     ask(o)     écran de question : { kicker, q, badge, marks (résultats), total, multi, opts: [[texte, classe, coché]], attr, off, after }
 *     end(o)     écran de fin : { big, of, title, nums, marks, acts, after }
 *     steps(l)   paliers : [[libellé, cristaux, état]]
 *     board(champ, n) / rows(lignes, unité)   classements des compteurs de jeu (gstats)
 *     car(id), name(car), stats(), dust(n), login(quoi), run(page, oui, retour)
 */
(function () {
  "use strict";
  let C = null, variants = null, backFn = null;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), esc = (s) => window.MA.esc(s);
  const art = (k) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && A[k] ? A[k]() : ""; };
  const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${window.MAEmoji ? window.MAEmoji.icon(n) : ""}</svg>`;
  const dust = (n, px) => `${window.MA.dustIcon(px || 14)} <b>${n}</b>`;
  const photo = (c) => (c ? C.safeUrl(c.image || "") || "" : "");

  // ------------------------------------------------------------------ mise en page
  const nums = (l) => (l && l.length ? `<div class="fv-nums n${l.length}">${l.map((x) => `<div class="fv-num"><b data-no-i18n>${x[0]}${x[1] ? `<i>${x[1]}</i>` : ""}</b><small>${T(x[2])}</small></div>`).join("")}</div>` : "");
  function cover(o) {
    const pic = o.src ? `<img class="${o.blur ? "blur" : ""}" src="${esc(o.src)}" alt="${esc(o.alt || "")}" decoding="async" draggable="false" data-fallback="car">` : `<div class="fv-art">${art(o.art)}</div>`;
    return `<section class="fv-hero"><div class="fv-cover"><div class="fv-photo">${pic}</div></div><header class="fv-head">${o.lead ? `<p class="fv-brand">${o.lead}</p>` : ""}<h2 class="fv-title${String(o.title).length > 26 ? " long" : ""}"${o.own ? " data-no-i18n" : ""}>${o.own ? esc(o.title) : T(o.title)}</h2>${nums(o.nums)}${o.text ? `<p class="tn-tx">${o.text}</p>` : ""}${o.act || ""}</header></section>`;
  }
  function duo(o) {
    const one = (c, i) => { const s = photo(c), a = (o.attr && o.attr[i]) || ""; return `<${a ? `button type="button" ${a}` : "span"} class="tn-ph ${(o.cls && o.cls[i]) || ""}" aria-label="${esc(name(c))}"><img src="${esc(s || window.MA.FALLBACK_CAR)}" alt="" decoding="async" draggable="false" data-fallback="car"></${a ? "button" : "span"}>`; };
    return `<div class="tn-duo"><div class="tn-band"><div class="tn-pair">${one(o.a, 0)}${one(o.b, 1)}</div></div>${o.badge ? `<span class="tn-badge">${o.badge}</span>` : ""}</div>`;
  }
  const levels = (l, cur, attr) => `<div class="tn-lv" role="group" aria-label="${T("Difficulté")}">${l.map((x, i) => `<button type="button" ${attr}="${x[0]}" class="${String(x[0]) === String(cur) ? "on" : ""}${x[3] ? " done" : ""}" aria-pressed="${String(x[0]) === String(cur)}"><span class="tn-g" aria-hidden="true">${l.map((_, k) => `<i${k <= i ? ' class="f"' : ""}></i>`).join("")}</span><b>${T(x[1])}</b><small>${x[2]}</small></button>`).join("")}</div>`;
  const sec = (t, html, o) => (html ? `<section class="tn-s${o && o.cls ? " " + o.cls : ""}">${t ? `<header><h2>${T(t)}</h2>${o && o.side ? `<span>${o.side}</span>` : ""}</header>` : ""}${html}${o && o.note ? `<p class="tn-n">${o.note}</p>` : ""}</section>` : "");
  const go = (attr, label, off) => `<button type="button" class="cta-btn fill-btn tn-go" ${attr}${off ? " disabled" : ""}>${T(label || "Jouer")}</button>`;
  const steps = (l) => `<ol class="tn-st">${l.map((x) => `<li class="${x[2] || ""}"><b>${dust(x[1], 15)}</b><i aria-hidden="true"></i><small>${x[0]}</small></li>`).join("")}</ol>`;
  const links = (l) => `<div class="tn-l">${l.map((x) => `<${x.href ? `a href="${x.href}"` : `button type="button" ${x.attr}`} class="tn-r"><i>${icon(x.icon)}</i><span><b>${T(x.t)}</b><small>${T(x.s)}</small></span>${x.n ? `<em>${x.n}</em>` : ""}</${x.href ? "a" : "button"}>`).join("")}</div>`;

  // ------------------------------------------------------------------ question et fin de partie
  const track = (m, total) => (total ? `<span class="tn-tr" aria-hidden="true">${Array.from({ length: total }, (_, i) => `<i class="${m[i] === undefined ? (i === m.length ? "now" : "") : m[i] ? "ok" : "ko"}"></i>`).join("")}</span>` : "");
  function ask(o) {
    const n = String(o.q).length;
    return `<section class="tn-q"><div class="tn-top"><div class="tn-band"><div class="tn-pn">${track(o.marks || [], o.total)}<p>${o.kicker}</p><h2 class="${n > 130 ? "xl" : n > 70 ? "l" : ""}">${esc(o.q)}</h2></div></div><span class="tn-badge" id="tn-badge">${o.badge}</span></div>
      ${o.multi ? `<p class="tn-m">${T("Plusieurs réponses possibles : coche-les toutes, puis valide.")}</p>` : ""}
      <div class="tn-as${o.opts.length === 2 ? " two" : ""}">${o.opts.map((x, i) => `<button type="button" class="tn-a${x[1] ? " " + x[1] : ""}" ${o.attr}="${x[3] === undefined ? i : x[3]}"${o.multi ? ` role="checkbox" aria-checked="${!!x[2]}"` : ""}${o.off ? " disabled" : ""}><i aria-hidden="true">${/good|miss/.test(x[1]) ? "✓" : /bad/.test(x[1]) ? "✕" : o.multi && x[2] ? "✓" : "ABCDEF"[i]}</i><span>${esc(x[0])}</span></button>`).join("")}</div>${o.after || ""}</section>`;
  }
  function end(o) {
    return `<section class="tn-q"><div class="tn-top"><div class="tn-band"><div class="tn-pn end">${track(o.marks || [], (o.marks || []).length)}<b class="tn-big" data-no-i18n>${o.big}${o.of ? `<i>/ ${o.of}</i>` : ""}</b><h2>${o.title}</h2></div></div></div>${nums(o.nums)}${o.text ? `<p class="tn-tx">${o.text}</p>` : ""}<div class="tn-acts">${o.acts}</div></section>${o.after || ""}`;
  }
  /** pendant une partie, la flèche « Retour » revient au menu du jeu au lieu de quitter la page */
  function run(page, on, back) { const p = document.getElementById(page); if (p) p.classList.toggle("tn-on", !!on); backFn = on ? { page, back } : null; }
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest(".hd-back"); if (!b || !backFn || !b.closest("#" + backFn.page)) return; e.preventDefault(); e.stopPropagation(); const f = backFn.back; backFn = null; f(); }, true);
  const top = () => window.scrollTo({ top: 0, behavior: "auto" });

  // ------------------------------------------------------------------ données
  /** une voiture, ou un modèle séparé d'une fiche multi-modèles (identifiant « fiche~n », cf. js/catalogue/car-variants.js) */
  function car(id) {
    const k = String(id).split("~"), b = (C.carsById && C.carsById.get(k[0])) || null; if (!b || k.length < 2) return b;
    if (!variants || !variants.size) variants = new Map((window.MA_VARIANTS || []).map((v) => [v[0], v]));
    const v = variants.get(String(id)); return v ? Object.assign({}, b, { id: String(id), model: v[2], stats: { power: v[3], speed: v[4], zero: v[5] } }) : b;
  }
  const name = (c) => { if (!c) return ""; const b = String(c.brand || ""), m = String(c.model || ""); return (b && m.toLowerCase().indexOf(b.toLowerCase() + " ") === 0 ? m : b + " " + m).trim(); };   // « Nissan » + « Nissan Skyline » : la marque une seule fois
  const stats = async () => { if (!C.user) return null; try { const s = await C.db.collection("gstats").doc(C.user.uid).get(); return s.exists ? s.data() : null; } catch (_) { return null; } };
  async function board(field, n) {
    try {
      const snap = await C.db.collection("gstats").orderBy(field, "desc").limit(n || 10).get(), all = await window.MAGame.loadAll().catch(() => ({})), users = all.users || new Map();
      return snap.docs.map((d) => ({ uid: d.id, v: Number(d.data()[field]) || 0, name: (users.get(d.id) || {}).username || T("Pilote"), avatar: (users.get(d.id) || {}).avatar })).filter((r) => r.v > 0);
    } catch (_) { return []; }
  }
  const rows = (l, unit) => window.MA.rank(l.map((r) => ({ img: C.avatarImg(r.avatar || "", "rk-av"), name: esc(r.name), sub: "", val: r.v, unit, attr: `href="#/pilote/${encodeURIComponent(r.uid)}"`, me: !!(C.user && C.user.uid === r.uid) })), { empty: "Personne n'est encore classé. Sois le premier !" });
  const login = (what) => `<div class="tn-s"><div class="empty-note">${T("Connecte-toi pour")} ${T(what)}.<br><button type="button" class="cta-btn fill-btn mt" data-action="open-auth">${T("Me connecter")}</button></div></div>`;
  const applyDoc = (r) => { if (r && r.doc && window.MACards) { window.MACards.applyDoc(r.doc); document.dispatchEvent(new CustomEvent("ma:cards")); } };
  const page = (html, cls) => `<div class="fv fv-m tn${cls ? " " + cls : ""}">${html}</div>`;

  // ------------------------------------------------------------------ accueil d'Entraînement (#/jouer/minijeux)
  const seen = () => window.MAGameCore.dayKey();
  /** ce qui reste à faire aujourd'hui, puis tous les jeux, chacun avec le record du pilote */
  function hub(root, tile) {
    const draw = (g, d) => {
      const day = seen(), bt = (d && d.bt) || {}, dv = !!(g && g.devLv && g.devLv.day === day && Object.keys(g.devLv).some((k) => k !== "day" && g.devLv[k] && g.devLv[k].done)), bd = !!(d && d.bdDay === day), qn = g && g.quizBest ? Object.keys(g.quizBest).filter((k) => !/^(vf|intrus)_/.test(k) && g.quizBest[k] === window.MAGameCore.QUIZ_N).length : 0;
      const rec = (v, a, b) => (v ? `${T(a)} : ${v}` : T(b)), todo = (x) => (C.user && !x ? T("À jouer") : "");
      const html = `<div class="tn-hub">${sec("À faire aujourd'hui", `<div class="hub-grid tn-2">${tile("devine", "#/quiz/devine", T("Devine la voiture"), dv ? T("Reviens demain.") : T("Une voiture par jour."), todo(dv))}${tile("defis", "#/bataille", T("Défi du jour"), bd ? T("Reviens demain.") : `${T("Bataille")} : +40 ${T("cristaux")}`, todo(bd))}</div>`)}
        ${sec("Tous les jeux", `<div class="hub-grid tn-2">${tile("quiz", "#/quiz", "Quiz", qn ? `${qn} ${T("sans faute")}` : T("Six façons de jouer."), "")}${tile("plusmoins", "#/plusmoins", T("Plus ou moins"), rec(g && g.pmBest, "Record", "Compare les fiches."), "")}${tile("duel", "#/duel", "Duel", T("Course en duel."), "")}${tile("bataille", "#/bataille", T("Bataille"), rec(bt.w, "Victoires", "Avec tes cartes."), "")}</div>`)}</div>`;
      if (root.dataset.h === html) return; root.classList.toggle("hub-redraw", root.dataset.h !== undefined); root.dataset.h = html; root.innerHTML = html;
    };
    draw(null, null); if (!C.user) return;
    Promise.all([stats(), window.MACards ? window.MACards.load().catch(() => null) : null]).then(([g]) => draw(g, window.MACards && window.MACards.mine ? window.MACards.mine() : null));
  }

  window.MA.train = { T, esc, art, icon, dust, photo, cover, duo, nums, levels, sec, go, steps, links, track, ask, end, run, top, car, name, stats, board, rows, login, applyDoc, page, hub };
  (window.MAModules = window.MAModules || []).push((ctx) => { C = ctx; });
})();
