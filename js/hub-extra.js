/**
 * MOTORAUTO — sous les tuiles des menus, sur ordinateur seulement (au téléphone, les tuiles remplissent déjà l'écran) :
 *   Catalogue : les dernières voitures vues (gardées dans le navigateur) ou, à défaut, les voitures du jour ;
 *   Jeux : ce qu'il y a à récupérer aujourd'hui ;  Classement : les trois premiers de chaque catégorie.
 * Rien n'est lu en base tant que l'écran n'est pas assez large.
 */
(function () {
  "use strict";
  const LS = "ma_recent_cars", WIDE = window.matchMedia("(min-width: 1000px)");
  let C = null;
  const T = (s) => (window.MAI18n ? window.MAI18n.t(s) : s), $ = (id) => document.getElementById(id), nf = (n) => Number(n || 0).toLocaleString("fr-FR");
  const esc = (s) => C.esc(String(s == null ? "" : s)), art = (k) => { const A = window.MAEmoji && window.MAEmoji.hubArt; return A && A[k] ? A[k]() : ""; };
  const head = (t, side) => `<header class="bq-h"><h2>${T(t)}</h2>${side || ""}</header>`;
  const nameOf = (c) => { const b = String(c.brand || ""), m = String(c.model || "").replace(/\s*\(.*$/, ""); return m.toLowerCase().startsWith(b.toLowerCase() + " ") ? m : (b + " " + m).trim(); };
  /** pas de re-dessin identique : les tuiles ne rejouent pas leur entrée */
  const put = (el, html) => { if (el && el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; } };

  // ------------------------------------------------------------------ Catalogue
  const recent = () => { try { const l = JSON.parse(localStorage.getItem(LS) || "[]"); return Array.isArray(l) ? l.filter((x) => typeof x === "string") : []; } catch (_) { return []; } };
  function saw(id) { if (!id) return; try { localStorage.setItem(LS, JSON.stringify([id].concat(recent().filter((x) => x !== id)).slice(0, 8))); } catch (_) { /* stockage indisponible : la liste reste vide */ } }
  function cars() {
    const el = $("hx-cars"); if (!el || !WIDE.matches) return;
    let l = recent().map((id) => C.carsById.get(id)).filter(Boolean), t = "Dernières voitures vues"; const D = window.MACarOfDay;
    if (!l.length && D) { t = "Voitures du jour"; l = [D.today()].concat(D.past(3)).filter(Boolean); }
    put(el, l.length ? `<section class="bq-s">${head(t)}<div class="en-g">${l.slice(0, 4).map((c) => `<a class="en-c" href="#/voiture/${encodeURIComponent(c.id)}"><span class="en-p"><img src="${esc(C.safeUrl(c.image) || "")}" alt="" loading="lazy" decoding="async" data-fallback="car">${c.stats && c.stats.power ? `<em>${nf(c.stats.power)} ch</em>` : ""}</span><span class="en-t"><b>${esc(nameOf(c))}</b><small>${esc(c.years || c.category || "")}</small></span></a>`).join("")}</div></section>` : "");
  }

  // ------------------------------------------------------------------ Jeux
  /** appelé par js/game/play.js quand la collection, les échanges reçus et les défis sont chargés */
  function day(col, trades, ready) {
    const el = $("hx-day"), G = window.MAGameCore; if (!el || !G) return; if (!WIDE.matches || !C.user || !col) { put(el, ""); return; }
    const d = window.MACards.mine() || col, k = G.dayKey(), L = [], add = (href, key, t, s) => L.push(`<a class="hx-i" href="${href}">${art(key)}<span><b>${T(t)}</b><small>${s}</small></span></a>`), S = "#/jouer/boutique";
    if (d.lastPack !== k) add(S, "packJour", "Pack du jour", T("3 cartes à ouvrir."));
    if (d.dcDay !== k) add(S, "carteJour", "Carte du jour", T("À révéler."));
    if (d.wheelDay !== k) add(S, "roueJour", "Roue du jour", T("Un tour à jouer."));
    if (d.bonus > 0) add(S, "packBonus", "Packs bonus", nf(d.bonus) + " " + T("à ouvrir"));
    if (ready > 0) add("#/jouer/defis", "defisBig", "Défis réussis", nf(ready) + " " + T("à récupérer"));
    if (trades > 0) add("#/jouer/echanges", "echanges", "Échanges reçus", nf(trades) + " " + T("à traiter"));
    put(el, `<section class="bq-s">${head("À récupérer aujourd'hui")}${L.length ? `<div class="hx-g n${L.length}">${L.join("")}</div>` : `<p class="hx-ok">${T("Tout est récupéré. Reviens demain.")}</p>`}</section>`);
  }

  // ------------------------------------------------------------------ Classement
  const row = (r, i) => `<li><a href="${r.href}"><i data-no-i18n>${i + 1}</i><span><b data-no-i18n>${esc(r.n)}</b>${r.s ? `<small data-no-i18n>${esc(r.s)}</small>` : ""}</span><em data-no-i18n>${esc(r.v)}</em></a></li>`;
  const list = (t, href, rows) => `<article class="hx-t"><h3><a href="${href}">${T(t)}</a></h3>${rows.length ? `<ol>${rows.slice(0, 3).map(row).join("")}</ol>` : `<p>${T("Rien à classer pour l'instant.")}</p>`}</article>`;
  async function tops() {
    const el = $("hx-tops"); if (!el || !WIDE.matches) return;
    if (!el.dataset.h) el.innerHTML = '<div class="skel-wrap" aria-busy="true"><i class="skel" style="height:220px"></i></div>';
    const no = (p, d) => Promise.resolve(p).catch(() => d);
    const [laps, all, col] = await Promise.all([no(window.MAApp.getLaps(), []), no(window.MAGame.loadAll(false), null), no(C.db.collection("collections_public").orderBy("count", "desc").limit(20).get(), null)]);
    const users = (all && all.users) || new Map(), who = (u) => (users.get(u) || {}).username || T("Pilote"), pilot = (u) => "#/pilote/" + encodeURIComponent(u);
    const tr = window.MACircuitsPage ? window.MACircuitsPage.group(laps) : [], top = tr[0], first = [], had = new Set();   // un seul temps par pilote, sur le circuit le plus disputé
    if (top) top.laps.forEach((l) => { const id = l.pilotUid || l.pilot; if (!had.has(id)) { had.add(id); first.push(l); } });
    const xp = all ? Array.from(all.map.values()).filter((s) => s.xp > 0 && users.has(s.uid)).sort((a, b) => b.xp - a.xp) : [], liked = window.MASocial ? window.MASocial.top("likes") : [];
    const cards = col ? col.docs.map((d) => ({ uid: d.id, n: Number(d.data().count) || 0 })).filter((x) => x.n > 0 && users.has(x.uid)) : [];
    if (!C.Router.is("leaderboard", { tab: "apercu" })) return;
    put(el, `<section class="bq-s">${head("En tête du classement")}<div class="hx-r">${[
      list("Chronos", "#/classement/chronos", first.map((l) => ({ n: l.pilot || T("Pilote"), s: top.name, v: l.chrono, href: l.pilotUid ? pilot(l.pilotUid) : "#/classement/chronos" }))),
      list("Circuits", "#/classement/circuits", tr.map((t) => ({ n: t.name, s: t.best.chrono, v: t.laps.length + " " + T(t.laps.length > 1 ? "chronos" : "chrono"), href: "#/circuit/" + encodeURIComponent(t.key) }))),
      list("Modèles", "#/classement/voitures", liked.map((x) => ({ n: x.name, s: x.sub, v: nf(x.s.likes) + " ♥", href: x.href }))),
      list("Pilotes", "#/classement/pilotes", xp.map((s) => ({ n: who(s.uid), s: T("Niveau") + " " + window.MAGame.levelOf(s.xp).level.n, v: nf(s.xp) + " XP", href: pilot(s.uid) }))),
      list("Cartes", "#/classement/collection", cards.map((x) => ({ n: who(x.uid), s: "", v: nf(x.n) + " " + T(x.n > 1 ? "cartes" : "carte"), href: pilot(x.uid) })))].join("")}</div></section>`);
  }

  // ------------------------------------------------------------------ Accueil : colonne de droite (voiture du jour, pack du jour, concours photo)
  let sideT = 0, contest = null, cAt = 0;
  const SIDE = window.matchMedia("(min-width: 1180px)");
  function wait(ms) { const m = Math.max(1, Math.round(ms / 60000)), h = Math.floor(m / 60); return h ? h + " h " + String(m % 60).padStart(2, "0") : m + " min"; }
  function sideDraw() {
    const el = $("home-side"), G = window.MAGameCore; if (!el || !G || !C.user || !SIDE.matches) return; const out = [], car = window.MACarOfDay && window.MACarOfDay.today(), d = window.MACards && window.MACards.mine();
    if (car) { const u = C.safeUrl(car.image) || "", s = car.stats || {}; out.push(`<a class="hs-car" href="#/voiture/${encodeURIComponent(car.id)}">${u ? `<img src="${esc(u)}" alt="" data-fallback="car">` : ""}<span><small>${T("Voiture du jour")}</small><b data-no-i18n>${esc(nameOf(car))}</b><em>${esc([s.power ? nf(s.power) + " ch" : "", car.years].filter(Boolean).join(" · "))}</em></span></a>`); }
    if (d) { const on = d.lastPack !== G.dayKey(); let nx = 0; for (let h = 1; h <= 30 && !nx; h++) { const t = Date.now() + h * 3600000; if (G.dayKey(t) !== G.dayKey()) nx = G.parisMidnight(G.dayKey(t)); } out.push(`<a class="hx-i" href="#/jouer/boutique">${art("packJour")}<span><b>${T("Pack du jour")}</b><small>${on ? T("3 cartes à ouvrir.") : T("Prochain dans") + " " + wait(nx - Date.now())}</small></span></a>`); }
    const c = contest && contest.contest; if (c) { const n = (contest.entries || []).length; out.push(`<a class="hx-i" href="#/jouer/communautaires">${art("commu")}<span><b>${T("Concours photo")}</b><small><i data-no-i18n>« ${esc(c.theme || "")} »</i> · ${nf(n)} ${T(n > 1 ? "participants" : "participant")}</small></span></a>`); }
    put(el, out.length ? `<div>${out.join("")}</div>` : "");
  }
  async function side() {
    if (!SIDE.matches || !C.user) { put($("home-side"), ""); return; } clearInterval(sideT); sideT = setInterval(sideDraw, 60000); sideDraw();
    await Promise.all([Promise.resolve(C.catReady).catch(() => null), window.MACarOfDay ? window.MACarOfDay.ready() : null, window.MACards ? window.MACards.load(false).catch(() => null) : null]); sideDraw();
    if (window.MAContest && Date.now() - cAt > 60000) { try { contest = await window.MAContest.peek(); cAt = Date.now(); } catch (_) { contest = null; } sideDraw(); }
  }

  window.MA.register("HubExtra", { day, cars, tops });
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    // adresse /notifications : l'accueil, avec le panneau de la cloche ouvert
    document.addEventListener("ma:cards", () => { if (ctx.Router.is("home")) sideDraw(); }); document.addEventListener("ma:auth", () => { if (ctx.Router.is("home")) side(); }); document.addEventListener("ma:home-refresh", () => { cAt = 0; side(); });
    ctx.Router.register("home", { leave: () => clearInterval(sideT), enter: () => { ctx.authReady.then(side); if (window.MAHint !== "bell") return; window.MAHint = ""; ctx.authReady.then(() => setTimeout(() => { const b = $("notif-btn"); if (b && !b.hidden) b.click(); }, 500)); } });
    ctx.Router.register("car", { enter: (p) => saw(p.id) });
    ctx.Router.register("cathub", { enter: () => { ctx.catReady.then(cars).catch(cars); } });
    ctx.Router.register("leaderboard", { enter: (p) => { if (p.tab === "apercu") tops().catch(() => { const el = $("hx-tops"); if (el && !el.dataset.h) el.innerHTML = ""; }); } });
  });
})();
