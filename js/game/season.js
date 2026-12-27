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
    return `<ol class="sq">${qlist.map((q, i) => {
      const done = i < sn.q, now = i === sn.q && !qs.done, prog = now ? qs.prog : done ? q.goal : 0, pct = Math.round(100 * prog / q.goal);
      return `<li class="${done ? "done" : now ? "now" : "todo"}"><i aria-hidden="true">${done ? "✓" : i + 1}</i><div class="sq-t"><b>${T(q.label)}</b>${now ? `<span class="pj-bar"><u style="width:${pct}%"></u></span>` : ""}<small>${done ? T("Terminé") : `${prog} / ${q.goal}`}</small></div><span class="bq-price">+${q.dust}${window.MA.dustIcon(15)}</span>
        ${now && qs.ready ? `<button type="button" class="cta-btn fill-btn" data-ssn-quest>${T("Récupérer")}</button>` : ""}</li>`;
    }).join("")}<li class="final ${qs.done ? "done" : ""}"><i aria-hidden="true">★</i><div class="sq-t"><b>${T("Récompense finale exclusive")}</b><small>${T("Cadre « Quête de saison » et titre « Briseur de quêtes »")}${rk > 1 ? " (" + G.romanOf(rk) + ")" : ""}</small></div><span class="bq-price">+${G.SEASON_QUEST_FINAL.dust}${window.MA.dustIcon(15)}</span></li></ol>`;
  }
  // ------------------------------------------------------------------ cadres et titres, rangés par catégorie avec les conditions
  const CATS = ["Niveau", "Série de connexion", "Jours sur le site", "Packs ouverts", "Cartes", "Campagne", "Défis", "Échanges", "Batailles", "Chrono et circuits", "Classement et clubs", "Saison", "Roue du jour", "Marques", "Autres succès"];
  const CAT_ICON = { "Niveau": "⭐", "Série de connexion": "🔥", "Jours sur le site": "📅", "Packs ouverts": "🎁", "Cartes": "🃏", "Campagne": "🗺️", "Défis": "🎯", "Échanges": "🔄", "Batailles": "⚔️", "Chrono et circuits": "⏱️", "Classement et clubs": "🏆", "Saison": "🌟", "Roue du jour": "🎡", "Marques": "🚗", "Autres succès": "🎖️" };
  const HIDDEN_BADGES = /^(event1|rsvp3|r-soc4|mentor1|mentor5|r-soc2)$/;
  let openCats = new Set(["Niveau", "Série de connexion"]);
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
  function infoHtml(kind, id) {
    const uid = C.user.uid, d = doc(), df = (kind === "f" ? G.FRAMES : G.TITLES)[id]; if (!df) return "";
    const u = window.MACosm.unlocked(kind, id, uid, d), pr = window.MACosm.progress(kind, id, uid, d);
    const bar = pr && !u ? `<span class="ssn-bar"><u style="width:${Math.min(100, Math.round(100 * pr.cur / pr.goal))}%"></u></span><small>${Math.min(pr.cur, pr.goal)} / ${pr.goal} ${T(pr.unit)}</small>` : "";
    return `<b>${C.esc(T(df.name))}</b> · ${u ? "✓ " + T("Débloqué") : "🔒 " + T("Verrouillé")}<br>${C.esc(T(window.MACosm.req(kind, id)))}${bar}`;
  }
  function cosmHtml() {
    const uid = C.user.uid, d = doc(), mine = window.MACosm ? window.MACosm.get(uid) : {};
    const ok = (k, id) => window.MACosm.unlocked(k, id, uid, d);
    const visible = (k, id) => {
      const df = (k === "f" ? G.FRAMES : G.TITLES)[id], u = ok(k, id);
      if (df.src === "badge" && HIDDEN_BADGES.test(String(df.v)) && !u) return false;     // sorties supprimées
      if (df.src === "tier") return u;                                                      // ancien pass : seulement si déjà gagné
      return !df.base || u || G.nextVariant((d && d.cosm) || [], k, df.base) === id;
    };
    const groups = {};
    ["f", "t"].forEach((k) => Object.keys(k === "f" ? G.FRAMES : G.TITLES).forEach((id) => {
      const df = (k === "f" ? G.FRAMES : G.TITLES)[id]; if (!visible(k, id)) return;
      const c = catOf(df); (groups[c] = groups[c] || { f: [], t: [] })[k].push(id);
    }));
    const cell = (k, id) => {
      const df = (k === "f" ? G.FRAMES : G.TITLES)[id], u = ok(k, id), on = (k === "f" ? mine.frame : mine.title) === id, lv = df.lvl ? `<small class="cos-lv">${T("Palier")} ${window.MAMiles.roman(df.lvl)}</small>` : "";
      const st = u ? (on ? `<small>${T("Équipé")}</small>` : "") : `<small>🔒</small>`;
      const btn = k === "f"
        ? `<button type="button" class="ssn-cos ${u ? "" : "lock"} ${on ? "on" : ""}" data-cos-f="${id}" ${u ? "" : "disabled"}>${frameDemo(id)}<b>${C.esc(T(df.name))}</b>${lv}${st}</button>`
        : `<button type="button" class="ssn-cos ssn-ti ${u ? "" : "lock"} ${on ? "on" : ""}" data-cos-t="${id}" ${u ? "" : "disabled"}><b>${C.esc(T(df.name))}</b>${lv}${st}</button>`;
      return `<div class="cos-cell">${btn}<button type="button" class="cos-q" data-cos-q="${k}:${id}" aria-label="${T("Comment l'obtenir ?")}" title="${T("Comment l'obtenir ?")}">?</button></div>`;
    };
    const order = (ids, tbl) => ids.slice().sort((a, b) => sortKey(tbl[a]) - sortKey(tbl[b]));
    const note = (c) => c === "Série de connexion" ? `<p class="cos-note">❄️ ${T("Un gel de série protège ta série : 1 gel offert chaque mois, ou à acheter en boutique")} (${G.FREEZE_COST} ${T("cristaux")}). <a href="#/jouer/boutique">${T("Aller à la boutique")}</a></p>`
      : c === "Saison" ? `<p class="cos-note">${T("Se gagnent avec les défis de saison (page Défis personnels).")}</p>`
      : c === "Roue du jour" ? `<p class="cos-note">${T("Seule la roue du jour les donne : un tour gratuit chaque jour.")} <a href="#/jouer/boutique">${T("Aller à la boutique")}</a></p>` : "";
    const cats = CATS.filter((c) => groups[c]).map((c) => {
      const g = groups[c], all = g.f.length + g.t.length, got = g.f.filter((id) => ok("f", id)).length + g.t.filter((id) => ok("t", id)).length;
      return `<details class="cos-cat" data-cat="${c}" ${openCats.has(c) ? "open" : ""}><summary><span class="cos-ci" aria-hidden="true">${CAT_ICON[c] || ""}</span><b>${T(c)}</b><span class="cos-count">${got} / ${all}</span></summary>
        ${note(c)}<p class="cos-info" role="status" hidden></p>
        ${g.f.length ? `<h4>${T("Cadres")}</h4><div class="ssn-cos-grid">${order(g.f, G.FRAMES).map((id) => cell("f", id)).join("")}</div>` : ""}
        ${g.t.length ? `<h4>${T("Titres")}</h4><div class="ssn-cos-grid ti">${order(g.t, G.TITLES).map((id) => cell("t", id)).join("")}</div>` : ""}</details>`;
    }).join("");
    return `${mine.frame || mine.title ? `<button type="button" class="cta-btn btn-ghost" data-cos-clear>${T("Retirer cadre et titre")}</button>` : ""}<div class="cos-cats">${cats}</div>`;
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
    el.innerHTML = `<section class="ssn" aria-label="${T("Cadres et titres")}"><div class="ssn-pane" data-pane="cosm">${cosmHtml()}</div></section>`;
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
      const q = e.target.closest("[data-cos-q]");
      if (q) {
        const box = q.closest(".cos-cat") && q.closest(".cos-cat").querySelector(".cos-info"); if (!box) return;
        const same = !box.hidden && box.dataset.for === q.dataset.cosQ;
        if (same) { box.hidden = true; box.dataset.for = ""; return; }
        const [k, id] = q.dataset.cosQ.split(":"); box.innerHTML = infoHtml(k, id); box.dataset.for = q.dataset.cosQ; box.hidden = false; return;
      }
      const f = e.target.closest("[data-cos-f]"); if (f) return setCos({ frame: f.dataset.cosF });
      const ti = e.target.closest("[data-cos-t]"); if (ti) return setCos({ title: ti.dataset.cosT });
      if (e.target.closest("[data-cos-clear]")) return setCos({ frame: "", title: "" });
    });
    setTimeout(maybeWelcome, 4000);
  });
  window.MASeason = { drawQuests, drawCosm };
})();
