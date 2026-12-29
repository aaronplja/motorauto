/**
 * MOTORAUTO — page « Jouer » : vue d'ensemble (accès rapide à tout le jeu) et défis de la semaine.
 * Les défis sont tirés au sort par semaine (identiques pour tous) ; leur avancement et leurs récompenses sont gérés par le serveur.
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  let C = null, weekly = null, weeklyAt = 0, weeklyErr = "", busy = false, tick = null;
  const tsMs = (t) => (t && t.toMillis ? t.toMillis() : Number(t) || 0);
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);

  function remaining(ms) {
    const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    return d ? `${d} j ${h} h` : h ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min`;
  }
  const rewardText = (r, plain) => [r.dust ? `+${r.dust} ${plain ? "cristaux" : window.MA.dustIcon(14)}` : "", r.bonus ? `+${r.bonus} ${T(r.bonus > 1 ? "packs bonus" : "pack bonus")}` : ""].filter(Boolean).join(" ");

  let busyId = "";
  const readyCount = () => { const w = weekly; let n = 0; if (w) { const all = (Array.isArray(w.items) ? w.items : []).concat(w.daily ? [w.daily] : []); n += all.filter((x) => x.done && !x.claimed).length; } return n; };
  /** points rouges : défis terminés qu'il reste à récupérer */
  function paintChalDot() {
    const n = C.user ? readyCount() : 0;
    window.MAChalReady = n;
    document.documentElement.toggleAttribute("data-chal-ready", n > 0);
    document.dispatchEvent(new CustomEvent("ma:chalready", { detail: n }));
  }
  /** points rouges : récompenses de succès obtenues mais pas encore récupérées */
  let badgeInit = "";
  async function paintBadgeDot() {
    const root = document.documentElement;
    if (!C.user) { root.removeAttribute("data-badge-ready"); badgeInit = ""; return; }
    // les succès et la collection se chargent une fois (puis restent en mémoire) : le point ne dépend plus de l'ordre d'arrivée des données
    if (badgeInit !== C.user.uid) {
      badgeInit = C.user.uid;
      try { if (window.MACards && !(window.MACards.mine && window.MACards.mine())) await window.MACards.load(); } catch (_) { /* collection indisponible */ }
      try { if (window.MAGame) await window.MAGame.loadAll(); } catch (_) { /* succès indisponibles */ }
    }
    let n = 0;
    try {
      const d = window.MACards && window.MACards.mine ? window.MACards.mine() : null;
      if (d && window.MAGame) { const done = new Set(d.bclaimed || []); n = window.MAGame.statsOf(C.user.uid).badges.filter((id) => !done.has(id) && !window.MAGame.HIDDEN.test(id)).length; }
    } catch (_) { n = 0; }
    root.toggleAttribute("data-badge-ready", n > 0);
    if (window.MACards && window.MACards.albumDot) window.MACards.albumDot();
    paintShopDot();
  }
  async function loadWeekly(force) {
    if (!C.user) { weekly = null; return null; }
    if (!force && weekly && Date.now() - weeklyAt < 20000) return weekly;
    try { weekly = await window.MAGameAPI.call("weeklyStatus"); if (!weekly || !Array.isArray(weekly.items)) throw new Error("Défis momentanément indisponibles, réessaie dans un instant."); weekly.items = weekly.items.filter((x) => x.id !== "rsvp1"); weeklyErr = ""; weeklyAt = Date.now(); }
    catch (e) { weeklyErr = e.message; weekly = null; }
    paintChalDot();
    return weekly;
  }

  // ------------------------------------------------------------------ défis
  const art = (k) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && A[k] ? A[k]() : ""; };
  /** une ligne de défi : avancement en anneau, récompense, action */
  const chalRow = (x, big) => {
    const p = x.claimed ? 100 : Math.min(100, Math.round((x.value / x.goal) * 100)), st = x.claimed ? "got" : x.done ? "ready" : "";
    return `<article class="ch-r ${st}${big ? " big" : ""}"><span class="su-m on" style="--p:${p}%" aria-hidden="true"><i>${x.claimed ? "✓" : x.icon}</i></span>
      <div class="ch-t"><b>${C.esc(T(x.label))}</b><small>${x.claimed ? T("Récupéré") : `${x.value} / ${x.goal}`}</small><span class="bq-price">${rewardText(x.reward)}</span></div>
      ${x.claimed ? "" : x.done ? `<button type="button" class="cta-btn fill-btn${busyId === x.id ? " ma-busy" : ""}" data-chal-claim="${C.esc(x.id)}" ${busy ? "disabled" : ""}>${T("Récupérer")}</button>` : `<a class="ch-go" href="${hintOf(x.id)}" aria-label="${T("Y aller")} : ${C.esc(T(x.label))}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></a>`}</article>`;
  };
  const midnight = () => remaining(G.parisMidnight(G.dayKey(Date.now() + 86400000)) - Date.now());
  function renderChallenges() {
    const root = document.getElementById("challenges-root"); if (!root) return;
    if (!C.user) { delete root.dataset.h; root.innerHTML = `<div class="empty-note">${T("Connecte-toi pour relever les défis de la semaine.")}<br><button type="button" class="cta-btn fill-btn mt" data-action="open-auth">${T("Me connecter")}</button></div>`; return; }
    if (!weekly) { delete root.dataset.h; root.innerHTML = weeklyErr ? `<div class="empty-note error">${C.esc(weeklyErr)}</div>` : `<div class="tcg-skeleton" aria-busy="true"><i></i><i></i><i></i></div>`; return; }
    const n = weekly.items.length, done = weekly.items.filter((x) => x.claimed).length, dl = weekly.daily, nr = readyCount(), rank = (x) => (x.claimed ? 2 : x.done ? 0 : 1);
    const html = `<div class="bq pj"><section class="bq-w pj-hero"><div class="bq-wt"><small>${T("Cette semaine")}</small><b>${done}<i> / ${n}</i></b><p>${done >= n ? T("Semaine parfaite, bravo !") : `${T("Tous récupérés :")} +${weekly.perfectBonus} ${T(weekly.perfectBonus > 1 ? "packs bonus" : "pack bonus")}`}</p>
        <span class="pj-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${done}"><u style="width:${n ? (done / n) * 100 : 0}%"></u></span><p>${T("Fin dans")} <b id="chal-left">${remaining(weekly.endsAt - Date.now())}</b></p></div>${art("persos")}</section>
      ${nr || allRun ? `<div class="pj-claim"><span><b>${allRun ? T("Récupération…") + " " + allRun : `${nr} ${T(nr > 1 ? "défis terminés" : "défi terminé")}`}</b><small>${T("Leurs récompenses t'attendent.")}</small></span><button type="button" class="cta-btn fill-btn" data-chal-all ${busy ? "disabled" : ""}>${T("Tout récupérer")}</button></div>` : ""}
      ${dl ? `<section class="bq-s"><header class="bq-h"><h2>${T("Défi du jour")}</h2><span class="bq-clock">${T("Nouveau dans")} <b data-chal-day>${midnight()}</b></span></header><div class="ch-l">${chalRow(dl, 1)}</div></section>` : ""}
      <section class="bq-s"><header class="bq-h"><h2>${T("Défis de la semaine")}</h2></header><div class="ch-l two">${weekly.items.slice().sort((a, b) => rank(a) - rank(b)).map((x) => chalRow(x)).join("")}</div></section></div>`;
    if (root.dataset.h === html) return;   // contenu identique : on ne redessine pas (évite le clignotement)
    root.dataset.h = html; root.innerHTML = html;
  }
  function hintOf(id) {
    id = String(id).replace(/^d-/, "").replace(/1$|3$/, (m) => m);
    return { "pack": "#/jouer/boutique", like3: "#/catalogue/vehicules", comment1: "#/catalogue/vehicules", react2: "#/catalogue/vehicules", chat3: "#/chat", packs5: "#/jouer/boutique", comment5: "#/catalogue/vehicules", duel3: "#/duel", share3: "#/catalogue", like15: "#/catalogue", chat5: "chat.html", packs3: "#/jouer/cartes", daily3: "#/jouer/cartes", comment2: "#/catalogue", duel1: "#/duel", share1: "#/catalogue", lap1: "#/classement/chronos", like5: "#/catalogue", react3: "#/catalogue", vote1: "#/jouer/concours", trade1: "#/jouer/echanges", wish3: "#/jouer/cartes" }[id] || "#/jouer";
  }
  /** récupère d'un coup tous les défis terminés (un appel serveur par défi, l'un après l'autre) */
  let allRun = "";
  async function claimAll() {
    if (busy || !weekly) return; const list = weekly.items.concat(weekly.daily ? [weekly.daily] : []).filter((x) => x.done && !x.claimed); if (!list.length) return;
    busy = true; let dust = 0, packs = 0, ok = 0, err = "";
    for (let i = 0; i < list.length; i++) {
      allRun = (i + 1) + " / " + list.length; busyId = list[i].id; renderChallenges();
      try { const r = await window.MAGameAPI.call("claimChallenge", { id: list[i].id }); window.MACards.applyDoc(r.doc); list[i].claimed = true; ok++; dust += (r.reward && r.reward.dust) || 0; packs += ((r.reward && r.reward.bonus) || 0) + (r.perfect ? weekly.perfectBonus || 1 : 0); }
      catch (e) { err = (e && e.message) || "Erreur"; }
    }
    busy = false; busyId = ""; allRun = ""; renderChallenges(); paintChalDot();
    if (ok) C.toast(ok + " " + T(ok > 1 ? "défis récupérés" : "défi récupéré") + " : " + [dust ? "+" + dust + " " + T("cristaux") : "", packs ? "+" + packs + " " + T(packs > 1 ? "packs bonus" : "pack bonus") : ""].filter(Boolean).join(" · "), "ok");
    if (err) C.toast(err, "err");
    loadWeekly(true).then(renderChallenges).catch(() => {});
  }
  async function claim(id) {
    if (busy) return; busy = true; busyId = id; renderChallenges();
    try {
      const r = await window.MAGameAPI.call("claimChallenge", { id });
      window.MACards.applyDoc(r.doc);
      // affichage immédiat : on marque le défi comme récupéré sans attendre un second aller-retour serveur
      if (weekly) { const all = weekly.items.concat(weekly.daily ? [weekly.daily] : []); const it = all.find((x) => x.id === id); if (it) it.claimed = true; }
      C.toast(`🎯 Défi validé : ${rewardText(r.reward, true)}${r.perfect ? " · semaine parfaite : +1 pack bonus !" : ""}`, "ok");
      busy = false; busyId = ""; renderChallenges(); paintChalDot();
      loadWeekly(true).then(renderChallenges).catch(() => {});            // resynchronisation en arrière-plan
      return;
    } catch (e) { C.toast(e.message, "err"); }
    busy = false; busyId = ""; await loadWeekly(true); renderChallenges();
  }

  // ------------------------------------------------------------------ événements saisonniers (cartes à récupérer pendant une période)
  async function renderEvents() {
    const root = document.getElementById("play-hub-apercu"); if (!root || !C.user) return;
    let list = [];
    try {
      const snap = await C.db.collection("special_cards").where("claimable", "==", true).limit(10).get(), t = Date.now();
      list = snap.docs.map((d) => Object.assign({ id: d.id }, d.data())).filter((c) => c.active !== false && (!c.startsAtMs || t >= c.startsAtMs) && (!c.endsAtMs || t <= c.endsAtMs));
      const own = await Promise.all(list.map((c) => C.db.collection("special_grants").doc(c.id + "_" + C.user.uid).get().then((s) => s.exists && (s.data().serials || []).length).catch(() => false)));
      list = list.filter((c, i) => !own[i] && !(c.supply > 0 && (c.granted || 0) >= c.supply));
    } catch (_) { return; }
    if (!list.length || !C.Router.is("play", { tab: "apercu" })) return;
    root.querySelectorAll(".event-banner").forEach((n) => n.remove());
    const box = document.createElement("div"); box.className = "event-banner-wrap";
    box.innerHTML = list.map((c) => `<div class="event-banner" data-ev="${C.esc(c.id)}"><div class="event-txt"><small>Événement en cours</small><b>${C.esc(c.name)}</b><span>${C.esc(c.edition || "Carte spéciale")}${c.endsAtMs ? " · jusqu'au " + new Date(c.endsAtMs).toLocaleDateString("fr-FR") : ""}${c.supply ? " · " + Math.max(0, c.supply - (c.granted || 0)) + " restantes" : ""}</span></div><button type="button" class="cta-btn fill-btn" data-claim-ev="${C.esc(c.id)}">Récupérer ma carte</button></div>`).join("");
    root.prepend(box);
  }
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-claim-ev]"); if (!b || b.disabled) return;
    b.disabled = true;
    try {
      const r = await window.MAGameAPI.call("claimSpecial", { cardId: b.dataset.claimEv });
      C.toast("Carte « " + (r.name || "") + " » ajoutée à ta collection !", "ok");
      const w = b.closest(".event-banner"); if (w) w.remove();
    } catch (ex) { C.toast(ex.message || "Impossible de récupérer la carte.", "err"); b.disabled = false; }
  });

  // ------------------------------------------------------------------ vue d'ensemble
  const SVI = (d) => `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  /** « 11 catégories, 4 niveaux » : lu dans le moteur du jeu, donc toujours à jour */
  const quizBlurb = () => { const G = window.MAGameCore || {}, n = Object.keys(G.QCATS || {}).filter((k) => !(G.QSPECIAL || {})[k]).length || 11, l = Object.keys(G.QLEVELS || {}).length || 4, q = Math.floor(((G.QBANK || []).length || 600) / 100) * 100; return T("{n} catégories, {l} niveaux, {q}+ questions").replace("{n}", n).replace("{l}", l).replace("{q}", q); };
  const IC = (n) => SVI(window.MAEmoji ? window.MAEmoji.icon(n) : "");
  const HUBI = { fusion: IC("flask"), market: IC("cart"), wish: IC("star_o") };
    /** tuile illustrée (Histoire, Boutique, Jeux, Échanges, Défis) : dessin dans js/game/hub-art.js, titre en bas à gauche */
  const artTile = (key, href, title, sub, badge, cls, attrs) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return `<a class="hub-tile hub-art-tile ${key === "globe" || /hub-full/.test(cls || "") ? "hub-full" : "hub-art-s"} ${cls || ""}" href="${href}"${attrs ? " " + attrs : ""}>${A && A[key] ? A[key]() : ""}<span class="hub-txt"><b>${title}</b><small>${sub}</small></span>${badge ? `<span class="hub-badge">${badge}</span>` : ""}</a>`; };
  /** pages d'accueil des trois onglets de Jouer : de grandes tuiles, comme avant */
  async function renderHub(group) {
    group = group === "apercu" || group === "minijeux" || group === "cartes" || group === "troc" ? group : "communaute";
    const root = document.getElementById("play-hub-" + group); if (!root) return;
    const month = G.monthKey(), canDaily = (d) => d && d.lastPack !== G.dayKey();
    const tile = (href, ico, title, sub, badge, cls) => `<a class="hub-tile ${cls || ""}" href="${href}"><i class="hub-ico" aria-hidden="true">${ico}</i><b>${title}</b><small>${sub}</small>${badge ? `<span class="hub-badge">${badge}</span>` : ""}</a>`;
    const draw = (st) => {
      const html = group === "apercu" ? `<div class="hub-grid hub-grid-main">
        ${artTile("globe", "#/campagne", T("Histoire"), T("Avance pays par pays."), "")}
        ${artTile("cartes", "#/jouer/cartes", T("Cartes"), T("Ta collection."), "", "hub-full")}
        ${artTile("defisBig", "#/jouer/communaute", T("Défis"), T("Objectifs, concours, succès."), st.chalBadge, "hub-full")}
      </div>` : group === "cartes" ? `<div class="hub-grid">
        ${tile("#/jouer/collection", "🎴", T("Collection"), T("Albums et vitrine."), "", "hub-feature")}
        ${artTile("boutique", "#/jouer/boutique", T("Boutique"), T("Achète packs et cartes."), st.shopBadge)}
        ${artTile("echanges", "#/jouer/echanges", T("Échanges"), T("Échange tes doublons."), st.tradeBadge)}
        ${tile("#/fusion", HUBI.fusion, T("Fusion"), T("Fusionne tes doublons."), "")}
      </div>` : group === "troc" ? `<div class="hub-grid">
        ${artTile("echanges", "#/jouer/echanges", "Échanges", T("Échange tes doublons."), st.tradeBadge, "hub-feature")}
        ${tile("#/marche", HUBI.market, T("Marché"), T("Achète et vends."), "")}
        ${tile("#/souhaits", HUBI.wish, T("Souhaits"), T("Cartes recherchées."), "")}
      </div>` : group === "minijeux" ? `<div class="hub-grid">
        ${artTile("devine", "#/quiz/devine", T("Devine la voiture"), T("Une voiture par jour."), "")}
        ${artTile("duel", "#/duel", "Duel", T("Course en duel."), "")}
        ${artTile("quiz", "#/quiz", "Quiz", T("Dix questions autos."), "")}
        ${artTile("plusmoins", "#/plusmoins", T("Plus ou moins"), T("Compare les fiches."), "")}
        ${artTile("bataille", "#/jouer/minijeux", "Bataille", T("Contre l'IA ou un joueur."), "", "hub-full", 'data-battle-tile role="button"')}
      </div>` : `<div class="hub-grid hub-grid-main">
        ${artTile("persos", "#/jouer/defis", T("Défis personnels"), T("Semaine et saison."), st.chalBadge)}
        ${artTile("commu", "#/jouer/communautaires", T("Défis communautaires"), T("Concours des pilotes."), "")}
        ${artTile("succes", "#/succes", T("Succès"), T("Badges et récompenses."), "", "hub-full")}
      </div>`;
      // pas de re-dessin identique (sinon les tuiles rejouent leur animation d'entrée : effet de clignotement)
      if (root.dataset.h === html) return;
      const again = root.dataset.h !== undefined;
      root.dataset.h = html; root.classList.toggle("hub-redraw", again); root.innerHTML = html;
    };
    const st = { chal: G.weekChallenges(G.weekKey(Date.now())).length + " défis chaque lundi et un défi du jour", chalBadge: "", contest: "Concours photo et cartes créées par les pilotes", cards: "Tes cartes, albums et vitrine", shop: "Pack du jour, packs par pays", shopBadge: "", trade: "Échange tes doublons avec les pilotes", tradeBadge: "" };
    draw(st);
    if (group === "apercu") {
      if (window.MAReferral) window.MAReferral.mount(root);
      if (!C.user) return;
      const [col, trades, wk] = await Promise.all([
        window.MACards ? window.MACards.load().catch(() => null) : null,
        C.db.collection("trades").where("toUid", "==", C.user.uid).limit(60).get().then((s) => s.docs.filter((d) => d.data().status === "open").length).catch(() => 0),
        loadWeekly().catch(() => null)
      ]);
      if (col) { st.cards = `${window.MAGameCore.seenCount(col.owned)} / ${C.cars.length + window.MAGameCore.circuitRows().length + window.MAGameCore.LIVERIES.length} cartes · ${window.MA.dustIcon(13)} ${col.dust}`; st.shop = canDaily(col) ? "Ton pack du jour t'attend !" : "Packs, offres et roue"; st.shopBadge = canDaily(col) ? "1" : ""; }
      st.trade = trades ? `${trades} proposition${trades > 1 ? "s" : ""} à traiter` : "Échange tes doublons avec les pilotes"; st.tradeBadge = trades ? String(trades) : "";
      if (wk) { const done = wk.items.filter((x) => x.claimed).length, ready = readyCount(); st.chal = `${done} / ${wk.items.length} validés · fin dans ${remaining(wk.endsAt - Date.now())}`; st.chalBadge = ready ? String(ready) : ""; }
      if (window.MAHubExtra) window.MAHubExtra.day(col, trades, readyCount());
      if (C.Router.is("play", { tab: "apercu" })) { draw(st); renderEvents(); if (window.MAReferral) window.MAReferral.mount(root); }
      return;
    }
    if (group === "minijeux") return;
    if (group === "troc") {
      if (!C.user) return;
      const trades = await C.db.collection("trades").where("toUid", "==", C.user.uid).limit(60).get().then((s) => s.docs.filter((d) => d.data().status === "open").length).catch(() => 0);
      st.trade = trades ? `${trades} proposition${trades > 1 ? "s" : ""} à traiter` : "Échange tes doublons avec les pilotes"; st.tradeBadge = trades ? String(trades) : "";
      if (C.Router.is("play", { tab: "troc" })) draw(st);
      return;
    }
    if (group === "cartes") {
      if (!C.user) return;
      const col = await window.MACards.load().catch(() => null);
      if (col) { st.cards = `${window.MAGameCore.seenCount(col.owned)} / ${C.cars.length + window.MAGameCore.circuitRows().length + window.MAGameCore.LIVERIES.length} cartes · ${window.MA.dustIcon(13)} ${col.dust}`; st.shop = canDaily(col) ? "Ton pack du jour t'attend !" : "Packs par pays et offres du jour"; st.shopBadge = canDaily(col) ? "1" : col.bonus ? String(col.bonus) : ""; }
      if (C.Router.is("play", { tab: "cartes" })) draw(st);
      return;
    }
    renderEvents(); if (window.MAReferral) window.MAReferral.mount(root);
    if (!C.user) return;
    const [wk, contest] = await Promise.all([loadWeekly(), C.db.collection("contests").doc(month).get().then((s) => (s.exists ? s.data() : null)).catch(() => null)]);
    if (wk) { const done = wk.items.filter((x) => x.claimed).length, ready = readyCount(); st.chal = `${done} / ${wk.items.length} validés · fin dans ${remaining(wk.endsAt - Date.now())}`; st.chalBadge = ready ? String(ready) : ""; }
    if (contest) st.contest = contest.status === "open" ? `Thème : « ${contest.theme} »` : `Concours de ${G.monthLabel(month)} terminé`;
    if (C.Router.is("play", { tab: "communaute" })) { draw(st); renderEvents(); if (window.MAReferral) window.MAReferral.mount(root); }
  }

  /** pastille sur « Boutique » quand le pack du jour est disponible */
  async function paintShopDot() {
    const a = document.querySelector('.play-subtabs a[href="#/jouer/boutique"]'), pd = document.getElementById("touch-play-dot");
    if (!C.user || !window.MACards) { if (pd) pd.hidden = true; return; }
    let d = null; try { d = await window.MACards.load(); } catch (_) { return; }
    const on = !!d && (d.lastPack !== G.dayKey() || d.bonus > 0);
    const root = document.documentElement;
    if (pd) pd.hidden = !(on || root.hasAttribute("data-chal-ready") || root.hasAttribute("data-badge-ready"));
    if (!a) return;
    a.classList.toggle("has-dot", on); a.title = on ? "Ton pack du jour t'attend !" : "";
  }

  // ------------------------------------------------------------------ actions signalées au serveur (duel, quiz, partage)
  const sentAt = {};
  function log(type) {
    if (!C.user || !window.MAGameAPI || Date.now() - (sentAt[type] || 0) < 20000) return;
    sentAt[type] = Date.now();
    window.MAGameAPI.call("logAction", { type }).then(() => { weeklyAt = 0; }).catch(() => {});
  }

  /** ouvrir la fiche de la voiture de la semaine valide le défi « Découvre la fiche » */
  async function logFeatView(carId) {
    if (!C.user || !window.MAGameAPI || !carId) return;
    if (sentAt.featview === carId) return;
    const w = await loadWeekly(false);
    if (!w || !w.featured || !w.featured.car || w.featured.car.id !== carId) return;
    sentAt.featview = carId;
    window.MAGameAPI.call("logAction", { type: "featview", carId }).then(() => { weeklyAt = 0; }).catch(() => { sentAt.featview = ""; });
  }

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = Object.create(ctx);
    ctx.Router.register("car", { enter: (p) => { setTimeout(() => logFeatView(p.id), 1500); } });
    ctx.Router.register("play", { enter: async (p) => {
      clearInterval(tick);
      setTimeout(paintShopDot, 80);
      if (p.tab === "apercu" || p.tab === "minijeux" || p.tab === "troc" || p.tab === "communaute") renderHub(p.tab);
      else if (p.tab === "defis") { renderChallenges(); await loadWeekly(true); renderChallenges(); paintChalDot(); tick = setInterval(() => { const el = document.getElementById("chal-left"); if (el && weekly) el.textContent = remaining(weekly.endsAt - Date.now()); else clearInterval(tick); }, 30000); }
    } });
    document.addEventListener("ma:auth", () => { weekly = null; weeklyAt = 0; const cur = ["apercu", "minijeux", "troc", "communaute"].find((k) => ctx.Router.is("play", { tab: k })); if (cur) renderHub(cur); else if (ctx.Router.is("play", { tab: "defis" })) { renderChallenges(); loadWeekly(true).then(renderChallenges).catch(() => {}); } });
    document.addEventListener("click", (e) => { const c = e.target.closest("[data-chal-claim]"); if (c) claim(c.dataset.chalClaim); else if (e.target.closest("[data-chal-all]")) claimAll(); });
    document.addEventListener("ma:duel-done", () => log("duel"));
    document.addEventListener("ma:shared", () => log("share"));
    document.addEventListener("ma:cards", () => { weeklyAt = 0; paintShopDot(); paintBadgeDot(); });
    document.addEventListener("ma:chalready", () => paintShopDot());
    document.addEventListener("ma:game", () => paintBadgeDot());
    document.addEventListener("ma:badgeclaim", () => paintBadgeDot());
    document.addEventListener("ma:auth", () => { setTimeout(() => { if (C.user) loadWeekly(true).then(paintChalDot); else paintChalDot(); }, 1500); });
    setTimeout(() => { if (C.user) loadWeekly().then(paintChalDot).catch(() => {}); paintBadgeDot(); }, 4000);
    document.addEventListener("ma:auth", () => { badgeInit = ""; setTimeout(paintBadgeDot, 2500); });
    document.addEventListener("ma:route", () => setTimeout(() => { paintShopDot(); paintBadgeDot(); }, 120));
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-battle-tile]"); if (!b) return;
    e.preventDefault();
    if (!window.MABattle) { location.hash = "#/jouer/collection"; return; }
    Promise.resolve(window.MACards && window.MACards.load ? window.MACards.load() : null).catch(() => {}).then(() => window.MABattle.open());
  });
})();