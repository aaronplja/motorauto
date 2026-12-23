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
  const rewardText = (r, plain) => [r.dust ? `+${r.dust} ${plain ? "cristaux" : window.MA.dustIcon(14)}` : "", r.bonus ? `🎁 ${r.bonus} pack` : ""].filter(Boolean).join(" ");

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
      if (d && window.MAGame) { const done = new Set(d.bclaimed || []); n = window.MAGame.statsOf(C.user.uid).badges.filter((id) => !done.has(id)).length; }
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
  /** un bloc repliable (l'état ouvert / fermé est retenu par appareil) */
  const chalAcc = (key, title, sum, def, body) => window.MAAcc ? window.MAAcc.o(key, title, sum, def, "chal-acc") + body + window.MAAcc.c : `<section class="chal-acc"><h3 class="sec-title">${title}</h3>${body}</section>`;
  function renderChallenges() {
    const root = document.getElementById("challenges-root"); if (!root) return;
    if (!C.user) { delete root.dataset.h; root.innerHTML = `<div class="empty-note">Connecte-toi pour relever les défis de la semaine.<br><button type="button" class="cta-btn fill-btn mt" data-action="open-auth">Me connecter</button></div>`; return; }
    if (!weekly) { delete root.dataset.h; root.innerHTML = weeklyErr ? `<div class="empty-note error">${C.esc(weeklyErr)}</div>` : `<div class="tcg-skeleton" aria-busy="true"><i></i><i></i><i></i></div>`; return; }
    const esc = C.esc, done = weekly.items.filter((x) => x.claimed).length;
    const dl = weekly.daily, dpct = dl ? Math.round((dl.value / dl.goal) * 100) : 0;
    const dailyHtml = dl ? chalAcc("chal-daily", "Défi du jour", dl.claimed ? "Récupéré · un nouveau demain" : dl.done ? "Prêt à récupérer" : "1 nouveau défi chaque jour, à minuit", true, `
      <article class="chal ${dl.claimed ? "claimed" : dl.done ? "ready" : ""}"><span class="chal-ico" aria-hidden="true">${dl.icon}</span>
        <div class="chal-main"><b>${esc(dl.label)}</b><div class="xp-bar small" aria-hidden="true"><i style="width:${dpct}%"></i></div><small>${dl.value} / ${dl.goal} · récompense ${rewardText(dl.reward)}</small></div>
        ${dl.claimed ? `<span class="chal-done">✓ Récupéré</span>` : dl.done ? `<button type="button" class="cta-btn fill-btn compact-btn${busyId === dl.id ? " ma-busy" : ""}" data-chal-claim="${esc(dl.id)}" ${busy ? "disabled" : ""}>Récupérer</button>` : `<a class="cta-btn btn-ghost compact-btn" href="${hintOf(dl.id)}">Y aller</a>`}</article>`) : "";
    const nReady = readyCount(), allBtn = nReady || allRun ? `<button type="button" class="cta-btn fill-btn claim-all" data-chal-all ${busy ? "disabled" : ""}>${allRun ? T("Récupération…") + " " + allRun : T("Tout récupérer") + " (" + nReady + ")"}</button>` : "";
    const html = allBtn + dailyHtml + chalAcc("chal-week", "Défis de la semaine", `${done} / ${weekly.items.length} récupérés · <b id="chal-left">${remaining(weekly.endsAt - Date.now())}</b> restantes`, true, `
      <div class="xp-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${weekly.items.length}" aria-valuenow="${done}"><i style="width:${(done / weekly.items.length) * 100}%"></i></div>
      <div class="chal-list">${weekly.items.map((x) => {
        const pct = Math.round((x.value / x.goal) * 100);
        return `<article class="chal ${x.claimed ? "claimed" : x.done ? "ready" : ""}"><span class="chal-ico" aria-hidden="true">${x.icon}</span>
          <div class="chal-main"><b>${esc(x.label)}</b><div class="xp-bar small" aria-hidden="true"><i style="width:${pct}%"></i></div><small>${x.value} / ${x.goal} · récompense ${rewardText(x.reward)}</small></div>
          ${x.claimed ? `<span class="chal-done">✓ Récupéré</span>` : x.done ? `<button type="button" class="cta-btn fill-btn compact-btn${busyId === x.id ? " ma-busy" : ""}" data-chal-claim="${esc(x.id)}" ${busy ? "disabled" : ""}>Récupérer</button>` : `<a class="cta-btn btn-ghost compact-btn" href="${hintOf(x.id)}">Y aller</a>`}</article>`;
      }).join("")}</div>
      <p class="sec-lead">Les ${weekly.items.length} défis validés dans la semaine rapportent <b>${weekly.perfectBonus} pack bonus</b> en plus.</p>`);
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
  const HUBI = {globe: SVI('<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.6 2.4 3.9 5.4 3.9 9S14.600 18.600 12 21c-2.600-2.400-3.900-5.400-3.900-9S9.400 5.400 12 3z"/>'),guess: SVI('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/><path d="M9.2 9.4a2 2 0 1 1 2.8 1.8c-.6.3-1 .8-1 1.5"/>'),tf: SVI('<path d="M4 12.5l4 4 6-8"/><path d="M15.5 15.5l5 5M20.5 15.5l-5 5"/>'),cards: SVI('<rect x="5" y="3.5" width="11" height="15" rx="2.2"/><path d="M9 20.5h8a2.2 2.2 0 0 0 2.2-2.2V8"/>'),games: SVI('<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 10v5M5.5 12.5h5"/><circle cx="15.5" cy="11.5" r=".7"/><circle cx="17.8" cy="13.8" r=".7"/>'),swap: SVI('<path d="M4 8h14l-3-3M20 16H6l3 3"/>'),target: SVI('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>'),shop: SVI('<path d="M5 8h14l-1.2 11H6.2z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),fusion: SVI('<circle cx="7" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><path d="M7 10v2c0 2 5 2 5 6M17 10v2c0 2-5 2-5 6"/><circle cx="12" cy="20" r="1.4"/>'),market: SVI('<path d="M3 10l2-5h14l2 5"/><path d="M4 10v10h16V10"/><path d="M9 20v-6h6v6"/>'),wish: SVI('<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/>'),pm: SVI('<path d="M4 18l5-6 4 3 7-9"/><path d="M15 6h5v5"/>'),quiz: SVI('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1 1-1.1 1.8"/><circle cx="12" cy="17" r=".6"/>'),ach: SVI('<circle cx="12" cy="9" r="5.5"/><path d="M8.5 14L7 21l5-3 5 3-1.5-7"/>'),time: SVI('<path d="M3 12h18"/><circle cx="7" cy="12" r="2"/><circle cx="14" cy="12" r="2"/><path d="M7 10V6M14 14v4"/>'),news: SVI('<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 8h3v9a2 2 0 0 1-2 2"/><path d="M8 9h5M8 13h5"/>')};
  /** Illustration du bouton « Cartes » : trois cartes à la forme du site et la berline de référence, entièrement coloriées par le thème (voir .hub-art dans plus.css) */
  const CH = "-75,-105 61.5,-105 75,-93.5 75,105 -61.5,105 -75,93.5", BAND = "-75,-105 61.5,-105 75,-93.5 75,-89 -75,-89";
  /** la voiture de référence vient de window.MAEmoji.car (emoji-icons.js) : un seul dessin pour tout le site */
  const CAR = () => window.MAEmoji.car;
  const carLine = (k) => { const c = CAR(); return `<g class="${k}" transform="translate(-67.6 -89.4) scale(.2)"><path d="${c.body}"/><path d="${c.win}"/>${c.wheels.map((w) => `<circle cx="${w[0]}" cy="${w[1]}" r="${c.wr}"/>`).join("")}</g>`; };
  const cardsArt = () => { const c = CAR(); return `<svg class="hub-art" viewBox="326 28 342 248" aria-hidden="true" focusable="false">
    <g class="ha-dots"><circle cx="340" cy="52" r="2.2"/><circle cx="362" cy="52" r="2.2"/><circle cx="384" cy="52" r="2.2"/><circle cx="340" cy="74" r="2.2"/><circle cx="362" cy="74" r="2.2"/><circle cx="384" cy="74" r="2.2"/></g>
    <g transform="translate(412 160) rotate(-14) scale(.86)"><polygon class="ha1" points="${CH}"/><rect class="ha1w" x="-64" y="-90" width="128" height="80" rx="6"/>${carLine("ha1c")}<rect class="ha1b" x="-64" y="10" width="72" height="9" rx="4.5"/><rect class="ha1t" x="-64" y="30" width="110" height="6" rx="3"/><rect class="ha1t" x="-64" y="46" width="90" height="6" rx="3"/></g>
    <g transform="translate(580 160) rotate(14) scale(.86)"><polygon class="ha2" points="${CH}"/><rect class="ha2w" x="-64" y="-90" width="128" height="80" rx="6"/>${carLine("ha2c")}<rect class="ha2b" x="-64" y="10" width="72" height="9" rx="4.5"/><rect class="ha2t" x="-64" y="30" width="110" height="6" rx="3"/><rect class="ha2t" x="-64" y="46" width="90" height="6" rx="3"/></g>
    <g transform="translate(496 150) rotate(-2)"><polygon class="ha3" points="${CH}"/><polygon class="ha3band" points="${BAND}"/><rect class="ha3w" x="-64" y="-80" width="128" height="86" rx="6"/>
      <g class="ha3c" transform="translate(-67.6 -86.4) scale(.2)"><path class="ha3a" d="${c.body}"/><path class="ha3g" d="${c.win}"/><path class="ha3l" d="${c.tail}"/>${c.wheels.map((w) => `<circle class="ha3o" cx="${w[0]}" cy="${w[1]}" r="${c.wr}"/><circle class="ha3h" cx="${w[0]}" cy="${w[1]}" r="${c.hr}"/>`).join("")}</g>
      <rect class="ha3b" x="-64" y="20" width="64" height="9" rx="4.5"/><rect class="ha3t" x="-64" y="38" width="104" height="6" rx="3"/><rect class="ha3t" x="-64" y="52" width="82" height="6" rx="3"/><rect class="ha3p1" x="-64" y="72" width="36" height="16" rx="8"/><rect class="ha3p2" x="-22" y="72" width="36" height="16" rx="8"/>
      <polygon class="ha3in" points="-71,-101 60.6,-101 71,-92 71,101 -60.6,101 -71,92"/></g>
  </svg>`; };
  const cardsTile = (sub) => `<a class="hub-tile hub-full hub-art-tile" href="#/jouer/cartes">${cardsArt()}<span class="hub-txt"><b>${T("Cartes")}</b><small>${sub}</small></span></a>`;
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
        ${cardsTile(T("Ta collection."))}
        ${artTile("globe", "#/campagne", T("Histoire"), T("Avance pays par pays."), "")}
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
        ${artTile("bataille", "#/jouer/minijeux", "Bataille", T("Contre l'IA ou un joueur."), "", "", 'data-battle-tile role="button"')}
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
      if (col) { st.cards = `${col.count} / ${C.cars.length + window.MAGameCore.CIRCUIT_CARDS.length + window.MAGameCore.LIVERIES.length} cartes · ${window.MA.dustIcon(13)} ${col.dust}`; st.shop = canDaily(col) ? "Ton pack du jour t'attend !" : "Packs, offres et roue"; st.shopBadge = canDaily(col) ? "1" : ""; }
      st.trade = trades ? `${trades} proposition${trades > 1 ? "s" : ""} à traiter` : "Échange tes doublons avec les pilotes"; st.tradeBadge = trades ? String(trades) : "";
      if (wk) { const done = wk.items.filter((x) => x.claimed).length, ready = wk.items.filter((x) => x.done && !x.claimed).length; st.chal = `${done} / ${wk.items.length} validés · fin dans ${remaining(wk.endsAt - Date.now())}`; st.chalBadge = ready ? String(ready) : ""; }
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
      if (col) { st.cards = `${col.count} / ${C.cars.length + window.MAGameCore.CIRCUIT_CARDS.length + window.MAGameCore.LIVERIES.length} cartes · ${window.MA.dustIcon(13)} ${col.dust}`; st.shop = canDaily(col) ? "Ton pack du jour t'attend !" : "Packs par pays et offres du jour"; st.shopBadge = canDaily(col) ? "1" : col.bonus ? String(col.bonus) : ""; }
      if (C.Router.is("play", { tab: "cartes" })) draw(st);
      return;
    }
    renderEvents(); if (window.MAReferral) window.MAReferral.mount(root);
    if (!C.user) return;
    const [wk, contest] = await Promise.all([loadWeekly(), C.db.collection("contests").doc(month).get().then((s) => (s.exists ? s.data() : null)).catch(() => null)]);
    if (wk) { const done = wk.items.filter((x) => x.claimed).length, ready = wk.items.filter((x) => x.done && !x.claimed).length; st.chal = `${done} / ${wk.items.length} validés · fin dans ${remaining(wk.endsAt - Date.now())}`; st.chalBadge = ready ? String(ready) : ""; }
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