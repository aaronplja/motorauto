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
    return `<span class="ssn-av ${G.frameCls(id)}" style="${G.frameVars(id)}">${C.avatarImg(av, "")}</span>`;
  }
  /** où faire avancer le défi : les tuiles du quiz et de « Plus ou moins » sont dans Entraînement */
  const QGO = { packs: "#/jouer/boutique", quiz: "#/quiz", pm: "#/plusmoins" };
  function questHtml(sn) {
    const qs = G.questState(sn);
    const rk = sn.rk || 1, qlist = G.questList(rk);
    return `<ol class="sq">${qlist.map((q, i) => {
      const done = i < sn.q, now = i === sn.q && !qs.done, prog = now ? qs.prog : done ? q.goal : 0, pct = Math.round(100 * prog / q.goal);
      return `<li class="${done ? "done" : now ? "now" : "todo"}"><i aria-hidden="true">${done ? "✓" : i + 1}</i><div class="sq-t"><b>${T(q.label)}</b>${now ? `<span class="pj-bar"><u style="width:${pct}%"></u></span>` : ""}<small>${done ? T("Terminé") : `${prog} / ${q.goal}`}</small></div><span class="bq-price">+${q.dust}${window.MA.dustIcon(15)}</span>
        ${now && qs.ready ? `<button type="button" class="cta-btn fill-btn" data-ssn-quest>${T("Récupérer")}</button>` : now && QGO[q.act] ? `<a class="cta-btn btn-ghost" href="${QGO[q.act]}">${T("Y aller")}</a>` : ""}</li>`;
    }).join("")}<li class="final ${qs.done ? "done" : ""}"><i aria-hidden="true">★</i><div class="sq-t"><b>${T("Récompense finale exclusive")}</b><small>${T("Cadre « Quête de saison » et titre « Briseur de quêtes »")}${rk > 1 ? " (" + G.romanOf(rk) + ")" : ""}</small></div><span class="bq-price">+${G.SEASON_QUEST_FINAL.dust}${window.MA.dustIcon(15)}</span></li></ol>`;
  }
  // ------------------------------------------------------------------ cadres et titres, rangés par catégorie avec les conditions
  const CATS = ["Niveau", "Série de connexion", "Jours sur le site", "Packs ouverts", "Cartes", "Campagne", "Défis", "Échanges", "Batailles", "Chrono et circuits", "Classement et clubs", "Saison", "Roue du jour", "Marques", "Autres succès"];
  const CAT_ICON = { "Niveau": "⭐", "Série de connexion": "🔥", "Jours sur le site": "📅", "Packs ouverts": "🎁", "Cartes": "🃏", "Campagne": "🗺️", "Défis": "🎯", "Échanges": "🔄", "Batailles": "⚔️", "Chrono et circuits": "⏱️", "Classement et clubs": "🏆", "Saison": "🌟", "Roue du jour": "🎡", "Marques": "🚗", "Autres succès": "🎖️" };
  const HIDDEN_BADGES = /^(event1|rsvp3|r-soc4|mentor1|mentor5|r-soc2)$/;
  let openCats = new Set(), cosView = "f";
  function catOf(def) {
    if (def.src === "mile") return window.MAMiles.cat(def.fam);
    if (def.src === "level") return "Niveau";
    if (def.src === "bwin" || def.src === "bflaw" || def.src === "bbest" || def.src === "bgiant") return "Batailles";
    if (def.src === "top" || def.src === "clash") return "Classement et clubs";
    if (def.src === "quest" || def.src === "tier") return "Saison";
    if (def.src === "wheel") return "Roue du jour";
    if (def.src === "badge") {
      const v = String(def.v);
      if (/^streak/.test(v)) return "Série de connexion";
      if (/^opened/.test(v)) return "Packs ouverts";
      if (/^(card|sets|brands|epic|leg|shiny|mythic|wish)/.test(v)) return "Cartes";
      if (/^chal/.test(v)) return "Défis";
      if (/^(swap|sell|buy)/.test(v)) return "Échanges";
      if (/^(lap|record|podium)/.test(v)) return "Chrono et circuits";
      if (/^b-/.test(v)) return "Marques";
    }
    return "Autres succès";
  }
  const sortKey = (d) => (typeof d.v === "number" ? d.v : Number((String(d.v).match(/(\d+)$/) || [])[1]) || 1e6);
  const prog = (p) => (p.unit === "niveau" ? `${T("Niveau")} ${Math.min(p.cur, p.goal)} / ${p.goal}` : `${Math.min(p.cur, p.goal)} / ${p.goal} ${T(p.unit)}`);
  /** fenêtre « comment l'obtenir » d'un cadre ou d'un titre encore verrouillé */
  function infoWin(kind, id) {
    const uid = C.user.uid, d = doc(), df = (kind === "f" ? G.FRAMES : G.TITLES)[id]; if (!df) return;
    const pr = window.MACosm.progress(kind, id, uid, d), c = catOf(df), pct = pr ? Math.min(100, Math.round(100 * pr.cur / pr.goal)) : 0;
    window.MAShop.pop(T("Comment l'obtenir ?"), `<div class="cos-w">${kind === "f" ? frameDemo(id) : ""}<small>${T(kind === "f" ? "Cadre" : "Titre")} · ${T(c)}</small><h2>${C.esc(T(df.name))}</h2><p>${C.esc(T(window.MACosm.req(kind, id)))}</p>${pr ? `<span class="pj-bar big"><u style="width:${pct}%"></u></span><small>${prog(pr)}</small>` : ""}${NOTE(c)}</div>`, "cos-pop");
  }
  const NOTE = (c) => (c === "Série de connexion" ? `<p class="cos-note">${T("Un gel de série protège ta série : 1 gel offert chaque mois, ou à acheter en boutique")} (${G.FREEZE_COST} ${T("cristaux")}). <a href="#/jouer/boutique">${T("Aller à la boutique")}</a></p>`
    : c === "Saison" ? `<p class="cos-note">${T("Se gagnent avec les défis de saison (page Défis personnels).")}</p>`
    : c === "Roue du jour" ? `<p class="cos-note">${T("Seule la roue du jour les donne : un tour gratuit chaque jour.")} <a href="#/jouer/boutique">${T("Aller à la boutique")}</a></p>` : "");
  /** d'abord ce que le pilote possède, puis ce qu'il va bientôt gagner, puis tout le reste rangé par catégorie */
  function cosmHtml() {
    const uid = C.user.uid, d = doc(), mine = window.MACosm.get(uid), k = cosView, tbl = k === "f" ? G.FRAMES : G.TITLES, esc = C.esc;
    const ok = (kk, id) => window.MACosm.unlocked(kk, id, uid, d);
    const visible = (kk, id) => {
      const df = (kk === "f" ? G.FRAMES : G.TITLES)[id], u = ok(kk, id);
      if (df.src === "badge" && HIDDEN_BADGES.test(String(df.v)) && !u) return false;     // sorties supprimées
      if (df.src === "tier") return u;                                                      // ancien pass : seulement si déjà gagné
      return !df.base || u || G.nextVariant((d && d.cosm) || [], kk, df.base) === id;
    };
    const ids = (kk) => Object.keys(kk === "f" ? G.FRAMES : G.TITLES).filter((id) => visible(kk, id)), sum = (kk) => { const l = ids(kk); return [l.filter((id) => ok(kk, id)).length, l.length]; }, nf = sum("f"), nt = sum("t"), got = nf[0] + nt[0], all = nf[1] + nt[1];
    const eq = k === "f" ? mine.frame : mine.title, list = ids(k).sort((a, b) => sortKey(tbl[a]) - sortKey(tbl[b])), have = list.filter((id) => ok(k, id)).sort((a, b) => (b === eq) - (a === eq)), miss = list.filter((id) => !ok(k, id));
    const lv = (df) => (df.lvl ? `<small>${T("Palier")} ${window.MAMiles.roman(df.lvl)}</small>` : "");
    const own = (id) => `<button type="button" class="cos-t${k === "t" ? " ti" : ""}${id === eq ? " on" : ""}" data-cos-${k}="${esc(id)}" aria-pressed="${id === eq}">${k === "f" ? frameDemo(id) : ""}<b>${esc(T(tbl[id].name))}</b>${id === eq ? `<small>${T("Équipé")}</small>` : lv(tbl[id])}</button>`;
    const lock = (id) => `<button type="button" class="cos-t lock${k === "t" ? " ti" : ""}" data-cos-q="${k}:${esc(id)}" aria-label="${esc(T(tbl[id].name))} : ${T("Comment l'obtenir ?")}">${k === "f" ? frameDemo(id) : ""}<b>${esc(T(tbl[id].name))}</b>${lv(tbl[id])}<i aria-hidden="true">?</i></button>`;
    const near = miss.map((id) => ({ id, p: window.MACosm.progress(k, id, uid, d) })).filter((x) => x.p && x.p.cur > 0).map((x) => Object.assign(x, { r: x.p.cur / x.p.goal })).sort((a, b) => b.r - a.r).slice(0, 3);
    const groups = {}; miss.forEach((id) => { const c = catOf(tbl[id]); (groups[c] = groups[c] || []).push(id); });
    const sec = (t, n, html) => `<section class="bq-s"><header class="bq-h"><h2>${T(t)}</h2>${n ? `<span class="x-n" data-no-i18n>${n}</span>` : ""}</header>${html}</section>`;
    return `<div class="bq cos">
      <section class="bq-w pj-hero cos-h"><div class="bq-wt"><small>${T("Cadres et titres")}</small><b data-no-i18n>${got}<i>/ ${all}</i></b><span class="pj-bar"><u style="width:${all ? Math.round(100 * got / all) : 0}%"></u></span>${mine.title && G.TITLES[mine.title] ? `<p>${esc(T(G.TITLES[mine.title].name))}</p>` : ""}${mine.frame || mine.title ? `<div class="bq-wa"><button type="button" data-cos-clear>${T("Retirer cadre et titre")}</button></div>` : ""}</div>${mine.frame && G.FRAMES[mine.frame] ? frameDemo(mine.frame) : window.MAEmoji.hubArt.cadres()}</section>
      <div class="fx-quick" role="tablist">${[["f", "Cadres", nf], ["t", "Titres", nt]].map(([v, l, n]) => `<button type="button" role="tab" class="fx-chip${k === v ? " on" : ""}" aria-selected="${k === v}" data-cos-v="${v}">${T(l)} ${n[0]} / ${n[1]}</button>`).join("")}</div>
      ${sec("À toi", have.length, have.length ? `<div class="cos-g${k === "t" ? " ti" : ""}">${have.map(own).join("")}</div>` : `<p class="x-lead">${T("Rien de débloqué pour l'instant. Touche un modèle ci-dessous pour voir comment le gagner.")}</p>`)}
      ${near.length ? sec("Bientôt à toi", "", `<div class="ch-l">${near.map((x) => `<button type="button" class="ch-r" data-cos-q="${k}:${esc(x.id)}">${k === "f" ? frameDemo(x.id) : ""}<span class="ch-t"><b>${esc(T(tbl[x.id].name))}</b><span class="pj-bar"><u style="width:${Math.min(100, Math.round(100 * x.r))}%"></u></span><small>${prog(x.p)}</small></span></button>`).join("")}</div>`) : ""}
      ${miss.length ? sec("À gagner", miss.length, `<div class="cos-cats">${CATS.filter((c) => groups[c]).map((c) => `<details class="cos-cat" data-cat="${c}" ${openCats.has(c) ? "open" : ""}><summary><span class="cos-ci" aria-hidden="true">${CAT_ICON[c] || ""}</span><b>${T(c)}</b><span class="cos-count" data-no-i18n>${groups[c].length}</span></summary><div class="cos-g${k === "t" ? " ti" : ""}">${groups[c].map(lock).join("")}</div></details>`).join("")}</div>`) : ""}</div>`;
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
    el.innerHTML = `<section class="bq-s pj-ssn"><header class="bq-h"><h2>${T("Défis de saison")}${(sn.rk || 1) > 1 ? " " + G.romanOf(sn.rk) : ""}</h2><span class="bq-clock"><b>${info.daysLeft}</b> ${T(info.daysLeft > 1 ? "jours restants" : "jour restant")}</span></header>
      <p class="pj-lead">${T("À faire dans l'ordre, tout au long du mois.")}</p>${questHtml(sn)}</section>`;
  }
  /** « Cadres et titres » : dans Jouer › Défis › Cadres et titres */
  async function drawCosm() {
    const el = cRoot(); if (!el) return;
    if (!C || !C.user) { el.innerHTML = `<div class="empty-note">${T("Connecte-toi pour voir et équiper tes cadres et titres.")}</div>`; return; }
    if (!(await ready()) || !window.MACosm) return;
    const prev = el.querySelectorAll(".cos-cat"); if (prev.length) openCats = new Set(Array.from(prev).filter((x) => x.open).map((x) => x.dataset.cat));
    el.innerHTML = cosmHtml();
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
      const q = e.target.closest("[data-cos-q]"); if (q) { const [k, id] = q.dataset.cosQ.split(":"); infoWin(k, id); return; }
      const cv = e.target.closest("[data-cos-v]"); if (cv) { cosView = cv.dataset.cosV; drawCosm(); return; }
      const f = e.target.closest("[data-cos-f]"); if (f) return setCos({ frame: f.dataset.cosF });
      const ti = e.target.closest("[data-cos-t]"); if (ti) return setCos({ title: ti.dataset.cosT });
      if (e.target.closest("[data-cos-clear]")) return setCos({ frame: "", title: "" });
    });
    setTimeout(maybeWelcome, 4000);
  });
  window.MASeason = { drawQuests, drawCosm };
})();
