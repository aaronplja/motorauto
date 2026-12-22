/**
 * MOTORAUTO — saison d’un mois : défis de saison (page Défis personnels), cadres et titres (page Cadres et titres),
 * carte de bienvenue. Tout le décompte est tenu par le serveur (game.js).
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  if (!G) return;
  let C = null, freezes = null, busy = false, welcomeShown = false;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const API = (n, d) => window.MAGameAPI.call(n, d);
  const doc = () => (window.MACards && window.MACards.mine()) || null;
  const seasonState = () => { const d = doc(), cur = G.seasonInfo().n; return d && d.season && d.season.n === cur ? d.season : G.blankSeason(cur); };


  function frameDemo(id) {
    const f = G.FRAMES[id], av = (C.profile && C.profile.avatar) || "";
    return `<span class="ssn-av ${G.frameCls(id)}" style="${G.frameVars(id)}">${av ? `<img src="${C.esc(av)}" alt="" data-fallback="avatar">` : "<i></i>"}</span>`;
  }
  function questHtml(sn) {
    const qs = G.questState(sn);
    const rk = sn.rk || 1, qlist = G.questList(rk);
    return `${rk > 1 ? `<p class="ssn-rank">${T("Quêtes de saison")} ${G.romanOf(rk)} — ${T("objectifs et récompenses relevés")}</p>` : ""}<ol class="ssn-quests">${qlist.map((q, i) => {
      const done = i < sn.q, now = i === sn.q && !qs.done, prog = now ? qs.prog : done ? q.goal : 0, pct = Math.round(100 * prog / q.goal);
      return `<li class="${done ? "done" : now ? "now" : "todo"}"><i>${done ? "✓" : i + 1}</i><div><b>${T(q.label)}</b><span class="ssn-bar"><u style="width:${pct}%"></u></span><small>${prog} / ${q.goal} · +${q.dust} ${T("cristaux")}</small></div>
        ${now && qs.ready ? `<button type="button" class="cta-btn fill-btn" data-ssn-quest>${T("Récupérer")}</button>` : ""}</li>`;
    }).join("")}<li class="final ${qs.done ? "done" : ""}"><i>★</i><div><b>${T("Récompense finale exclusive")}</b><small>${T("Cadre « Quête de saison », titre « Briseur de quêtes » et")}${rk > 1 ? " (" + G.romanOf(rk) + ")" : ""} ${G.SEASON_QUEST_FINAL.dust} ${T("cristaux")}</small></div></li></ol>`;
  }
  function cosmHtml() {
    const uid = C.user.uid, d = doc(), mine = window.MACosm ? window.MACosm.get(uid) : {};
    const ok = (k, id) => window.MACosm.unlocked(k, id, uid, d);
    const shown = (k, id) => { const df = (k === "f" ? G.FRAMES : G.TITLES)[id]; return !df.base || ok(k, id) || G.nextVariant((d && d.cosm) || [], k, df.base) === id; };
    const fr = Object.keys(G.FRAMES).filter((id) => shown("f", id)).map((id) => { const u = ok("f", id), on = mine.frame === id;
      return `<button type="button" class="ssn-cos ${u ? "" : "lock"} ${on ? "on" : ""}" data-cos-f="${id}" ${u ? "" : "disabled"} title="${C.esc(u ? G.FRAMES[id].name : T("À débloquer : ") + T(window.MACosm.req("f", id)))}">${frameDemo(id)}<b>${T(G.FRAMES[id].name)}</b><small>${u ? (on ? T("Équipé") : "") : T(window.MACosm.req("f", id))}</small></button>`; }).join("");
    const ti = Object.keys(G.TITLES).filter((id) => shown("t", id)).map((id) => { const u = ok("t", id), on = mine.title === id;
      return `<button type="button" class="ssn-cos ssn-ti ${u ? "" : "lock"} ${on ? "on" : ""}" data-cos-t="${id}" ${u ? "" : "disabled"}><b>${T(G.TITLES[id].name)}</b><small>${u ? (on ? T("Équipé") : "") : T(window.MACosm.req("t", id))}</small></button>`; }).join("");
    return `<div class="ssn-cos-grid">${fr}</div><h4>${T("Titres")}</h4><div class="ssn-cos-grid ti">${ti}</div>
      ${mine.frame || mine.title ? `<button type="button" class="cta-btn btn-ghost" data-cos-clear>${T("Retirer cadre et titre")}</button>` : ""}`;
  }
  /** tableau « comment gagner des points » + compteur du jour (plafond quotidien) */
  const qRoot = () => document.getElementById("season-quests-root");
  const cRoot = () => document.getElementById("cosm-root");
  async function ready() {
    if (!C || !C.user || !window.MACards) return false;
    if (!doc()) { try { await window.MACards.load(); } catch (_) { /* ignoré */ } }
    return !!doc();
  }
  /** « Défis de saison » : dans Jouer › Défis › Défis personnels */
  async function drawQuests() {
    const el = qRoot(); if (!el) return;
    if (!C || !C.user) { el.innerHTML = ""; return; }
    if (!(await ready())) return;
    const info = G.seasonInfo(), sn = seasonState();
    el.innerHTML = `<section class="ssn ssn-quests-sec" aria-label="${T("Défis de saison")}">
      <header class="ssn-head"><div><small>${T("Saison")} ${info.n}</small><h2>${T("Défis de saison")}</h2><p>${T("Des défis enchaînés pendant tout le mois, avec une récompense finale exclusive.")}</p></div>
        <div class="ssn-left"><b>${info.daysLeft}</b><small>${T(info.daysLeft > 1 ? "jours restants" : "jour restant")}</small></div></header>
      ${questHtml(sn)}</section>`;
  }
  /** « Cadres et titres » : dans Jouer › Défis › Cadres et titres */
  async function drawCosm() {
    const el = cRoot(); if (!el) return;
    if (!C || !C.user) { el.innerHTML = `<div class="empty-note">${T("Connecte-toi pour voir et équiper tes cadres et titres.")}</div>`; return; }
    if (!(await ready()) || !window.MACosm) return;
    el.innerHTML = `<section class="ssn" aria-label="${T("Cadres et titres")}"><div class="ssn-pane" data-pane="cosm"><h3>${T("Cadres")}</h3>${cosmHtml()}</div></section>`;
  }
  const redraw = () => { if (!C) return; if (C.Router.is("play", { tab: "defis" })) drawQuests(); if (C.Router.is("play", { tab: "cadres" })) drawCosm(); };

  async function claim(what, extra) {
    if (busy) return; busy = true;
    try {
      const r = await API("seasonClaim", Object.assign({ what }, extra || {}));
      if (r.doc) window.MACards.applyDoc(r.doc);
      C.toast("🎁 " + r.text, "ok");
    } catch (e) { C.toast(e.message, "err"); }
    busy = false; redraw();
  }
    async function setCos(patch) { try { await window.MACosm.equip(C.user.uid, patch); redraw(); } catch (e) { C.toast(e.message, "err"); } }

  // ------------------------------------------------------------------ carte de bienvenue (nouveaux comptes, une seule fois)
  async function maybeWelcome() {
    if (welcomeShown || !C || !C.user || !window.MACards) return;
    const created = C.user.metadata && Date.parse(C.user.metadata.creationTime || "") || 0;
    if (!created || Date.now() - created > 3 * 86400000) return;
    const k = "ma_welcome_" + C.user.uid;
    try { if (localStorage.getItem(k)) return; } catch (_) { /* ignoré */ }
    const d = doc() || await window.MACards.load(); if (!d || d.welcome) return;
    welcomeShown = true;
    const ov = document.createElement("div"); ov.className = "ac-sheet welcome-sheet"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
    ov.innerHTML = `<div class="ac-card welcome-card"><button type="button" class="ac-x" data-w-close aria-label="${T("Fermer")}">×</button>
      <h3>${T("Bienvenue chez MOTORAUTO")}</h3><p>${T("Pour bien démarrer, voici un cadeau : 1 pack bonus et")} ${G.WELCOME.dust} ${T("cristaux. Ouvre-le dans Jouer, puis explore à ton rythme.")}</p>
      <div class="welcome-actions"><button type="button" class="cta-btn fill-btn" data-w-claim>${T("Récupérer mon cadeau")}</button><button type="button" class="cta-btn btn-ghost" data-w-close>${T("Plus tard")}</button></div>
      <small>${T("Le tour guidé reste disponible à tout moment avec le bouton (?).")}</small></div>`;
    document.body.appendChild(ov);
    ov.addEventListener("click", async (e) => {
      if (e.target.closest("[data-w-close]") || e.target === ov) { try { localStorage.setItem(k, "1"); } catch (_) { /* ignoré */ } ov.remove(); return; }
      if (e.target.closest("[data-w-claim]")) {
        try { const r = await API("claimWelcome"); window.MACards.applyDoc(r.doc); C.toast("🎁 " + T("Cadeau reçu : ton pack bonus t'attend dans Jouer."), "ok"); try { localStorage.setItem(k, "1"); } catch (_) { /* ignoré */ } ov.remove(); }
        catch (er) { C.toast(er.message, "err"); ov.remove(); }
      }
    });
  }


  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    ctx.Router.register("play", { enter: (p) => { if (p.tab === "defis") setTimeout(drawQuests, 150); else if (p.tab === "cadres") setTimeout(drawCosm, 150); } });
    document.addEventListener("ma:cards", redraw);
    document.addEventListener("ma:auth", () => { welcomeShown = false; setTimeout(maybeWelcome, 2500); redraw(); });
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-ssn-quest]")) return claim("quest");
      const f = e.target.closest("[data-cos-f]"); if (f) return setCos({ frame: f.dataset.cosF });
      const ti = e.target.closest("[data-cos-t]"); if (ti) return setCos({ title: ti.dataset.cosT });
      if (e.target.closest("[data-cos-clear]")) return setCos({ frame: "", title: "" });
    });
    setTimeout(maybeWelcome, 4000);
  });
  window.MASeason = { drawQuests, drawCosm };
})();
