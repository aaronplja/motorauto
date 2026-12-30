/**
 * MOTORAUTO — « Niveau » du profil : une seule fenêtre pour tout ce qui décrit un pilote, sur son profil comme sur celui des autres.
 *   Niveau (chiffres rangés par thème), Badges (succès obtenus, succès à obtenir avec leur avancée, cadres et titres), Vitrine (cartes), Chronos, Écurie (voitures favorites).
 * Tout vient de documents publics et n'est lu qu'à l'ouverture. Couleur : celle de la page du pilote.
 *   window.MA.carac.open(uid, onglet) · window.MA.carac.garage({ uid, favorites, telemetry, shut }) : favoris et chronos déjà lus par js/app.js
 */
(function () {
  "use strict";
  const G = window.MAGameCore, TABS = [["niveau", "Niveau", "chart"], ["badges", "Badges", "medal"], ["vitrine", "Vitrine", "cards"], ["chronos", "Chronos", "flag"], ["ecurie", "Écurie", "car"]];
  const RARS = [["mythic", "Héritage"], ["shiny", "Apex"], ["legendary", "Prestige"], ["epic", "Élite"], ["rare", "Sport"], ["common", "Série"]], MORE = 30;
  let C = null, w = null, box = null, d = null, seg = "on", max = MORE, gar = { uid: "" }, turn = 0;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), nf = (n) => Math.round(Number(n) || 0).toLocaleString("fr-FR"), $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const svg = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${window.MAEmoji ? window.MAEmoji.icon(n) : ""}</svg>`;
  const day = (v) => { const t = Date.parse(v); return t ? new Date(t).toLocaleDateString(window.MAI18n ? window.MAI18n.locale() : "fr-FR", { day: "numeric", month: "short", year: "numeric" }) : ""; };
  const wait = () => `<div class="skel-wrap" aria-busy="true"><i class="skel" style="height:96px"></i><i class="skel" style="height:180px"></i><i class="skel" style="height:120px"></i></div>`;
  const none = (t) => `<div class="empty-note">${T(t)}</div>`, sec = (t, h, side) => `<section class="cr-s"><h3>${T(t)}${side ? `<small data-no-i18n>${side}</small>` : ""}</h3>${h}</section>`;
  /** lignes « libellé … valeur » */
  const rows = (l) => `<dl class="cr-l">${l.filter(Boolean).map((x) => `<div><dt>${T(x[0])}</dt><dd data-no-i18n>${x[1]}</dd></div>`).join("")}</dl>`;
  const link = (href, t) => `<a class="cta-btn btn-ghost w-100" href="${href}" data-cr-x>${T(t)}</a>`, bar = (p) => `<i class="cr-bar"><u style="width:${Math.max(0, Math.min(100, p)).toFixed(0)}%"></u></i>`;

  async function load(uid) {
    const me = !!(C.user && C.user.uid === uid), read = (c) => C.db.collection(c).doc(uid).get().then((s) => (s.exists ? s.data() : null)).catch(() => null);
    const [all, , col] = await Promise.all([window.MAGame.loadAll(false), window.MACards.loadSpecials(), me ? read("collections").then((x) => x || read("collections_public")) : read("collections_public")]);
    const s = window.MAGame.statsOf(uid), order = Array.from(all.map.values()).filter((x) => all.users.has(x.uid) && x.xp > 0).sort((a, b) => b.xp - a.xp);
    return { uid, me, s, L: G.levelOf(s.xp), rank: order.findIndex((x) => x.uid === uid) + 1, of: order.length, col: Object.assign({ owned: {} }, col || {}), cars: (window.MAApp.getCommunityCars() || []).filter((c) => c.uid === uid).length };
  }

  // ------------------------------------------------------------------ niveau
  function niveau() {
    const s = d.s, big = [[d.rank ? "n° " + d.rank : "–", d.rank ? T("sur") + " " + nf(d.of) + " " + T("pilotes") : "classement"], [nf(s.days), s.days > 1 ? "jours de suite" : "jour de suite"], [nf(list().on.length), "badges"]];
    return `<div class="cr-3">${big.map((x) => `<div><b data-no-i18n>${x[0]}</b><small>${T(x[1])}</small></div>`).join("")}</div>`
      + (d.me ? sec("Mon espace", rows([["Cristaux", nf(d.col.dust)], ["Meilleure série de visites", nf(s.best) + " " + T(s.best > 1 ? "jours" : "jour")], ["Défis validés", nf(d.col.chal)]]) + `<div class="cr-go"><a href="#/jouer/defis" data-cr-x>${T("Mes défis")}</a><a href="#/succes" data-cr-x>${T("Mes récompenses")}</a></div>`) : "")
      + sec("Sur la piste", rows([["Chronos", nf(s.laps)], ["Records de circuit", nf(s.records)], ["Podiums", nf(s.podiums)], ["Circuits roulés", nf(s.tracks)]]))
      + sec("Communauté", rows([["Voitures publiées", nf(Math.max(d.cars, s.cars || 0))], ["Commentaires", nf(s.comments)], ["Voitures aimées", nf(s.likes)], ["Photos au concours", nf(s.entries)], ["Concours gagnés", nf(s.wins)], d.me ? null : ["Meilleure série de visites", nf(s.best) + " " + T(s.best > 1 ? "jours" : "jour")], d.me ? null : ["Défis validés", nf(d.col.chal)]]))
      + `<button type="button" class="cta-btn btn-ghost w-100" data-lv-open="${Number(s.xp) || 0}">${T("Voir tous les niveaux")}</button>`;
  }

  // ------------------------------------------------------------------ badges
  /** succès obtenus (les plus précieux d'abord) et à obtenir (les plus proches d'abord) */
  function list() {
    if (d.bl) return d.bl; const have = new Set(d.s.badges), W = { diamond: 4, gold: 3, silver: 2 }, H = window.MAGame.HIDDEN, l = window.MAGame.BADGES.filter((b) => have.has(b.id) || !H.test(b.id));
    const at = (b) => { const g = G.goalOf(b) || 1; return Math.min(1, (Number(b.get(d.s)) || 0) / g); };
    return (d.bl = { on: l.filter((b) => have.has(b.id)).sort((a, b) => (W[b.tier] || 0) - (W[a.tier] || 0)), off: l.filter((b) => !have.has(b.id)).map((b) => [b, at(b)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]), at });
  }
  function badges() {
    const l = list(), all = l.on.length + l.off.length, item = (b, on) => { const g = G.goalOf(b) || 1, n = Math.min(g, Number(b.get(d.s)) || 0); return `<li class="${on ? "on" : ""}"><span class="ph-badge ${esc(b.tier || "")}">${b.icon}</span><div><b>${esc(b.label)}</b><small>${esc(b.desc || "")}</small>${on ? "" : `${bar(n / g * 100)}<em data-no-i18n>${nf(n)} / ${nf(g)}</em>`}</div></li>`; };
    const cur = seg === "on" ? l.on : l.off, body = seg === "st" ? `<div data-cr-st>${wait()}</div>` : cur.length ? `<ul class="cr-b">${cur.slice(0, max).map((b) => item(b, seg === "on")).join("")}</ul>${cur.length > max ? `<button type="button" class="cta-btn btn-ghost w-100" data-cr-more>${T("Voir plus")}</button>` : ""}` : none(seg === "on" ? "Aucun badge pour l'instant." : "Tous les badges sont obtenus.");
    return `<div class="cr-h"><b data-no-i18n>${l.on.length}<i>/ ${all}</i></b><span>${T("badges obtenus")}</span>${bar(l.on.length / all * 100)}</div>
      <div class="cr-seg" role="group" aria-label="${T("Badges")}">${[["on", "Obtenus"], ["off", "À obtenir"], ["st", "Cadres et titres"]].map((x) => `<button type="button" data-cr-seg="${x[0]}" aria-pressed="${seg === x[0]}">${T(x[1])}</button>`).join("")}</div>${body}${d.me && seg !== "st" ? link("#/succes", "Récupérer mes récompenses") : ""}`;
  }
  async function styles() { const h = window.MAHonors ? await window.MAHonors.html(d.uid) : "", el = box && box.querySelector("[data-cr-st]"); if (el) { el.innerHTML = h || none("Rien à afficher pour l'instant."); if (window.MAIcons) window.MAIcons.apply(el); } }

  // ------------------------------------------------------------------ vitrine
  async function vitrine(my) {
    const K = window.MACards; if (!d.soc) d.soc = await K.social(d.uid); if (my !== turn) return ""; const o = d.col.owned || {}, S = d.soc, ids = Object.keys(o).filter((k) => o[k] > 0 && K.cardObj(k)); if (!ids.length) return none("Ce pilote n'a pas encore ouvert de pack.") + (d.me ? link("#/jouer/boutique", "Ouvrir un pack") : "");
    const tot = {}, own = {}; C.cars.forEach((c) => { const r = K.rarityOf(c); tot[r] = (tot[r] || 0) + 1; if (o[c.id] > 0) own[r] = (own[r] || 0) + 1; });
    const total = Math.max(1, C.cars.length + G.circuitRows().length + G.LIVERIES.length), seen = G.seenCount(o), pct = seen / total * 100, dup = ids.reduce((n, k) => n + o[k] - 1, 0), nm = (id) => { const c = K.cardObj(id); return esc(String(c.brand || "") + " " + String(c.model || "").replace(/\s*\(.*$/, "")).trim(); };
    const chips = (l) => `<ul class="cr-c">${l.slice(0, 12).map((x) => `<li${x[1] ? ' class="hit"' : ""}><span data-no-i18n>${nm(x[0])}</span>${x[2] ? `<b data-no-i18n>×${x[2]}</b>` : ""}${x[1] ? `<b>${T("tu l'as en double")}</b>` : ""}</li>`).join("")}${l.length > 12 ? `<li class="n" data-no-i18n>+${l.length - 12}</li>` : ""}</ul>`;
    return `<div class="cr-h"><b data-no-i18n>${nf(seen)}<i>/ ${nf(total)}</i></b><span>${T("cartes")}, ${pct < 1 && seen ? "<1" : Math.round(pct)} %</span>${bar(pct)}</div>
      <div class="tcg-grid cr-v">${S.best.slice(0, 6).map((id) => K.cardHtml(K.cardObj(id), { owned: true, count: o[id] })).join("")}</div>
      ${sec("Par rareté", `<div class="cr-r">${RARS.map(([k, l]) => `<div><span><i class="r-${k}"></i>${T(l)}</span><em class="cr-bar"><u class="r-${k}" style="width:${tot[k] ? ((own[k] || 0) / tot[k] * 100).toFixed(0) : 0}%"></u></em><b data-no-i18n>${nf(own[k])}<i> / ${nf(tot[k])}</i></b></div>`).join("")}</div>`)}
      ${sec("En plus", rows([["Éditions limitées", nf(d.col.specials)], ["Doublons", nf(dup)], ["Échanges réalisés", nf(d.col.trades)]]))}
      ${S.want.length ? sec("Cartes recherchées", chips(S.want.map((id) => [id, S.offer(id)])), S.want.length) : ""}${S.give.length ? sec("Doublons à échanger", chips(S.give.map((id) => [id, 0, o[id]])), S.give.length) : ""}
      ${d.me ? link("#/jouer/collection", "Toute ma collection") : C.user ? `<a class="cta-btn fill-btn w-100" href="#/jouer/echanges" data-trade-with="${esc(d.uid)}" data-cr-x>${T("Proposer un échange")}</a>` : ""}`;
  }

  // ------------------------------------------------------------------ chronos et écurie
  const garage = () => (gar.uid === d.uid ? gar : null), lock = () => none("Ce pilote garde son garage privé.");
  function chronos() {
    const g = garage(); if (!g) return wait(); if (g.shut) return lock(); const l = (g.telemetry || []).filter((t) => t && t.chrono); if (!l.length) return none("Aucun chrono enregistré.") + (d.me ? link("#/classement/chronos", "Voir les chronos des pilotes") : "");
    return `<div class="cr-h"><b data-no-i18n>${l.length}</b><span>${T(l.length > 1 ? "chronos enregistrés" : "chrono enregistré")}</span></div><ul class="cr-t">${l.map((t) => `<li><div><b data-no-i18n>${esc(t.track || "")}</b><small data-no-i18n>${esc([t.carName || t.car, t.note && t.note !== "Stock" ? t.note : "", day(t.date)].filter(Boolean).join(" · "))}</small></div><strong data-no-i18n>${esc(t.chrono)}</strong><button type="button" data-share-lap data-car="${esc(t.carName || t.car || "")}" data-chrono="${esc(t.chrono)}" data-track="${esc(t.track || "")}" aria-label="${T("Partager ce chrono")}" title="${T("Partager ce chrono")}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3L10.500 13.500M21 3l-6.500 18-4-7.500L3 9.500z"/></svg></button></li>`).join("")}</ul>`;
  }
  function ecurie() {
    const g = garage(); if (!g) return wait(); if (g.shut) return lock(); const l = (g.favorites || []).map((id) => C.carsById.get(id)).filter(Boolean), hp = l.reduce((n, c) => n + (Number(c.stats && c.stats.power) || 0), 0); if (!l.length) return none("Aucune voiture favorite.") + (d.me ? link("#/catalogue/vehicules", "Parcourir le catalogue") : "");
    return `<div class="cr-h"><b data-no-i18n>${l.length}</b><span>${T(l.length > 1 ? "voitures favorites" : "voiture favorite")}${hp ? `, ${nf(hp)} ${T("ch")}` : ""}</span></div><ul class="cr-e">${l.map((c) => `<li><a href="#/voiture/${encodeURIComponent(c.id)}" data-cr-x><img src="${esc(C.safeUrl((c.images && c.images[0]) || c.image) || window.MA.FALLBACK_CAR)}" alt="" loading="lazy" decoding="async" data-fallback="car"><span><b data-no-i18n>${esc(String(c.model).replace(/\s*\(.*$/, ""))}</b><small data-no-i18n>${esc([c.brand, String(c.years || "").replace(/\s*-\s*/, " – ")].filter(Boolean).join(" · "))}</small>${c.stats && c.stats.power ? `<em data-no-i18n>${nf(c.stats.power)} ${T("ch")}</em>` : ""}</span><i aria-hidden="true">›</i></a></li>`).join("")}</ul>`;
  }

  // ------------------------------------------------------------------ fenêtre
  function head() {
    const L = d.L; w.querySelector(".cr-top").innerHTML = `<span class="cr-n" data-no-i18n>${L.level.n}</span><div><small>${T("Niveau")}</small><h2>${esc(L.level.name)}</h2><i class="cr-bar"><u style="width:${Math.max(3, L.pct)}%"></u></i><p data-no-i18n>${nf(d.s.xp)} XP${L.next ? `, ${T("encore")} ${nf(L.toNext)} ${T("pour le niveau")} ${L.next.n}` : `, ${T("niveau maximum")}`}</p></div>`;
  }
  async function show(tab) {
    const my = ++turn; w.dataset.tab = tab; w.querySelectorAll("[data-cr]").forEach((b) => { const on = b.dataset.cr === tab; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; }); box.setAttribute("aria-label", T(TABS.find((x) => x[0] === tab)[1]));
    if (!d) { box.innerHTML = wait(); return; } let h = tab === "niveau" ? niveau() : tab === "badges" ? badges() : tab === "chronos" ? chronos() : tab === "ecurie" ? ecurie() : "";
    if (tab === "vitrine") { if (!d.soc) box.innerHTML = wait(); try { h = await vitrine(my); } catch (_) { h = none("Impossible de charger les cartes."); } if (my !== turn || !w) return; }
    box.innerHTML = h; if (window.MAIcons) window.MAIcons.apply(box); if (tab === "badges" && seg === "st") styles();
  }
  async function open(uid, tab) {
    const pg = document.querySelector("#public-profile-modal .fv-m"); if (!uid || !window.MAShop) return; if (!TABS.some((x) => x[0] === tab)) tab = "niveau"; d = null; seg = "on"; max = MORE;
    const o = w = window.MAShop.pop(T("Niveau"), `<header class="cr-top" aria-live="polite"></header><div class="cr-tabs" role="tablist" aria-label="${T("Niveau")}">${TABS.map((x) => `<button type="button" role="tab" data-cr="${x[0]}">${svg(x[2])}<span>${T(x[1])}</span></button>`).join("")}</div><div class="cr-box" role="tabpanel" tabindex="0"></div>`, "cr-pop");
    box = o.querySelector(".cr-box"); if (pg) { const cs = getComputedStyle(pg); ["--accent", "--accent-ink", "--on-accent", "--fv-panel", "--fv-on", "--fv-soft"].forEach((k) => { const v = cs.getPropertyValue(k).trim(); if (v) o.style.setProperty(k, v); }); }   // la fenêtre garde la couleur de la page du pilote
    const shut = o.close; o.close = () => { if (w === o) { w = box = null; turn++; } shut(); };
    o.addEventListener("click", (e) => {
      const t = e.target.closest("[data-cr]"), s = e.target.closest("[data-cr-seg]"); if (t) { max = MORE; show(t.dataset.cr); box.scrollTop = 0; } else if (s) { seg = s.dataset.crSeg; max = MORE; show("badges"); } else if (e.target.closest("[data-cr-more]")) { max += 60; const y = box.scrollTop; show("badges"); box.scrollTop = y; } else if (e.target.closest("[data-cr-x], [data-card]")) setTimeout(() => o.close(), 0);
    });
    o.querySelector(".cr-tabs").addEventListener("keydown", (e) => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return; e.preventDefault(); const l = Array.from(o.querySelectorAll("[data-cr]")), n = l[(l.findIndex((x) => x.tabIndex === 0) + k + l.length) % l.length]; n.click(); n.focus(); });
    show(tab); try { const x = await load(uid); if (w !== o) return; d = x; head(); show(o.dataset.tab); } catch (_) { if (w === o) box.innerHTML = none("Impossible de charger ce profil. Réessaie dans un instant."); }
  }
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-carac]"), r = b && C && C.Router.current(); if (b) open(r && r.name === "pilot" ? r.params.uid : C.user && C.user.uid, b.dataset.carac); });
  window.MA.carac = { open, garage: (g) => { gar = g; if (w && d && g.uid === d.uid && /^(chronos|ecurie)$/.test(w.dataset.tab)) show(w.dataset.tab); } };
  (window.MAModules = window.MAModules || []).push((ctx) => { C = ctx; });
})();
