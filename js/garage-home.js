/**
 * MOTORAUTO — tableau de bord du pilote connecté, affiché sur SON profil (page « Pilote », #pilot-garage) :
 * bouton dynamique (pack du jour, roue, défis, succès…), cristaux, série, collection, défi du jour, raccourcis et amis en ligne.
 * L'accueil n'a plus ce résumé ; les visiteurs d'un profil ne le voient pas. Rien n'est écrit : on lit seulement la collection et les stats.
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  let C = null, last = "";
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s);
  const nf = (n) => Number(n || 0).toLocaleString("fr-FR");
  /** illustrations du profil : les mêmes que partout (js/game/hub-art.js) */
  const HA = (k) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && A[k] ? A[k]() : ""; };
  const artOf = (k) => `<span class="gh-art" aria-hidden="true">${HA(k)}</span>`;
  const CTA_ART = { pack: "packJour", wheel: "roue", flag: "persos", trophy: "succes", bonus: "packBonus", calm: "albums" };
  /** vrai seulement sur son propre profil */
  function onOwn() {
    const r = C && C.Router && C.Router.current(), u = C && C.user; return !!(r && r.name === "pilot" && u && r.params.uid === u.uid);
  }
  /** profil d'un autre pilote, ou déconnexion : le tableau de bord disparaît et le profil reprend sa présentation publique */
  function dress() {
    const own = onOwn(), pg = document.getElementById("public-profile-modal"), box = document.getElementById("pilot-garage");
    if (pg) pg.classList.toggle("is-own", own);
    if (box && !own) { box.hidden = true; box.innerHTML = ""; last = ""; const t = document.getElementById("pub-own-tiles"); if (t) t.innerHTML = ""; }
    return own;
  }
  /** menus de l'accueil : fermés par défaut pour le pilote connecté (sauf choix déjà fait), toujours ouverts pour un visiteur */
  function homeAcc(garage) {
    const A = window.MAAcc; if (!A) return;
    document.querySelectorAll("#page-home details.home-acc[data-acc]").forEach((d) => {
      if (!garage) { A.quiet(d, true); return; }
      let saved = null; try { saved = localStorage.getItem("ma_acc_" + d.dataset.acc); } catch (_) { /* ignoré */ }
      if (saved === null) A.quiet(d, false);
    });
  }
  /** compte à rebours jusqu'au prochain pack du jour (minuit, heure de Paris) */
  let cdT = null;
  function nextMidnight() {
    const now = Date.now(), k = G.dayKey(now);
    for (let h = 1; h <= 30; h++) { const t = now + h * 3600000; if (G.dayKey(t) !== k) return G.parisMidnight(G.dayKey(t)); }
    return now + 86400000;
  }
  function countdown(on) {
    if (cdT) { clearInterval(cdT); cdT = null; }
    if (!on) return;
    const end = nextMidnight(), pad = (n) => String(n).padStart(2, "0");
    const tick = () => {
      const el = document.querySelector("[data-gh-cd]"); if (!el) return;
      const d = Math.max(0, end - Date.now()), h = Math.floor(d / 3600000), m = Math.floor(d % 3600000 / 60000), s = Math.floor(d % 60000 / 1000);
      el.textContent = pad(h) + ":" + pad(m) + ":" + pad(s);
      if (d <= 0) { clearInterval(cdT); cdT = null; last = ""; paint(); }
    };
    tick(); cdT = setInterval(tick, 1000);
  }
  /** pilotes suivis : pastilles « en ligne » (présence réciproque, voir js/social/presence.js) */
  let frFor = "";
  async function friends() {
    const box = document.getElementById("gh-friends"); if (!box || !C.user || !C.db) return;
    const me = C.user.uid;
    if (frFor === me && box.dataset.done === "1") return;
    try {
      const f = await C.db.collection("users").doc(me).collection("following").limit(40).get();
      const ids = f.docs.map((d) => d.id).slice(0, 24); if (!ids.length) { frFor = me; box.dataset.done = "1"; return; }
      const rows = await Promise.all(ids.map(async (uid) => {
        let u = {}, pr = null;
        try { const d = await C.db.collection("users").doc(uid).get(); u = d.exists ? d.data() : {}; } catch (_) { /* ignoré */ }
        try { pr = window.MAPresence ? await window.MAPresence.get(uid) : null; } catch (_) { /* ignoré */ }
        return { uid, name: u.username || u.pseudo || "", photo: u.photoURL || u.avatar || "", on: !!(pr && pr.online) };
      }));
      const on = rows.filter((r) => r.on && r.name).slice(0, 8);
      frFor = me; box.dataset.done = "1";
      if (!on.length) return;
      box.innerHTML = `<span class="gh-lab">${T("Amis en ligne")}</span><div class="gh-fr">${on.map((r) => `<a class="gh-av" href="#/pilote/${encodeURIComponent(r.uid)}" title="${C.esc(r.name)}">${r.photo ? `<img src="${C.esc(C.safeUrl(r.photo) || "")}" alt="" data-fallback="avatar">` : `<span>${C.esc(r.name.slice(0, 1).toUpperCase())}</span>`}<i class="gh-dot"></i></a>`).join("")}</div>`;
      box.hidden = false;
    } catch (_) { /* règles non publiées ou hors ligne : on n'affiche rien */ }
  }
  // un seul dessin à la fois : plusieurs paint() qui se chevauchaient (entrée de page, minuterie, intervalle) créaient chacun leur bandeau → doublons
  let painting = false, again = false;
  async function paint() {
    if (painting) { again = true; return; }
    painting = true;
    try { await paint1(); } finally { painting = false; if (again) { again = false; setTimeout(paint, 80); } }
  }
  async function paint1() {
    if (!C) return;
    try { await C.authReady; } catch (_) { /* ignoré */ }
    const own = dress(), root = document.documentElement;
    if (!C.user) { homeAcc(false); root.classList.remove("ma-garage"); try { localStorage.removeItem("ma_in"); } catch (_) { /* ignoré */ } last = ""; return; }
    try { localStorage.setItem("ma_in", "1"); } catch (_) { /* ignoré */ }
    root.classList.add("ma-garage"); homeAcc(true);
    if (!own) { countdown(false); return; }
    if (!window.MACards || !window.MAGame) return;
    let doc = window.MACards.mine();
    if (!doc) { try { doc = await window.MACards.load(false); } catch (_) { doc = null; } }
    if (!doc) doc = { dust: 0, count: 0, lastPack: "", bonus: 0 };
    if (!C.user) return;   // déconnexion pendant le chargement : on ne dessine rien (sinon « n.user.uid » sur null)
    const me = C.user.uid;
    let st = { xp: 0, days: 0 };
    try { await window.MAGame.loadAll(); st = window.MAGame.statsOf(me); } catch (_) { /* stats indisponibles */ }
    if (!C.user) return;
    const total = (C.cars ? C.cars.length : 0) + (G.CIRCUIT_CARDS ? G.CIRCUIT_CARDS.length : 0) + (G.LIVERIES ? G.LIVERIES.length : 0);
    const day = window.MAGame.day(), canDaily = doc.lastPack !== day, bonus = Number(doc.bonus) || 0;
    const rootEl = document.documentElement, wheelReady = doc.wheelDay !== day, chalReady = rootEl.hasAttribute("data-chal-ready"), badgeReady = rootEl.hasAttribute("data-badge-ready");
    const sig = [me, wheelReady ? 1 : 0, chalReady ? 1 : 0, badgeReady ? 1 : 0, st.xp, st.days, doc.dust, doc.count, doc.lastPack, bonus, total, Math.floor((nextMidnight() - Date.now()) / 60000 / 15)].join("|");
    const box = document.getElementById("pilot-garage"); if (!box || !onOwn()) return;   // page quittée pendant le chargement
    if (sig === last && box.innerHTML) return; last = sig;
    const cta = canDaily ? { k: "pack", ready: 1, lab: T("Pack du jour"), t: T("Ouvrir mon pack du jour"), href: "#/jouer/boutique" }
      : wheelReady ? { k: "wheel", ready: 1, lab: T("Roue du jour"), t: T("Lancer la roue du jour"), href: "#/jouer/cartes" }
      : chalReady ? { k: "flag", ready: 1, lab: T("Défis prêts"), t: T("Récupérer mes défis"), href: "#/jouer/defis" }
      : badgeReady ? { k: "trophy", ready: 1, lab: T("Succès prêts"), t: T("Récupérer mes succès"), href: "#/succes" }
      : bonus > 0 ? { k: "bonus", ready: 1, lab: T("Pack bonus"), t: T("Ouvrir un pack bonus") + " (" + bonus + ")", href: "#/jouer/boutique" }
      : { k: "calm", ready: 0, lab: T("Prochain pack dans") + ' <span data-gh-cd>--:--:--</span>', t: T("Voir ma collection"), href: "#/jouer/collection" };
    const nd = st.days || 0, pct = total ? Math.min(100, Math.round((doc.count / total) * 100)) : 0;
    const left = nextMidnight() - Date.now(), alertTxt = canDaily && left > 0 && left <= 6 * 3600000
      ? T("Plus que") + " " + (left < 3600000 ? Math.max(1, Math.ceil(left / 60000)) + " min" : Math.ceil(left / 3600000) + " h") : "";
    box.innerHTML = `<a class="gh-cta gh-cta2 dyn-${cta.k}${cta.ready ? " ready" : ""}" href="${cta.href}"><span class="gh-cta-art" aria-hidden="true">${HA(CTA_ART[cta.k])}</span><span class="gh-cta-t"><small>${alertTxt || cta.lab}</small><b>${cta.t}</b></span></a>`;
    const tiles = document.getElementById("pub-own-tiles"); if (tiles) tiles.innerHTML = `<div class="gh-grid">
        <a class="gh-tile" href="#/jouer/boutique">${artOf("cristaux")}<span class="gh-lab">${T("Cristaux")}</span><b class="gh-num">${nf(doc.dust)}</b></a>
        <a class="gh-tile" href="#/jouer/cadres">${artOf("serie")}<span class="gh-lab">${T("Série")}</span><b class="gh-num">${nf(nd)}<i>${T(nd > 1 ? "jours" : "jour")}</i></b></a>
        <a class="gh-tile" href="#/jouer/collection">${artOf("albums")}<span class="gh-lab">${T("Collection")}</span><b class="gh-num">${pct}<i>%</i></b><small>${nf(doc.count)} / ${nf(total)}</small></a>
        <a class="gh-tile gh-chal-link" href="#/jouer/defis">${artOf("drapeau")}<span class="gh-lab">${T("Défi du jour")}</span><b class="gh-num gh-txt">${T("Relève le défi")}</b></a>
      </div>`;
    if (!document.getElementById("gh-friends")) box.insertAdjacentHTML("beforeend", '<div class="gh-friends" id="gh-friends" hidden></div>');
    box.hidden = false;
    countdown(cta.k === "calm");
    friends();
  }
  /** « À la une » : titre de la dernière nouveauté publiée */
  function latestNews() {
    const t = document.getElementById("hn-latest-t"); if (!t) return;
    try {
      const seed = (window.MA_NEWS_SEED || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
      const ti = seed && seed.fr && seed.fr.title; if (ti) t.textContent = (T("Dernière nouveauté")) + " : " + ti;
    } catch (_) { /* libellé par défaut */ }
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    ctx.Router.register("home", { enter: () => { setTimeout(paint, 50); latestNews(); } });
    ctx.Router.register("pilot", { enter: () => { dress(); paint(); } });
    document.addEventListener("ma:auth", () => setTimeout(paint, 60));
    latestNews();
    setTimeout(paint, 1500);
    setInterval(() => { if (!document.hidden && onOwn()) paint(); }, 4000);
    // défis ou succès à récupérer : le bouton change tout de suite, sans attendre la minuterie
    try { new MutationObserver(() => { if (onOwn()) paint(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-chal-ready", "data-badge-ready"] }); } catch (_) { /* ignoré */ }
  });
})();

/** écran de chargement : retiré dès que le catalogue et la connexion sont prêts (ou après 8 s au plus) */
(function () {
  "use strict";
  const el = () => document.getElementById("boot-splash");
  let gone = false, t0 = Date.now();
  function hide() {
    if (gone) return; gone = true; const e = el(); if (!e) return;
    const min = document.documentElement.classList.contains("splash-ran") ? 600 : 1700;   // le tracé du logo dure ~1,6 s
    const wait = Math.max(0, min - (Date.now() - t0));
    setTimeout(() => { e.classList.add("out"); setTimeout(() => e.remove(), 520); }, wait);
  }
  setTimeout(hide, 8000);
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    Promise.all([ctx.authReady, ctx.catReady]).then(() => setTimeout(hide, 250), hide);
  });
})();
