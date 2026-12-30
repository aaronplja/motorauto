/**
 * MOTORAUTO — Administration : le socle (chargé à la demande, groupe « admin »).
 *   menu (js/admin/bo-*.js déclarent leurs écrans avec BO.view), données gardées en mémoire puis rafraîchies, fenêtres au centre, recherche, pastilles.
 * Un écran = une adresse #/admin/<nom>. Il s'affiche tout de suite avec les dernières données connues, puis se met à jour.
 * Les droits sont vérifiés par les règles Firestore et les fonctions du serveur : cette interface n'est qu'une commodité.
 */
(function () {
  "use strict";
  let C = null, cur = "", win = null, back = null, timer = 0, busy = false;
  const VIEWS = new Map(), GROUPS = ["Au quotidien", "Jeu", "Publier", "Site"], $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ms = (t) => (t && t.toMillis ? t.toMillis() : t && t.seconds ? t.seconds * 1000 : Number(t) || 0), nf = (n) => Number(n || 0).toLocaleString("fr-FR"), pl = (n, a, b) => `${nf(n)} ${n > 1 ? b || a + "s" : a}`;
  const when = (t) => { const v = ms(t); if (!v) return ""; const m = Math.round((Date.now() - v) / 60000); return m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : m < 10080 ? `il y a ${Math.round(m / 1440)} j` : new Date(v).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }); };
  const IC = (n) => (window.MAEmoji ? window.MAEmoji.icon(n) : "");   // dessins communs : js/emoji-icons.js
  const PATHS = {
    home: IC("home"), inbox: '<path d="M4 13l2.500-8h11L20 13v6H4z"/><path d="M4 13h5l1.500 2.500h3L15 13h5"/>', pilots: IC("people"),
    car: IC("car"), chart: IC("chart"), cards: IC("cards"),
    trophy: IC("trophy"), star: IC("star_o"), layers: '<path d="m12 3.500 9 4.700-9 4.700-9-4.700zM3.500 12.500 12 17l8.500-4.500M3.500 16.500 12 21l8.500-4.500"/>',
    dial: '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/>', horn: IC("mega"), reply: '<path d="M10 5 4 11l6 6M4 11h10a6 6 0 0 1 6 6v2"/>', pro: IC("wrench"),
    cone: IC("cone"), bug: '<path d="M8 9a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0zM12 5V3M4 8l4 2M20 8l-4 2M3.500 13.500H8M16 13.500h4.500M5 19l3.300-2.500M19 19l-3.300-2.500"/>', shield: IC("shield"), log: IC("clock"),
    news: IC("news"), heart: IC("heart_o"), plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', next: '<path d="m9 5 7 7-7 7"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', gift: IC("gift"),
    lens: '<circle cx="11" cy="11" r="7"/><path d="M20.500 20.500 16 16"/>', trash: IC("trash"), pen: IC("pencil"), photo: IC("picture"), out: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>', mute: IC("mute"), chat: IC("chat"), dl: '<path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M5 20h14"/>', q: IC("question")
  };
  const ico = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[k] || PATHS.star}</svg>`;
  const skel = (n) => `<div class="bo-skel" role="status" aria-label="Chargement">${'<i class="skel"></i>'.repeat(n || 3)}</div>`;
  const empty = (t, s, btn) => `<div class="bo-empty"><b>${t}</b>${s ? `<p>${s}</p>` : ""}${btn || ""}</div>`;
  const sw = (on, attrs, label) => `<button type="button" class="bo-sw" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" ${attrs || ""}><i></i></button>`;

  // ------------------------------------------------------------------ données : gardées une minute, montrées tout de suite, relues derrière
  const SRC = {}, MEM = new Map(), FRESH = 60000;
  const docs = (q) => q.get().then((s) => s.docs.map((d) => Object.assign({ id: d.id }, d.data())));
  function source(key, fn) { SRC[key] = fn; }
  function load(key, force) {
    const m = MEM.get(key) || {}; if (m.p) return m.p; if (!force && m.at && Date.now() - m.at < FRESH) return Promise.resolve(m.v);
    m.p = Promise.resolve().then(() => SRC[key](C)).then((v) => { MEM.set(key, { v, at: Date.now() }); return v; }, (e) => { MEM.set(key, { v: m.v, at: m.at, err: e }); throw e; }); MEM.set(key, m); return m.p;
  }
  const get = (key) => (MEM.get(key) || {}).v, drop = (...k) => k.forEach((x) => { const m = MEM.get(x); if (m) m.at = 0; }), put = (key, v) => MEM.set(key, { v, at: Date.now() });
  /** affiche avec ce qu'on a, relit, puis réaffiche si l'écran est toujours là et que personne n'est en train d'écrire dedans */
  function use(host, keys, draw) {
    const paint = () => { draw(); head(); };
    const id = cur, known = keys.every((k) => get(k) !== undefined), stale = keys.some((k) => { const m = MEM.get(k); return !m || !m.at || Date.now() - m.at > FRESH; });
    if (known) paint(); else host.innerHTML = skel();
    if (!stale) return;
    Promise.all(keys.map((k) => load(k).catch((e) => { if (get(k) === undefined) throw e; }))).then(() => { const a = document.activeElement; if (id !== cur || !host.isConnected || (known && ((a && host.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || win))) return; paint(); }, (e) => { if (id === cur && host.isConnected && !known) host.innerHTML = empty("Lecture impossible", esc(/permission/i.test(String(e.code || e.message)) ? "La base a refusé la lecture : publie les règles Firestore." : "Vérifie ta connexion, puis réessaie."), `<button type="button" class="cta-btn fill-btn" data-bo-again>Réessayer</button>`); });
  }
  source("users", () => docs(C.db.collection("users").limit(1000)).then((l) => l.map((u) => Object.assign(u, { name: String(u.username || "Pilote") })).sort((a, b) => a.name.localeCompare(b.name, "fr"))));
  const userName = (uid) => { const u = (get("users") || []).find((x) => x.id === uid); return u ? u.name : ""; };

  // ------------------------------------------------------------------ menu
  function view(id, def) { VIEWS.set(id, Object.assign({ id }, def)); }
  const badgeOf = (v) => { let n = 0; try { n = v.badge ? v.badge() || 0 : 0; } catch (_) { n = 0; } return n; };
  const subOf = (v) => { try { return v.sub ? v.sub() || "" : ""; } catch (_) { return ""; } };
  const inGroup = (g) => Array.from(VIEWS.values()).filter((v) => v.group === g).sort((a, b) => a.order - b.order);
  const LINKS = [["Publier", "Nouveautés du site", "Écrire et publier une annonce longue", "#/nouveautes", "news", "nouveautes news article publier"], ["Publier", "Page Dons", "Message, lien PayPal, ouverture au public", "#/dons", "heart", "dons paypal"]];
  const rowHtml = (href, icon, title, sub, n, on) => `<a class="bo-row${on ? " on" : ""}" href="${href}"${on ? ' aria-current="page"' : ""}><i class="bo-ic">${ico(icon)}</i><span><b>${title}</b>${sub ? `<small>${sub}</small>` : ""}</span>${n ? `<em class="bo-n">${n > 99 ? "99+" : n}</em>` : ""}${ico("next")}</a>`;
  function menuHtml(side) {
    return GROUPS.map((g) => `<section class="bo-menu"><h2>${g}</h2><div>${inGroup(g).map((v) => rowHtml("#/admin/" + v.id, v.icon, v.title, side ? "" : esc(subOf(v) || v.desc || ""), badgeOf(v), side && cur === v.id)).join("")}${LINKS.filter((l) => l[0] === g).map((l) => rowHtml(l[3], l[4], l[1], side ? "" : l[2], 0)).join("")}</div></section>`).join("");
  }
  let sideSig = "";
  function side() { const el = $("bo-side"); if (!el || !matchMedia("(min-width: 1000px)").matches) return; const h = rowHtml("#/admin/tableau", "home", "Accueil", "", 0, cur === "tableau") + menuHtml(true); if (h !== sideSig || !el.children.length) { el.innerHTML = sideSig = h; } }

  /** carte de tête, comme sur les pages du site : le chiffre du moment, à quoi sert l'écran et son illustration */
  const ART = { traiter: "comprendre", pilotes: "membres", catalogue: "vehicules", photos: "vitrine", chiffres: "classement", cartes: "cartes", concours: "succes", affiche: "devine", raretes: "raretes", jeu: "roue", annonce: "defis", reponses: "commu", pro: "moteurs", pages: "albums", saisons: "packBonus", travaux: "garages", equipe: "clubs", erreurs: "quiz", journal: "historique" };
  function head() {
    const h = document.querySelector("#bo-view .bo-head"), v = VIEWS.get(cur); if (!h || !v || !window.MA.rankHero) return;
    const s = subOf(v), m = /^(\d[\d\s\u202f.,]*)\s*(.*)$/.exec(s), sig = cur + s; if (h.dataset.sig === sig) return; h.dataset.sig = sig;
    h.innerHTML = window.MA.rankHero({ small: m ? m[2].charAt(0).toUpperCase() + m[2].slice(1) : v.group, big: esc(m ? m[1].trim() : s || v.title), text: esc(v.lead || v.desc), art: ART[cur] });
    if (!m) { const b = h.querySelector(".bq-wt > b"), t = document.createElement("h3"); t.textContent = b.textContent; b.replaceWith(t); }
  }
  /** affiche l'écran demandé dans #bo-view (l'écran PRO garde son propre conteneur) */
  function show(id) {
    const host = $("bo-view"); if (!host) return; const v = VIEWS.get(id); cur = id; closePop(); side();
    host.className = "bo-view v-" + id; host.innerHTML = "";
    if (!v || !v.render) return;
    if (v.desc && id !== "tableau") { host.innerHTML = `<div class="bo-head"></div><div class="bo-body"></div>`; head(); v.render(host.lastElementChild); } else { host.innerHTML = `<div class="bo-body"></div>`; v.render(host.firstElementChild); }
  }
  const again = () => { const v = VIEWS.get(cur), b = document.querySelector("#bo-view .bo-body"); if (v && v.render && b) v.render(b); head(); };

  // ------------------------------------------------------------------ fenêtre au centre
  function pop(title, html, o) {
    closePop(); o = o || {}; back = document.activeElement;
    win = document.createElement("div"); win.className = "dc-pop bo-pop" + (o.wide ? " wide" : ""); win.dataset.noI18n = ""; win.setAttribute("data-no-i18n", "");
    win.innerHTML = `<div class="bo-win" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header>${o.head || `<h2>${esc(title)}</h2>`}<button type="button" class="dc-x" data-bo-x aria-label="Fermer">${ico("x")}</button></header><div class="bo-in">${html}</div>${o.foot ? `<footer>${o.foot}</footer>` : ""}</div>`;
    document.body.appendChild(win); document.documentElement.classList.add("fx-lock"); const w = win;
    w.addEventListener("mousedown", (e) => { w._d = e.target === w; });
    w.addEventListener("click", (e) => { if (w.dataset.busy) return; if ((e.target === w && w._d) || e.target.closest("[data-bo-x]")) { closePop(); return; } if (o.click) o.click(e, w); });
    if (o.input) w.addEventListener("input", (e) => o.input(e, w)); if (o.change) w.addEventListener("change", (e) => o.change(e, w));
    if (o.submit) w.addEventListener("submit", (e) => { e.preventDefault(); if (!w.dataset.busy) o.submit(e, w); });
    const f = o.focus ? w.querySelector(o.focus) : null; (f || w.querySelector(".dc-x")).focus({ preventScroll: true }); w.onclosed = o.closed; return w;
  }
  function closePop() { if (!win) return; const w = win; win = null; w.remove(); document.documentElement.classList.remove("fx-lock"); if (back && back.isConnected) back.focus({ preventScroll: true }); back = null; if (w.onclosed) w.onclosed(); }
  document.addEventListener("keydown", (e) => {
    if (win && !document.querySelector(".ma-confirm")) {
      if (e.key === "Escape" && !win.dataset.busy) { e.preventDefault(); e.stopPropagation(); closePop(); return; }
      if (e.key === "Tab") { const l = Array.from(win.querySelectorAll("a[href], button:not([disabled]), input:not([hidden]), select, textarea")).filter((x) => x.offsetParent), a = l[0], z = l[l.length - 1]; if (a && e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (a && !e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
      return;
    }
    // recherche au clavier : « / » ou Cmd/Ctrl + K, depuis n'importe quel écran de l'administration
    if (!cur || !C || !C.Router.is("admin")) return;
    if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || ""))) { e.preventDefault(); finder(); }
  }, true);
  window.addEventListener("hashchange", closePop);

  /** une action à la fois : le bouton attend, l'erreur s'affiche, le résultat revient (null si échec) */
  async function run(btn, fn, okMsg) {
    if (busy) return null; busy = true; const w = win, old = btn && btn.innerHTML; if (btn) { btn.disabled = true; btn.classList.add("is-busy"); } if (w) w.dataset.busy = "1";
    let r = null, ko = null; try { r = await fn(); if (r == null) r = true; } catch (e) { ko = e; }
    busy = false; if (w) delete w.dataset.busy; if (btn && btn.isConnected) { btn.disabled = false; btn.classList.remove("is-busy"); if (old !== btn.innerHTML && ko) btn.innerHTML = old; }
    if (ko) { C.toast(/permission-denied|insufficient permissions/i.test(String(ko.code || ko.message)) ? "Refusé par la base : publie les règles Firestore." : ko.message || "Action impossible.", "err"); return null; }
    if (okMsg) C.toast(typeof okMsg === "function" ? okMsg(r) : okMsg, "ok"); return r;
  }
  const log = (a, o) => { if (window.MALog) window.MALog.log(a, o || {}); drop("log"); }, tool = (action, d) => window.MAGameAPI.call("adminGameTool", Object.assign({ action }, d || {})), ask = (t, ok, soft) => window.MA.confirm(t, { ok, danger: !soft });

  // ------------------------------------------------------------------ choisir une voiture (recherche, puis un toucher)
  const carName = (c) => (c ? [String(c.model || "").toLowerCase().startsWith(String(c.brand || "").toLowerCase() + " ") ? "" : c.brand, c.model].filter(Boolean).join(" ") : "");
  const thumb = (u) => `<img src="${esc(C.safeUrl(u) || window.MA.FALLBACK_CAR)}" alt="" loading="lazy" decoding="async" data-fallback="car">`;
  const findCars = (q, n) => { const all = C.cars.concat(C.pending || []); return (q.trim() ? window.MA.searchCars(all, q) : []).slice(0, n || 12); };
  function pickCar(title, done, o) {
    o = o || {};
    pop(title, `<label class="fx-search">${window.MAFilters.ico("lens")}<input type="search" id="bo-pick" placeholder="Marque, modèle…" aria-label="Rechercher une voiture" autocomplete="off"></label>${o.auto ? `<button type="button" class="cta-btn btn-ghost" data-auto>${o.auto}</button>` : ""}<div class="bo-res"></div>`, {
      focus: "#bo-pick", input: (e, w) => { w.querySelector(".bo-res").innerHTML = findCars(e.target.value).map((c) => `<button type="button" class="bo-row" data-car="${esc(c.id)}">${thumb(c.image)}<span><b>${esc(carName(c))}</b><small>${esc(c.years || "")}</small></span></button>`).join("") || (e.target.value.trim() ? `<p class="bo-none">Aucune voiture trouvée.</p>` : ""); },
      click: (e) => { if (e.target.closest("[data-auto]")) { closePop(); done(null); return; } const b = e.target.closest("[data-car]"); if (b) { const c = C.carsById.get(b.dataset.car) || (C.pending || []).find((x) => x.id === b.dataset.car); closePop(); done(c); } }
    });
  }

  // ------------------------------------------------------------------ recherche : écrans, gestes, pilotes, voitures
  const ACTS = [];   // [titre, mots, icône, fonction]
  const act = (title, words, icon, fn) => ACTS.push([title, words, icon, fn]);
  function results(q) {
    const n = C.normalize(q).trim(); if (!n) return ACTS.slice(0, 6).map((a) => ({ i: a[2], t: a[0], s: "Action", go: a[3] }));
    const hit = (t) => n.split(/\s+/).every((w) => C.normalize(t).includes(w)), out = [];
    VIEWS.forEach((v) => { if (v.title && hit(v.title + " " + (v.desc || "") + " " + (v.words || ""))) out.push({ i: v.icon, t: v.title, s: v.group || "Administration", href: "#/admin/" + v.id }); });
    LINKS.forEach((l) => { if (hit(l[1] + " " + l[5])) out.push({ i: l[4], t: l[1], s: l[0], href: l[3] }); });
    ACTS.forEach((a) => { if (hit(a[0] + " " + a[1])) out.push({ i: a[2], t: a[0], s: "Action", go: a[3] }); });
    (get("users") || []).filter((u) => C.normalize(u.name).includes(n)).slice(0, 6).forEach((u) => out.push({ i: "pilots", t: u.name, s: "Pilote", go: () => window.MABO.pilot(u.id) }));
    if (n.length > 1) findCars(q, 6).forEach((c) => out.push({ i: "car", t: carName(c), s: "Voiture" + (c.years ? " · " + c.years : ""), go: () => window.MABO.car(c.id) }));
    return out.slice(0, 18);
  }
  let found = [];
  function finder() {
    load("users").then(() => { if (win && win.querySelector("#bo-find")) draw(win.querySelector("#bo-find").value); }).catch(() => {});
    const draw = (q) => { found = results(q); win.querySelector(".bo-res").innerHTML = found.map((r, i) => `<button type="button" class="bo-row${i ? "" : " first"}" data-f="${i}"><i class="bo-ic">${ico(r.i)}</i><span><b>${esc(r.t)}</b><small>${esc(r.s)}</small></span>${ico("next")}</button>`).join("") || `<p class="bo-none">Rien trouvé. Essaie un pseudo, un modèle ou « annonce ».</p>`; };
    const go = (r) => { if (!r) return; closePop(); if (r.href) location.hash = r.href.slice(1); else r.go(); };
    pop("Rechercher", `<label class="fx-search">${window.MAFilters.ico("lens")}<input type="search" id="bo-find" placeholder="Pilote, voiture, réglage…" aria-label="Rechercher dans l'administration" autocomplete="off"></label><div class="bo-res"></div>`, { focus: "#bo-find", input: (e) => draw(e.target.value), click: (e) => { const b = e.target.closest("[data-f]"); if (b) go(found[Number(b.dataset.f)]); } });
    win.querySelector("#bo-find").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); go(found[0]); } if (e.key === "ArrowDown") { const f = win.querySelector("[data-f]"); if (f) { e.preventDefault(); f.focus(); } } });
    win.querySelector(".bo-res").addEventListener("keydown", (e) => { const l = Array.from(win.querySelectorAll("[data-f]")), i = l.indexOf(document.activeElement); if (e.key === "ArrowDown" && l[i + 1]) { e.preventDefault(); l[i + 1].focus(); } if (e.key === "ArrowUp") { e.preventDefault(); (l[i - 1] || win.querySelector("#bo-find")).focus(); } });
    draw("");
  }

  // ------------------------------------------------------------------ pastille « à traiter » (menu du compte et menu de l'administration)
  const setTodo = (n, pro) => { document.body.dataset.adminTodo = String(n); if (pro != null) document.body.dataset.proTodo = String(pro); todoN = n; document.dispatchEvent(new CustomEvent("ma:admin-todo", { detail: { count: n } })); side(); };
  let todoN = 0;
  async function refresh(force) { if (!C || !C.isAdmin) { setTodo(0, 0); return; } try { const l = await load("todo", force); setTodo(l.filter((x) => !x.soft).length, l.filter((x) => x.k === "pro").length); } catch (_) { /* pastille facultative */ } }
  window.MAAdminTodo = { count: () => todoN, refresh: () => refresh(true) };

  window.MABO = { VIEWS, view, act, source, load, get, put, drop, use, docs, pop, closePop, run, ask, log, tool, pickCar, finder, show, again, menuHtml, refresh, setTodo, badgeOf, results,
    esc, ms, nf, pl, when, ico, skel, empty, sw, thumb, carName, findCars, userName, FRESH, at: () => cur, ctx: () => C, popEl: () => win };

  (window.MAModules = window.MAModules || []).push(function (ctx) {
    C = ctx;
    ctx.Router.register("admin", { enter: (p) => { if (ctx.isAdmin) show(p.tab || "tableau"); }, leave: () => { cur = ""; closePop(); } });
    document.addEventListener("click", (e) => { const t = e.target; if (!t.closest) return; if (t.closest("[data-bo-again]")) { again(); return; } if (t.closest("[data-bo-find]")) finder(); });
    const start = () => { clearInterval(timer); if (!ctx.isAdmin) { MEM.clear(); setTodo(0, 0); return; } refresh(); timer = setInterval(() => { if (!document.hidden) refresh(); }, 180000); };
    document.addEventListener("ma:auth", () => setTimeout(start, 300)); document.addEventListener("ma:admin-refresh", () => refresh(true)); matchMedia("(min-width: 1000px)").addEventListener("change", side); start();
  });
})();
