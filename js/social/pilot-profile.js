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
  // ---------------------------------------------------------------- la page se lit à la suite
  /** « niveau », « badges », « vitrine », « chronos »… : tout s'ouvre dans la fenêtre */
  function setTab(name) { carac(name); }
  // ---------------------------------------------------------------- fenêtre « Caractéristiques » : niveau, badges, vitrine, chronos, écurie
  const CT = [["niveau", "Niveau"], ["badges", "Badges"], ["vitrine", "Vitrine"], ["chronos", "Chronos"], ["ecurie", "Écurie"]];
  function carac(name) {
    const body = $("pub-carac"), home = $("pub-carac-home"); if (!body || !home || !window.MAShop) return;
    const shut = $("pub-profile-public-content").style.display === "none", list = CT.filter((x) => !shut || x[0] === "niveau" || x[0] === "badges" || x[0] === "vitrine"), go = (k) => { w.querySelectorAll("[data-ct]").forEach((b) => { const on = b.dataset.ct === k; b.classList.toggle("on", on); b.setAttribute("aria-selected", String(on)); }); body.querySelectorAll(".pfc-p").forEach((p) => { p.hidden = p.dataset.cp !== k; }); const box = w.querySelector(".pfc-slot"); if (box) box.scrollTop = 0; };
    const w = window.MAShop.pop(T("Caractéristiques"), `<h2>${T("Caractéristiques")}</h2><div class="fx-quick pfc-tabs" role="tablist" aria-label="${T("Caractéristiques")}">${list.map((x) => `<button type="button" role="tab" class="fx-chip" data-ct="${x[0]}">${T(x[1])}</button>`).join("")}</div><div class="pfc-slot"></div>`, "pfc-pop"), close = w.close;
    w.querySelector(".pfc-slot").appendChild(body); w.close = () => { home.appendChild(body); close(); };   // les blocs reviennent dans la page : app.js et les jeux continuent de les remplir
    w.addEventListener("click", (e) => { const b = e.target.closest("[data-ct]"); if (b) go(b.dataset.ct); else if (e.target.closest('[data-action="show-stats"], [data-lv-open], [data-close-pop]')) w.close(); });
    go(list.some((x) => x[0] === name) ? name : "niveau");
  }
  document.addEventListener("click", (e) => { if (!e.target.closest) return; const c = e.target.closest("[data-carac]"); if (c) carac(c.dataset.carac); else if (e.target.closest("[data-pfl-card]") && window.MAPilotCard) window.MAPilotCard.open(); });

  function ctx() { return window.MAApp && window.MAApp.ctx ? window.MAApp.ctx() : null; }

  async function render(uid, data) {
    const my = ++token, same = shown === uid; shown = "";   // même pilote : la page reste affichée pendant l'actualisation
        { const pr = $("pub-presence"); if (pr) { if (!same) pr.hidden = true; if (window.MAPresence) window.MAPresence.get(uid).then((v) => { if (my !== token || !v) return; pr.textContent = v.text; pr.className = "presence-line" + (v.online ? " on" : ""); pr.hidden = false; }); } }
    const soc = $("pub-socials"); if (soc) soc.innerHTML = window.MANets ? window.MANets.html(data, esc) : "";
    if (window.MAIcons) window.MAIcons.apply($("public-profile-modal"));
    const coll = $("pub-coll"), ring = $("pub-carac-ring"), vit = $("pub-vitrine"), sc = $("pub-stat-cards"), lc = $("pub-level-card");
    if (lc && !same) { lc.hidden = true; lc.innerHTML = ""; }
    if (!same) { if (coll) coll.innerHTML = ""; if (ring) { ring.style.setProperty("--p", "0%"); ring.querySelector("b").textContent = "–"; } }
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
        if (lc && s) {
          const L = G.levelOf(s.xp), nf = (n) => Math.round(n).toLocaleString("fr-FR");
          const ranked = Array.from(all.map.values()).filter((x) => all.users.has(x.uid) && x.xp > 0).sort((a, b) => b.xp - a.xp);
          const rank = ranked.findIndex((x) => x.uid === uid) + 1;
          lc.innerHTML = `<div class="lvl-ring" style="--p:${L.pct}%" data-lv-open="${s.xp}" role="button" tabindex="0" aria-label="Voir tous les niveaux"><b>${L.level.n}</b><small>NIV.</small></div>
            <div class="pv2-lv-main"><h3>${esc(L.level.name)}</h3><div class="xp-bar"><i style="width:${L.pct}%"></i></div>
              <small>${nf(s.xp)} XP${L.next ? " · encore " + nf(L.toNext) + " pour « " + esc(L.next.name) + " »" : " · niveau maximum"}</small></div>
            <ul class="pv2-facts"><li><b>${rank ? "n° " + rank : "–"}</b><span>classement</span></li><li><b>${s.badges.length}</b><span>succès</span></li><li><b>${nf(s.days)}</b><span>${s.days > 1 ? "jours de suite" : "jour de suite"}</span></li><li><b>${nf(s.laps)}</b><span>chronos</span></li><li><b>${nf(s.records)}</b><span>records</span></li><li><b>${nf(s.podiums)}</b><span>podiums</span></li></ul>`;
          lc.hidden = false;
          if (ring) { ring.style.setProperty("--p", L.pct + "%"); ring.querySelector("b").textContent = String(L.level.n); $("pub-carac-sub").textContent = L.level.name; $("pub-carac-xp").textContent = `${nf(s.xp)} XP${L.next ? ", " + T("encore") + " " + nf(L.toNext) + " " + T("pour le niveau") + " " + L.next.n : ""}${rank ? ", n° " + rank + " " + T("au classement") : ""}`; $("pub-carac-bar").style.width = Math.max(3, L.pct) + "%"; }
          { const st = $("pub-profile-subtitle"); if (st) st.textContent = L.level.name; }
        }
      }
    } catch (_) { /* niveau indisponible */ }
    if (my !== token) return;
    shown = uid;
    if (!ids.length) { if (coll) coll.innerHTML = `<div class="empty-note">${T("Ce pilote n'a pas encore ouvert de pack.")}</div>`; { const bx = $("pub-best"), n = vit.closest(".pn-p").querySelector("[data-sld-n]"); if (bx) bx.innerHTML = ""; if (n) n.textContent = ""; } vit.innerHTML = `<div class="empty-note">Ce pilote n'a pas encore ouvert de pack.</div>`; return; }
    ids.sort((a, b) => (WEIGHT[window.MACards.rarityOf(b)] - WEIGHT[window.MACards.rarityOf(a)]) || ((b.stats && b.stats.power) || 0) - ((a.stats && a.stats.power) || 0));
    const best = ids.slice(0, 14), cards = (l) => l.map((c) => window.MACards.cardHtml(c, { owned: true, count: owned[c.id] })).join(""), mine = !!(C.user && C.user.uid === uid);
    const RAR = [["mythic", "Héritage"], ["special", "Édition limitée"], ["shiny", "Apex"], ["legendary", "Prestige"], ["epic", "Élite"], ["rare", "Sport"], ["common", "Série"]], cnt = {};
    ids.forEach((c) => { const r = window.MACards.rarityOf(c); cnt[r] = (cnt[r] || 0) + 1; });
    const nCat = Math.max(1, ((C.cars || []).length) || 1), pct = Math.min(100, Math.round((ids.length / nCat) * 100));
    const dist = `<div class="pv2-coll"><div class="pv2-ring" style="--p:${pct}%"><b>${pct}%</b><small>collection</small></div>
      <div class="pv2-rar"><div class="pv2-rar-bar" role="img" aria-label="Répartition des raretés">${RAR.filter(([k]) => cnt[k]).map(([k]) => `<i class="r-${k}" style="flex:${cnt[k]}"></i>`).join("")}</div>
        <ul>${RAR.filter(([k]) => cnt[k]).map(([k, l]) => `<li><i class="r-${k}"></i>${l}<b>${cnt[k]}</b></li>`).join("")}</ul></div></div>`;
    if (coll) coll.innerHTML = dist; vit.innerHTML = `<div class="tcg-grid sld sld-v" tabindex="0" aria-label="${T("Vitrine")}">${cards(best)}</div>`;
    { const bx = $("pub-best"); if (bx) bx.innerHTML = `<div class="tcg-grid pro-vitrine-grid">${cards(best.slice(0, 6))}</div>${mine ? `<a class="cta-btn btn-ghost w-100" href="#/jouer/collection" data-close-pop>${T("Toute ma collection")}</a>` : ""}`; }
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
  window.MAPilot = { render, setTab, carac, renderCollectors };
})();
