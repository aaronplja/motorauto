/**
 * MOTORAUTO — profil public d'un pilote : réseaux sociaux, chiffres clés, vitrine de cartes et onglets de section.
 * Appelé par app.js (renderPublicProfile) ; toutes les données viennent de documents publics (users, collections).
 */
(function () {
  "use strict";
  const G = window.MAGameCore;
  const WEIGHT = { mine: 0, mythic: 7, special: 6, shiny: 5, legendary: 4, epic: 3, rare: 2, common: 1 };
  let token = 0, shown = "";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const T = (x) => (window.MAI18n ? window.MAI18n.t(x) : x), calm = () => document.documentElement.dataset.anim === "reduced" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("[data-pfl-card]") && window.MAPilotCard) window.MAPilotCard.open(); });

  // ---------------------------------------------------------------- bannière : d'abord la couleur, puis la photo apparaît en fondu une fois prête (jamais par bandes)
  window.MA.cover = function (el, url, who) {
    if (el.dataset.src === (url || "") && el.dataset.who === who) return; const same = el.dataset.who === who; el.dataset.src = url || ""; el.dataset.who = who;
    const mine = () => el.dataset.src === url && el.dataset.who === who; if (!same || !url) el.replaceChildren(); el.classList.toggle("wait", !!url); if (!url) return;
    const im = new Image(), now = performance.now(), put = () => {
      if (!mine()) return; const n = document.createElement("i"); n.style.backgroundImage = `url("${url}")`; if (!calm()) n.className = performance.now() - now < 90 ? "in fast" : "in";   // déjà en mémoire : fondu très court
      el.appendChild(n); setTimeout(() => { if (!mine()) return; el.classList.remove("wait"); while (el.firstElementChild && el.firstElementChild !== n) el.firstElementChild.remove(); }, calm() ? 0 : 1000);
    };
    im.src = url; im.decode().then(put, () => { if (im.naturalWidth) put(); else if (mine()) el.classList.remove("wait"); });
  };
  function ctx() { return window.MAApp && window.MAApp.ctx ? window.MAApp.ctx() : null; }

  async function render(uid, data) {
    const my = ++token, same = shown === uid; shown = "";   // même pilote : la page reste affichée pendant l'actualisation
        { const pr = $("pub-presence"); if (pr) { if (!same) pr.hidden = true; if (window.MAPresence) window.MAPresence.get(uid).then((v) => { if (my !== token || !v) return; pr.textContent = v.text; pr.className = "presence-line" + (v.online ? " on" : ""); pr.hidden = false; }); } }
    const soc = $("pub-socials"); if (soc) soc.innerHTML = window.MANets ? window.MANets.html(data, esc) : "";
    if (window.MAIcons) window.MAIcons.apply($("public-profile-modal"));
    const ring = $("pub-carac-ring"), vit = $("pub-vitrine"), sc = $("pub-stat-cards");
    if (!same) { if (ring) { ring.style.setProperty("--p", "0%"); ring.querySelector("b").textContent = "–"; } }
    if (sc && !same) sc.querySelector("b").textContent = "–";
    if (vit && !same) vit.innerHTML = `<div class="skel-wrap" aria-busy="true"><i class="skel" style="height:64px"></i><i class="skel" style="height:64px"></i><i class="skel" style="height:64px;width:70%"></i></div>`;
    const C = ctx(); if (!C || !window.MACards) { if (vit) vit.innerHTML = ""; return; }
    let col = null;
    try {
      await window.MACards.loadSpecials();
      const snap = await C.db.collection("collections_public").doc(uid).get();
      col = snap.exists ? snap.data() : null;
    } catch (_) { col = null; }
    if (my !== token) return;
    const owned = col && col.owned ? col.owned : {};
    const ids = Object.keys(owned).filter((k) => owned[k] > 0).map((id) => window.MACards.cardObj(id)).filter(Boolean);
    if (sc) sc.querySelector("b").textContent = String(col ? col.count || ids.length : 0);
    try {
      if (window.MAGame) {
        const all = await window.MAGame.loadAll(false), s = window.MAGame.statsOf(uid);
        if (s) {
          const L = G.levelOf(s.xp), nf = (n) => Math.round(n).toLocaleString("fr-FR");
          const ranked = Array.from(all.map.values()).filter((x) => all.users.has(x.uid) && x.xp > 0).sort((a, b) => b.xp - a.xp);
          const rank = ranked.findIndex((x) => x.uid === uid) + 1;
          if (ring) { ring.style.setProperty("--p", L.pct + "%"); ring.querySelector("b").textContent = String(L.level.n); $("pub-carac-sub").textContent = L.level.name; $("pub-carac-xp").textContent = `${nf(s.xp)} XP${L.next ? ", " + T("encore") + " " + nf(L.toNext) + " " + T("pour le niveau") + " " + L.next.n : ""}${rank ? ", n° " + rank + " " + T("au classement") : ""}`; $("pub-carac-bar").style.width = Math.max(3, L.pct) + "%"; }
          { const st = $("pub-profile-subtitle"); if (st) st.textContent = L.level.name; }
        }
      }
    } catch (_) { /* niveau indisponible */ }
    if (my !== token) return;
    shown = uid;
    if (!ids.length) { { const n = vit.closest(".pn-p").querySelector("[data-sld-n]"); if (n) n.textContent = ""; } vit.innerHTML = `<div class="empty-note">Ce pilote n'a pas encore ouvert de pack.</div>`; return; }
    ids.sort((a, b) => (WEIGHT[window.MACards.rarityOf(b)] - WEIGHT[window.MACards.rarityOf(a)]) || ((b.stats && b.stats.power) || 0) - ((a.stats && a.stats.power) || 0));
    let pick = []; try { pick = (await window.MACards.social(uid)).vit; } catch (_) { /* vitrine choisie illisible : les plus rares */ } if (my !== token) return;
    const best = pick.map((id) => window.MACards.cardObj(id)).concat(ids.filter((c) => !pick.includes(c.id))).slice(0, 14), cards = (l) => l.map((c) => window.MACards.cardHtml(c, { owned: true, count: owned[c.id] })).join("");
    vit.innerHTML = `<div class="tcg-grid sld sld-v" tabindex="0" aria-label="${T("Vitrine")}">${cards(best)}</div>`;
    { const sec = vit.closest(".pn-p"), n = sec.querySelector("[data-sld-n]"); if (n) n.textContent = `${ids.length} ${T(ids.length > 1 ? "cartes" : "carte")}`; if (window.MA.pgarage) window.MA.pgarage.arrows(sec); }
    if (window.MAIcons) window.MAIcons.apply(vit);
  }
  // ---------------------------------------------------------------- classement des collectionneurs
  let collMode = "count", collCache = null;
  const VAL = { common: 1, rare: 3, epic: 8, legendary: 20, shiny: 30, mythic: 50 };
  const MODES = [["count", "Cartes uniques"], ["value", "Valeur"], ["legend", "Prestige et +"]];
  async function renderCollectors() {
    const box = $("collectors-rank-list"), C = ctx(); if (!box || !C) return;
    const bar = $("collectors-modes"), TT = (x) => (window.MAI18n ? window.MAI18n.t(x) : x);
    if (!bar.onclick) bar.onclick = (e) => { const b = e.target.closest("[data-cmode]"); if (b) { collMode = b.dataset.cmode; renderCollectors(); } };
    bar.innerHTML = MODES.map(([k, l]) => `<button type="button" role="tab" class="fx-chip${k === collMode ? " on" : ""}" data-cmode="${k}" aria-selected="${k === collMode}">${TT(l)}</button>`).join("");
    if (!box.firstChild) box.innerHTML = '<div class="skel-wrap" aria-busy="true"><i class="skel" style="height:220px"></i><i class="skel" style="height:64px"></i></div>';
    let rows = [], users = new Map();
    try {
      if (!collCache || Date.now() - collCache.at > 60000) {
        const snap = await C.db.collection("collections_public").orderBy("count", "desc").limit(150).get();
        collCache = { at: Date.now(), docs: snap.docs.map((d) => Object.assign({ uid: d.id }, d.data())).filter((d) => (d.count || 0) > 0) };
      }
      if (window.MAGame) { const all = await window.MAGame.loadAll(false); users = all.users; }
      if (window.MACards && window.MACards.loadRarOv) { try { await window.MACards.loadRarOv(); } catch (_) { /* rareté automatique */ } }
      rows = collCache.docs.filter((d) => users.has(d.uid)).map((d) => {
        let value = 0, rare = 0;
        Object.keys(d.owned || {}).forEach((id) => { if (!(d.owned[id] > 0)) return; const car = window.MACards && window.MACards.cardObj(id); if (!car) return; const r = window.MACards.rarityOf(car); value += VAL[r] || 1; if (r === "legendary" || r === "shiny" || r === "mythic" || r === "special") rare++; });
        return { d, value, rare };
      });
    } catch (e) { box.innerHTML = `<div class="empty-note error">Classement indisponible.</div>`; return; }
    const key = { count: (r) => r.d.count || 0, value: (r) => r.value, legend: (r) => r.rare }[collMode];
    rows.sort((a, b) => key(b) - key(a) || (b.d.count || 0) - (a.d.count || 0));
    rows = rows.slice(0, 50);
    const total = Math.max(1, (C.cars || []).length);
    const my = C.user ? rows.findIndex((r) => r.d.uid === C.user.uid) : -1;
    $("collectors-hero").innerHTML = window.MA.rankHero({ small: my >= 0 ? "Ta place" : "Collectionneurs", big: my >= 0 ? my + 1 + `<i>/ ${rows.length}</i>` : String(rows.length), text: TT("Ouvre des packs, échange tes doublons et monte dans le classement."), art: "cartes", actions: `<a href="#/jouer/cartes">${TT("Mes cartes")}</a>` });
    box.innerHTML = window.MA.rank(rows.map((r) => {
      const d = r.d, u = users.get(d.uid) || {}, pct = Math.round(((d.count || 0) / total) * 100);
      return { img: C.avatarImg(u.avatar, "rk-av"), name: esc(u.username || "Pilote"), sub: `${pct} % ${TT("de la collection")}`, val: collMode === "value" ? r.value : collMode === "legend" ? r.rare : d.count || 0, unit: collMode === "value" ? "points" : "cartes", attr: `href="#/pilote/${encodeURIComponent(d.uid)}"`, me: !!(C.user && d.uid === C.user.uid) };
    }), { empty: "Personne n'a encore de cartes : ouvre ton premier pack dans l'onglet Jeux." });
  }
  if (window.Router) window.Router.register("leaderboard", { enter(params) { if (params.tab === "collection") renderCollectors(); } });
  window.MAPilot = { render, renderCollectors };
})();
