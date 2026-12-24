/**
 * MOTORAUTO — statistiques de fréquentation ANONYMES : un compteur par jour (site_stats/AAAA-MM-JJ), aucune donnée personnelle.
 *   { views, visitors, pages: {page: n}, cars: {id: n}, vIn, vOut, uIn, uOut, pIn: {page: n}, pOut: {page: n} }   (…In = connectés, …Out = non connectés)  — écrit par le site, lu uniquement par l'administrateur.
 * Panneau « Statistiques » dans Administration › Tableau de bord.
 */
(function () {
  "use strict";
  let C = null, lastKey = "";
  const day = (d) => { const x = d || new Date(); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
  const clean = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9_-]+/g, "").slice(0, 40);
  function pageOf(h) {
    const m = /^#?\/?([^/?#]*)(?:\/([^/?#]*))?/.exec(h || "") || [];
    return { page: clean(m[1]) || "accueil", id: m[1] === "voiture" ? clean(decodeURIComponent(m[2] || "")) : "" };
  }
  async function track() {
    if (!C || !C.db) return;
    const on = !!C.user, side = on ? "In" : "Out", h = location.hash, { page, id } = pageOf(h), key = page + "/" + id + side;
    if (key === lastKey || /^admin$/.test(page)) return; lastKey = key;
    const once = (k) => { try { if (localStorage.getItem(k)) return false; localStorage.setItem(k, "1"); return true; } catch (_) { return false; } };
    const first = once("motorauto_seen_" + day()), firstSide = once("motorauto_seen_" + day() + side);
    const inc = C.FieldValue.increment, data = { views: inc(1), pages: { [page]: inc(1) }, updatedAt: C.FieldValue.serverTimestamp() };
    if (first) data.visitors = inc(1);
    if (id) data.cars = { [id]: inc(1) };
    const more = { ["v" + side]: inc(1), ["p" + side]: { [page]: inc(1) } }; if (firstSide) more["u" + side] = inc(1);
    const ref = C.db.collection("site_stats").doc(day());
    try { await ref.set(Object.assign({}, data, more), { merge: true }); }
    catch (_) { try { await ref.set(data, { merge: true }); } catch (_e) { /* compteur facultatif */ } }   // règles pas encore publiées : on garde au moins le total
  }
  async function panel() {
    if (!C.isAdmin) return;
    const host = document.getElementById("admin-inbox"); if (!host) return;
    let box = document.getElementById("admin-stats");
    if (!box) { box = document.createElement("section"); box.id = "admin-stats"; box.className = "admin-stats"; host.insertAdjacentElement("afterend", box); }
    box.innerHTML = `<h3 class="admin-h3">Statistiques (14 derniers jours)</h3><div class="skel-wrap" aria-busy="true"><i class="skel" style="height:64px"></i><i class="skel" style="height:64px"></i><i class="skel" style="height:64px;width:70%"></i></div>`;
    const days = []; for (let i = 13; i >= 0; i--) days.push(day(new Date(Date.now() - i * 86400000)));
    const docs = await Promise.all(days.map((d) => C.db.collection("site_stats").doc(d).get().then((s) => (s.exists ? s.data() : {})).catch(() => ({}))));
    const views = docs.map((d) => d.views || 0), vis = docs.map((d) => d.visitors || 0), max = Math.max(1, ...views);
    const sum = (a) => a.reduce((t, x) => t + x, 0), pages = {}, cars = {};
    docs.forEach((d) => { Object.entries(d.pages || {}).forEach(([k, v]) => { pages[k] = (pages[k] || 0) + v; }); Object.entries(d.cars || {}).forEach(([k, v]) => { cars[k] = (cars[k] || 0) + v; }); });
    const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
    let users = [], cols = [];
    try { users = (await C.db.collection("users").limit(1000).get()).docs.map((d) => d.data()); } catch (_) { /* règles */ }
    try { cols = (await C.db.collection("collections_public").limit(1000).get()).docs.map((d) => d.data()); } catch (_) { /* règles */ }
    const ms = (t) => (t && t.toMillis ? t.toMillis() : Number(t) || 0), week = Date.now() - 7 * 86400000;
    const signups = users.filter((u) => ms(u.createdAt) > week).length, esc = C.esc;
    // connectés / non connectés
    const col = (k) => docs.map((d) => d[k] || 0), vi = col("vIn"), vo = col("vOut"), pg = (k) => { const o = {}; docs.forEach((d) => Object.entries(d[k] || {}).forEach(([p, n]) => { o[p] = (o[p] || 0) + n; })); return o; }, pin = pg("pIn"), pout = pg("pOut");
    const NAMES = { accueil: "Accueil", bienvenue: "Page de connexion", catalogue: "Catalogue", voiture: "Fiches voiture", moteur: "Fiches moteur", marque: "Marques", frise: "Frise", jouer: "Jeux", chat: "Chat", pilote: "Profils", communaute: "Communauté", reglages: "Réglages", garage: "Suivi de voiture", campagne: "Histoire", quiz: "Quiz", succes: "Succès", fusion: "Fusion", classement: "Classements", pro: "PRO", post: "Posts", posts: "Posts d'un pilote", nouveautes: "Nouveautés", contact: "Contact", legal: "Mentions légales", clubs: "Clubs", club: "Club", comparer: "Comparateur" };
    const list = (o) => top(o, 8).map(([k, v]) => `<li><span>${C.esc(NAMES[k] || k)}</span><b>${v}</b></li>`).join("") || `<li class="none">Pas encore de visite comptée</li>`, dl = (d) => d.slice(8) + "/" + d.slice(5, 7);
    const side = (cls, t, views2, uniq, pages2) => `<section class="st-side ${cls}"><header><i aria-hidden="true"></i><h4>${t}</h4></header><p><b>${sum(views2)}</b> pages vues <span>${sum(uniq)} visites</span></p><ol>${list(pages2)}</ol></section>`;
    const since = docs.findIndex((d) => d.vIn || d.vOut), known = sum(vi) + sum(vo), before = sum(views) - known;
    const split = `<div class="st-legend"><span class="in">Connectés</span><span class="out">Non connectés</span>${before > 0 ? `<span class="old">Avant la séparation</span>` : ""}</div>
      <div class="st-days" role="img" aria-label="Pages vues par jour, connectés et non connectés">${views.map((v, i) => { const o = Math.max(0, v - vi[i] - vo[i]), p = (n) => Math.round((n / max) * 100); return `<div title="${dl(days[i])} : ${vi[i]} connectés, ${vo[i]} non connectés${o ? ", " + o + " non séparées" : ""}"><span><i class="old" style="height:${p(o)}%"></i><i class="out" style="height:${p(vo[i])}%"></i><i class="in" style="height:${p(vi[i])}%"></i></span><small>${i % 3 === 1 ? dl(days[i]) : ""}</small></div>`; }).join("")}</div>
      <div class="st-sides">${side("in", "Personnes connectées", vi, col("uIn"), pin)}${side("out", "Personnes non connectées", vo, col("uOut"), pout)}</div>${since > 0 || before > 0 ? `<p class="lap-meta">Les visites sont séparées depuis ${since >= 0 ? "le " + dl(days[since]) : "cette mise à jour"} : avant, seul le total était compté.</p>` : ""}`;
    const carName = (id) => { const c = C.carsById.get(id); return c ? c.brand + " " + c.model : id; };
    box.innerHTML = `<h3 class="admin-h3">Statistiques (14 derniers jours)</h3>
      <div class="dash-grid"><div class="dash-card"><b>${sum(views)}</b><span>Pages vues</span></div><div class="dash-card"><b>${sum(vis)}</b><span>Visiteurs</span></div><div class="dash-card"><b>${users.length}</b><span>Pilotes inscrits</span></div><div class="dash-card"><b>${signups}</b><span>Inscrits (7 j)</span></div><div class="dash-card"><b>${sum(cols.map((c) => c.opened || 0))}</b><span>Packs ouverts (total)</span></div><div class="dash-card"><b>${sum(cols.map((c) => c.count || 0))}</b><span>Cartes collectées</span></div></div>
      ${split}
      <div class="stat-cols"><div><h4>Fiches les plus consultées</h4><ol>${top(cars, 10).map(([k, v]) => `<li><span>${esc(carName(k))}</span><b>${v}</b></li>`).join("") || "<li>—</li>"}</ol></div></div>
      <p class="lap-meta">Compteurs anonymes : aucune donnée personnelle, aucun cookie.</p>`;
    if (window.MAFichePlus) window.MAFichePlus.adminPanel(box, C);
  }
  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    // on attend de savoir si la personne est connectée avant de compter sa première page
    let known = false; const start = () => { if (known) return; known = true; setTimeout(track, 300); };
    document.addEventListener("ma:auth", start); setTimeout(start, 5000);
    window.addEventListener("hashchange", () => { if (known) setTimeout(track, 400); });
    ctx.Router.register("admin", { enter: (p) => { if (p.tab === "tableau") setTimeout(panel, 600); } });
  });
})();
