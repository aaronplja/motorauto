/**
 * MOTORAUTO — Quiz, la suite (chargée à l'arrivée sur la page) : « Mes erreurs » (révision des questions ratées), questions proposées
 * par les pilotes (validées par l'administration, traduites en cinq langues) et jeu sur ces questions.
 * Les parties se jouent sur l'écran commun du quiz (js/game/quiz.js) ; les questions proposées se relisent dans Administration › À traiter.
 */
(function () {
  "use strict";
  const G = window.MAGameCore, K = window.MA.train, Q = window.MA.quiz, T = K.T, esc = K.esc;
  let C = null, ov = null;
  const lang = () => (window.MAI18n && window.MAI18n.lang ? window.MAI18n.lang() : "fr"), needLogin = () => !(C && C.requireLogin && C.requireLogin());
  const shuffle = (a) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

  function review() {
    if (needLogin()) return; const l = Q.wrongs(); if (!l.length) { C.toast(T("Aucune erreur à revoir : les questions que tu rates arriveront ici."), "ok"); return; }
    Q.playList(T("Mes erreurs"), shuffle(l).slice(0, 15), {
      right: (q) => Q.saveWrongs(Q.wrongs().filter((x) => x.q !== q.q)),   // question maîtrisée : elle sort de la liste
      text: () => { const n = Q.wrongs().length; return n ? n + " " + T("question(s) à revoir encore.") : T("Plus aucune erreur : bravo !"); }
    });
  }
  // ---- questions des pilotes
  const trOf = (d) => { const t = d.tr && d.tr[lang()]; return t && t.q && Array.isArray(t.o) && t.o.length === 4 && t.o.every(Boolean) ? { q: t.q, o: t.o } : { q: d.q, o: d.o }; };
  async function communityPlay() {
    if (needLogin()) return;
    try {
      const snap = await C.db.collection("quiz_proposals").where("status", "==", "approved").limit(200).get(), all = snap.docs.map((d) => d.data());
      if (!all.length) { C.toast(T("Pas encore de question validée : propose les tiennes !"), "ok"); return; } close();
      Q.playList(T("Questions des pilotes"), shuffle(all).slice(0, 10).map((d) => { const t = trOf(d); return { q: t.q, o: t.o, a: [d.a] }; }), { wrong: (q) => Q.addWrong(q), text: () => T("Merci aux pilotes qui les ont proposées !") });
    } catch (e) { C.toast(e.message || T("Impossible de charger les questions."), "err"); }
  }

  // ---- fenêtre au centre
  const onKey = (e) => { if (e.key === "Escape") close(); };
  function close() { if (!ov) return; ov.remove(); ov = null; document.body.classList.remove("tcg-open"); document.removeEventListener("keydown", onKey); }
  function mount(title, body) {
    close(); ov = document.createElement("div"); ov.id = "qzp"; ov.className = "dc-pop"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", title);
    ov.innerHTML = `<div class="qp-win"><header><h2>${esc(title)}</h2><button type="button" class="dc-x" data-qp-x aria-label="${T("Fermer")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></button></header><div class="qp-body">${body || ""}</div></div>`;
    document.body.appendChild(ov); document.body.classList.add("tcg-open"); ov.addEventListener("click", (e) => { if (e.target === ov || e.target.closest("[data-qp-x]")) close(); }); document.addEventListener("keydown", onKey);
    return ov.querySelector(".qp-body");
  }
  // ================================================================== PROPOSER UNE QUESTION
  async function propose() {
    if (needLogin()) return;
    const b = mount(T("Proposer une question"), "");
    const mine = await C.db.collection("quiz_proposals").where("uid", "==", C.user.uid).limit(30).get().then((s) => s.docs.map((d) => Object.assign({ id: d.id }, d.data()))).catch(() => []);
    const ST = { pending: T("en attente"), approved: T("validée"), rejected: T("refusée") };
    b.innerHTML = `<p class="mut">${T("Écris une question avec 4 réponses (la première est la bonne : elles seront mélangées). L'administration la relit avant de la publier.")}</p>
      <form class="qp-card" id="qp-form"><label>${T("Catégorie")}<select name="cat">${Object.keys(G.QCATS).filter((k) => !(G.QSPECIAL || {})[k]).map((k) => `<option value="${k}">${esc(T(G.QCATS[k]))}</option>`).join("")}</select></label>
        <label>${T("Question")}<input name="q" maxlength="200" required minlength="10" placeholder="${T("Quelle voiture a remporté…")}"></label>
        <label>${T("Bonne réponse")}<input name="o0" maxlength="120" required></label><label>${T("Mauvaise réponse")} 1<input name="o1" maxlength="120" required></label>
        <label>${T("Mauvaise réponse")} 2<input name="o2" maxlength="120" required></label><label>${T("Mauvaise réponse")} 3<input name="o3" maxlength="120" required></label>
        <label>${T("Explication (facultatif)")}<input name="note" maxlength="200"></label><button type="submit" class="cta-btn fill-btn">${T("Envoyer")}</button><small id="qp-msg"></small></form>
      <div class="qp-row"><button type="button" class="cta-btn btn-ghost" data-comm>${T("Jouer les questions de la communauté")}</button></div>
      ${mine.length ? `<h3>${T("Mes propositions")}</h3>${mine.map((d) => `<div class="qp-card"><b>${esc(d.q)}</b><span class="qp-tag">${ST[d.status] || d.status}</span></div>`).join("")}` : ""}`;
    b.querySelector("[data-comm]").onclick = communityPlay;
    b.querySelector("#qp-form").onsubmit = async (e) => {
      e.preventDefault(); const f = new FormData(e.target), v = (n) => String(f.get(n) || "").trim(), msg = b.querySelector("#qp-msg");
      const o = [v("o0"), v("o1"), v("o2"), v("o3")];
      if (new Set(o.map((x) => x.toLowerCase())).size < 4) { msg.textContent = T("Les 4 réponses doivent être différentes."); return; }
      try {
        await C.db.collection("quiz_proposals").add({ uid: C.user.uid, username: String((C.profile && C.profile.username) || C.user.displayName || "Pilote").slice(0, 40), cat: v("cat"), q: v("q"), o, a: 0, note: v("note"), status: "pending", createdAt: C.FieldValue.serverTimestamp() });
        msg.textContent = "✓ " + T("Merci ! Ta question sera relue avant d'être publiée."); e.target.reset(); C.toast("Question envoyée à l'administration.", "ok");
      } catch (err) { msg.textContent = T("Envoi impossible") + " : " + (err.message || ""); }
    };
  }

  window.MAQuizPlus = { review, propose, communityPlay };
  (window.MAModules = window.MAModules || []).push((ctx) => { C = ctx; });
})();
