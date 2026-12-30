/**
 * MOTORAUTO — Administration › Accueil et Chiffres.
 *   site_stats/{AAAA-MM-JJ} { views, visitors, pages, cars, vIn, vOut, uIn, uOut, pIn, pOut } (js/social/stats.js : compteurs anonymes)      car_views/{id} { n }
 */
(function () {
  "use strict";
  const B = window.MABO, esc = B.esc, C = () => B.ctx(), db = () => C().db, DAY = 864e5;
  const key = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), sum = (a) => a.reduce((t, x) => t + x, 0);
  B.source("visits", () => B.docs(db().collection("site_stats").orderBy("updatedAt", "desc").limit(181)).then((l) => new Map(l.map((d) => [d.id, d]))));
  B.source("views", () => B.docs(db().collection("car_views").orderBy("n", "desc").limit(400)).then((l) => new Map(l.map((d) => [d.id, d.n || 0]))));
  B.source("cols", () => B.docs(db().collection("collections_public").limit(1000)));
  B.source("laps", () => window.MAApp.getLaps());
  const days = (n, back) => Array.from({ length: n }, (_, i) => key(new Date(Date.now() - (n - 1 - i + (back || 0)) * DAY))), rows = (n, back) => { const m = B.get("visits") || new Map(); return days(n, back).map((d) => Object.assign({ id: d }, m.get(d))); };
  const signups = (from, to) => (B.get("users") || []).filter((u) => { const t = B.ms(u.createdAt); return t > from && t <= to; }).length, tot = (l, k) => sum(l.map((d) => d[k] || 0));
  const delta = (a, b) => { if (!b) return ""; const p = Math.round(((a - b) / b) * 100); return `<em class="${p > 0 ? "up" : p < 0 ? "down" : ""}">${p > 0 ? "+" : ""}${p} %</em>`; };

  // ------------------------------------------------------------------ accueil
  const QUICK = [["plus", "Ajouter une voiture", () => B.newCar()], ["photo", "Photos manquantes", "photos"], ["horn", "Envoyer une annonce", "#/admin/annonce"], ["gift", "Offrir un cadeau", "#/admin/pilotes"], ["cards", "Créer une carte", "#/admin/cartes"], ["star", "Voiture du jour", "#/admin/affiche"]];
  function home(host) {
    const wide = matchMedia("(min-width: 1000px)").matches;
    host.innerHTML = `<button type="button" class="bo-search" data-bo-find>${B.ico("lens")}<span>Pilote, voiture, réglage…</span><kbd>/</kbd></button><div id="bo-alert"></div><section class="bo-hot" id="bo-hot">${B.skel(1)}</section><section class="bo-nums" id="bo-nums"></section>
      <h2 class="bo-h">Raccourcis</h2><div class="bo-quick">${QUICK.map((q, i) => `<button type="button" data-q="${i}"><i class="bo-ic">${B.ico(q[0])}</i><span>${q[1]}</span></button>`).join("")}</div>${wide ? `<h2 class="bo-h">Activité récente <a href="#/admin/journal">Tout voir</a></h2><div id="bo-last">${B.skel(2)}</div>` : `<div id="bo-menu"></div>`}`;
    paint(); const part = (k, fn) => B.load(k).catch(() => {}).then(() => { if (B.at() === "tableau" && host.isConnected) { fn(); menu(); } });
    part("todo", hot); part("visits", nums); part("users", nums); part("errors", nums); if (wide) part("log", last);
  }
  const paint = () => { alert(); if (B.get("todo")) hot(); nums(); menu(); if (B.get("log")) last(); }, el = (id) => document.getElementById(id), put = (id, h) => { const e = el(id); if (e && e._h !== h) { e._h = h; e.innerHTML = h; } };
  const menu = () => put("bo-menu", B.menuHtml(false)), last = () => put("bo-last", (B.get("log") || []).length ? `<ul class="bo-log">${B.get("log").slice(0, 8).map(B.logRow).join("")}</ul>` : `<p class="bo-info">Aucune action enregistrée.</p>`);
  const alert = () => put("bo-alert", window.MAMaint && window.MAMaint.state().on ? `<a class="bo-card row alert" href="#/admin/travaux">${B.ico("cone")}<div><b>Le site est fermé aux visiteurs</b><small>Touche ici pour le rouvrir.</small></div>${B.ico("next")}</a>` : "");
  function hot() {
    const l = B.get("todo"); if (!l) { put("bo-hot", B.empty("Lecture impossible", "Vérifie ta connexion, puis réessaie.", `<button type="button" class="cta-btn fill-btn" data-bo-again>Réessayer</button>`)); return; }
    B.setTodo(l.filter((i) => !i.soft).length, l.filter((i) => i.k === "pro").length);
    put("bo-hot", l.length ? `<header><h2><b>${B.nf(l.length)}</b> à traiter</h2><a class="cta-btn fill-btn" href="#/admin/traiter">Tout voir</a></header><div class="bo-todos">${l.slice(0, 2).map((i) => B.todoCard(i, true)).join("")}</div>` : `<div class="bo-clear">${B.ico("check")}<div><h2>Tout est traité</h2><p>Rien n'attend ta décision.</p></div></div>`);
  }
  function nums() {
    const v = B.get("visits"), u = B.get("users"), t = v && rows(1)[0], y = v && rows(1, 1)[0], n = Date.now(), s = u && signups(n - 7 * DAY, n), er = B.openErr().length, box = (href, val, label, sub) => `<a href="${href}"><b>${val == null ? "–" : B.nf(val)}</b><span>${label}</span><small>${sub || ""}</small></a>`;
    put("bo-nums", box("#/admin/chiffres", v ? t.visitors || 0 : null, "visiteurs aujourd'hui", v ? `${B.nf(y.visitors || 0)} hier` : "") + box("#/admin/chiffres", v ? t.views || 0 : null, "pages vues aujourd'hui", v ? `${B.nf(y.views || 0)} hier` : "") + box("#/admin/pilotes", u ? u.length : null, "pilotes", u ? `+${B.nf(s)} en 7 jours` : "") + box("#/admin/erreurs", B.get("errors") ? er : null, er > 1 ? "erreurs à corriger" : "erreur à corriger", er ? "à regarder" : "tout va bien"));
  }

  // ------------------------------------------------------------------ chiffres
  const NAMES = { accueil: "Accueil", bienvenue: "Page de connexion", catalogue: "Catalogue", voiture: "Fiches voiture", moteur: "Fiches moteur", marque: "Marques", frise: "Frise", jouer: "Jeux", chat: "Chat", pilote: "Profils", communaute: "Communauté", reglages: "Réglages", garage: "Suivi de voiture", campagne: "Histoire", quiz: "Quiz", succes: "Succès", fusion: "Fusion", classement: "Classements", pro: "PRO", post: "Posts", posts: "Posts d'un pilote", nouveautes: "Nouveautés", contact: "Contact", dons: "Dons", legal: "Mentions légales", clubs: "Clubs", club: "Club", comparer: "Comparateur" };
  let per = 7, side = "all", sel = -1; const dl = (d) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
  const merge = (l, k) => { const o = {}; l.forEach((d) => Object.entries(d[k] || {}).forEach(([p, n]) => { o[p] = (o[p] || 0) + n; })); return Object.entries(o).sort((a, b) => b[1] - a[1]); };
  const rank = (l, href) => { const m = Math.max(1, l.length ? l[0][1] : 1); return l.length ? `<ol class="bo-rank">${l.map(([id, n, t]) => `<li style="--w:${Math.max(2, Math.round((n / m) * 100))}%">${href ? `<a href="${href}${encodeURIComponent(id)}">${esc(t)}</a>` : `<span>${esc(t)}</span>`}<b>${B.nf(n)}</b></li>`).join("")}</ol>` : `<p class="bo-info">Pas encore de donnée sur cette période.</p>`; };
  function figures(host) { B.use(host, ["visits", "users"], () => fig(host)); ["views", "cols", "laps", "errors"].forEach((k) => B.load(k).then(() => { if (B.at() === "chiffres" && host.querySelector("#bo-extra")) extra(); }).catch(() => {})); }
  function fig(host) {
    const l = rows(per), p = rows(per, per), n = Date.now(), v = tot(l, "views"), u = tot(l, "visitors"), s = signups(n - per * DAY, n), max = Math.max(1, ...l.map((d) => d.views || 0)), pg = merge(l, side === "all" ? "pages" : side === "in" ? "pIn" : "pOut"), cars = merge(l, "cars").slice(0, 10).map(([id, x]) => [id, x, C().carsById.get(id) ? B.carName(C().carsById.get(id)) : id]);
    const kpi = (a, b, t) => `<div><b>${B.nf(a)}</b><small>${t}</small>${delta(a, b)}</div>`, i = sel < 0 || sel >= l.length ? l.length - 1 : sel, seg = (k, t, on, attr) => `<button type="button" role="tab" class="${on ? "on" : ""}" aria-selected="${on}" data-${attr}="${k}">${t}</button>`;
    host.innerHTML = `<div class="x-seg" role="tablist" aria-label="Période">${[[7, "7 jours"], [14, "14 jours"], [30, "30 jours"], [90, "90 jours"]].map(([k, t]) => seg(k, t, per === k, "per")).join("")}</div>
      <div class="bo-stats three">${kpi(u, tot(p, "visitors"), "visiteurs")}${kpi(v, tot(p, "views"), "pages vues")}${kpi(s, signups(n - 2 * per * DAY, n - per * DAY), "inscriptions")}</div>
      <section class="bo-card"><header><div><h2>Pages vues par jour</h2><small id="bo-day"></small></div></header><div class="bo-bars" style="--n:${l.length}">${l.map((d, x) => { const a = d.vIn || 0, b = d.vOut || 0, o = Math.max(0, (d.views || 0) - a - b), h = (z) => (z / max) * 100; return `<button type="button" data-day="${x}" class="${x === i ? "on" : ""}" aria-label="${dl(d.id)} : ${B.pl(d.views || 0, "page vue", "pages vues")}"><i class="o" style="height:${h(o)}%"></i><i class="b" style="height:${h(b)}%"></i><i class="a" style="height:${h(a)}%"></i></button>`; }).join("")}</div><div class="bo-axis"><span>${dl(l[0].id)}</span><span>${dl(l[l.length - 1].id)}</span></div>
        <div class="bo-leg"><span class="a">Connectés <b>${B.nf(tot(l, "vIn"))}</b> pages, ${B.pl(tot(l, "uIn"), "visite")}</span><span class="b">Non connectés <b>${B.nf(tot(l, "vOut"))}</b> pages, ${B.pl(tot(l, "uOut"), "visite")}</span></div></section>
      <div class="bo-two"><section class="bo-card"><header><h2>Pages les plus vues</h2></header><div class="bo-chips">${[["all", "Tous"], ["in", "Connectés"], ["out", "Non connectés"]].map(([k, t]) => `<button type="button" class="fx-chip${side === k ? " on" : ""}" data-pside="${k}" aria-pressed="${side === k}">${t}</button>`).join("")}</div>${rank(pg.slice(0, 10).map(([k, x]) => [k, x, NAMES[k] || k]))}</section><section class="bo-card"><header><h2>Voitures les plus vues</h2></header>${rank(cars, "#/voiture/")}</section></div>
      <div id="bo-extra"></div><button type="button" class="cta-btn btn-ghost" data-csv>${B.ico("dl")}<span>Télécharger les chiffres (tableur)</span></button><p class="bo-info">Compteurs anonymes : aucune donnée personnelle, aucun cookie.</p>`;
    dayText(l[i]); extra();
  }
  const dayText = (d) => { const e = el("bo-day"); if (e) e.textContent = `${dl(d.id)} : ${B.pl(d.views || 0, "page vue", "pages vues")}, ${B.pl(d.visitors || 0, "visiteur")}`; };
  function extra() {
    const cols = B.get("cols"), laps = B.get("laps"), views = B.get("views"), brands = new Map(); C().carsById.forEach((c) => { const g = c.group || c.brand || "Autres"; brands.set(g, (brands.get(g) || 0) + 1); }); const br = Array.from(brands).sort((a, b) => b[1] - a[1]), t = (n, l) => `<div><b>${n == null ? "–" : B.nf(n)}</b><small>${l}</small></div>`;
    const pages = new Map(); B.openErr().forEach((e) => { const p = String(e.page || "?"); pages.set(p, (pages.get(p) || 0) + (e.n || 1)); }); const bad = Array.from(pages).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([p, n]) => [p, n, p]);
    put("bo-extra", `<h2 class="bo-h">Depuis le début</h2><div class="bo-stats six">${t((B.get("users") || []).length, "pilotes")}${t((C().cars.length + C().pending.length), "fiches")}${t(cols && sum(cols.map((c) => c.opened || 0)), "packs ouverts")}${t(cols && sum(cols.map((c) => c.count || 0)), "cartes collectées")}${t(cols && cols.filter((c) => c.count > 0).length, "collectionneurs")}${t(laps && laps.length, "chronos")}</div>
      <div class="bo-two"><section class="bo-card"><header><h2>Fiches les plus vues</h2></header>${rank(Array.from(views || []).slice(0, 8).map(([id, n]) => [id, n, C().carsById.get(id) ? B.carName(C().carsById.get(id)) : id]), "#/voiture/")}</section><section class="bo-card"><header><div><h2>Fiches par marque</h2><small>${B.pl(br.length, "marque")}</small></div></header>${rank(br.slice(0, 8).map(([g, n]) => [g, n, g]))}</section></div>
      ${bad.length ? `<section class="bo-card"><header><h2>Pages qui plantent</h2><a href="#/admin/erreurs">Voir les erreurs</a></header>${rank(bad)}</section>` : ""}`);
  }
  function csv() {
    const l = rows(per), t = "\ufeff" + ["Jour;Visiteurs;Pages vues;Connectés;Non connectés"].concat(l.map((d) => [d.id, d.visitors || 0, d.views || 0, d.vIn || 0, d.vOut || 0].join(";"))).join("\r\n"), a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([t], { type: "text/csv;charset=utf-8" })); a.download = `motorauto-chiffres-${per}-jours.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  document.addEventListener("click", (e) => {
    const t = e.target; if (!t.closest || !t.closest("#bo-view")) return; let b; const h = document.querySelector("#bo-view .bo-body");
    if ((b = t.closest("[data-q]"))) { const g = QUICK[Number(b.dataset.q)][2]; if (g === "photos") B.photos(); else if (typeof g === "string") location.hash = g; else g(); return; }
    if ((b = t.closest("[data-per]"))) { per = Number(b.dataset.per); sel = -1; fig(h); return; } if ((b = t.closest("[data-pside]"))) { side = b.dataset.pside; fig(h); return; }
    if ((b = t.closest("[data-day]"))) { sel = Number(b.dataset.day); h.querySelectorAll("[data-day]").forEach((x) => x.classList.toggle("on", x === b)); dayText(rows(per)[sel]); return; } if (t.closest("[data-csv]")) csv();
  });
  B.view("tableau", { icon: "home", title: "Accueil", render: home });
  B.view("chiffres", { group: "Au quotidien", order: 4, icon: "chart", title: "Chiffres", desc: "Visites, inscriptions, pages vues", words: "statistiques visites frequentation audience export csv", sub: () => (B.get("visits") ? B.pl(tot(rows(7), "visitors"), "visiteur") + " en 7 jours" : ""), render: figures });
})();
