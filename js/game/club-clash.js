/**
 * MOTORAUTO — défi de clubs de la semaine : deux clubs de taille proche s'affrontent, les points de saison gagnés
 * par leurs membres s'additionnent ; le club gagnant donne un titre et des cristaux à ses membres actifs (calcul serveur).
 */
(function () {
  "use strict";
  let C = null;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const box = () => document.getElementById("club-week"), here = () => window.MAClubs && window.MAClubs.current(), gem = (n) => window.MA.dustIcon(n || 15);
  function clashHtml(r, id) {
    const esc = C.esc, m = (r.pairs || []).find((p) => p.a === id || p.b === id), last = ((r.prev && r.prev.results) || []).find((p) => p.a === id || p.b === id), nm = (window.MAClubs.club(id) || {}).name || "Club", oid = m && (m.a === id ? m.b : m.a), opp = m && (m.a === id ? m.bn : m.an);
    const f = (cid, n) => { const c = window.MAClubs.club(cid) || { kind: "brand", key: n }; return `<div>${window.MAClubs.face(c)}<b data-no-i18n>${esc(n)}</b></div>`; };
    let l = ""; if (last) { const my = last.a === id ? last.as : last.bs, th = last.a === id ? last.bs : last.as, w = last.win === id; l = `<p class="cl-last ${w ? "won" : ""}">${T("Semaine dernière")} : ${my} - ${th} ${T("contre")} <span data-no-i18n>${esc(last.a === id ? last.bn : last.an)}</span>, ${w ? T("victoire") : last.win ? T("défaite") : T("égalité")}.</p>`; }
    return `<section class="cl-card cl-duel"><h3>${T("Défi de clubs")}</h3>${m ? `<div class="cl-vs">${f(id, nm)}<i>VS</i>${f(oid, opp)}</div><p>${T("Chaque point de saison gagné par un membre compte. Les membres actifs du club gagnant reçoivent un titre et")} <span class="bq-price">${r.prize}${gem()}</span></p>` : `<p>${T("Pas d'adversaire cette semaine : il faut au moins 2 membres et un autre club de taille proche.")}</p>`}${l}</section>`;
  }
  function goalHtml(r) {
    const p = Math.min(100, Math.round((r.total / r.goal) * 100)), can = r.reached && r.mine >= r.minSelf && !r.claimed;
    const note = r.claimed ? T("Récompense déjà récupérée cette semaine.") : can ? T("Objectif atteint : récupère ta récompense !") : r.reached ? `${T("Objectif atteint ! Ouvre au moins")} ${r.minSelf} ${T("cartes toi-même pour toucher la récompense.")}` : T("Ouvre des packs : chaque carte compte pour tout le club.");
    return `<section class="cl-card cl-goal"><h3>${T("Objectif d'équipe")}</h3><div class="cl-gn"><b>${r.total}<i> / ${r.goal}</i></b><span>${T("cartes ouvertes")}</span></div><span class="pj-bar big" role="progressbar" aria-valuemin="0" aria-valuemax="${r.goal}" aria-valuenow="${Math.min(r.total, r.goal)}"><u style="width:${p}%"></u></span><p>${T("Tes cartes")} : ${r.mine} · ${note}</p><div class="cl-gf"><span class="bq-price">+${r.reward.dust}${gem()} +${r.reward.bonus} ${T(r.reward.bonus > 1 ? "packs bonus" : "pack bonus")}</span>${can ? `<button type="button" class="cta-btn fill-btn" id="club-goal-claim">${T("Récupérer")}</button>` : ""}</div></section>`;
  }
  /** les deux cartes « Cette semaine » : elles arrivent quand le serveur a répondu, sans gêner le reste de la page */
  async function paint() {
    const id = here(); if (!box() || !id || !C.user) return;
    const [a, g] = await Promise.all([window.MAGameAPI.call("clubClash").catch(() => null), window.MAGameAPI.call("clubGoal").catch(() => null)]);
    const b = box(); if (!b || here() !== id) return; const ok = g && !g.none && g.clubId === id, h = (a ? clashHtml(a, id) : "") + (ok ? goalHtml(g) : "");
    b.innerHTML = h ? `<section class="bq-s"><header class="bq-h"><h2>${T("Cette semaine")}</h2></header><div class="cl-wk">${h}</div></section>` : "";
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    document.addEventListener("ma:club", paint);
    document.addEventListener("click", async (e) => {
      const b = e.target.closest && e.target.closest("#club-goal-claim"); if (!b) return; b.disabled = true;
      try { const x = await window.MAGameAPI.call("clubGoalClaim"); C.toast("+" + x.reward.dust + " " + T("cristaux") + " · +" + x.reward.bonus + " " + T(x.reward.bonus > 1 ? "packs bonus" : "pack bonus"), "ok"); if (window.MACards && x.doc) window.MACards.applyDoc(x.doc); paint(); } catch (ex) { C.toast(ex.message, "err"); b.disabled = false; }
    });
  });
})();
