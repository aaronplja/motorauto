/**
 * MOTORAUTO — routeur par adresse (#/…).
 * Chaque « page » est un bloc .page ; une seule est visible à la fois. Les onglets d'une page
 * (ex. #/communaute/pilotes) sont des .tab-panel[data-tab]. L'adresse est partageable et le bouton
 * « retour » du navigateur fonctionne.
 */
(function () {
  "use strict";

  const DEFS = [
    { name: "home", re: /^\/?$/, keys: [] },
    { name: "welcome", re: /^\/bienvenue\/?$/, keys: [] },
    { name: "cathub", re: /^\/catalogue\/?$/, keys: [] },
    { name: "catalog", re: /^\/catalogue\/vehicules\/?$/, keys: [] },
    { name: "engines", re: /^\/catalogue\/moteurs\/?$/, keys: [] },
    { name: "circuits", re: /^\/catalogue\/circuits\/?$/, keys: [] },
    { name: "brands", re: /^\/catalogue\/marques\/?$/, keys: [] },
    { name: "magazines", re: /^\/catalogue\/magazines\/?$/, keys: [] },
    { name: "car", re: /^\/voiture\/([^/]+)\/?$/, keys: ["id"] },
    { name: "commcar", re: /^\/voiture-pilote\/([^/]+)\/?$/, keys: ["id"] },
    { name: "community", re: /^\/communaute(?:\/([^/]+))?\/?$/, keys: ["tab"], tabs: ["apercu", "voitures", "pilotes"] },
    { name: "play", re: /^\/jouer(?:\/([^/]+))?\/?$/, keys: ["tab"], tabs: ["apercu", "cartes", "plus", "albums", "raretes", "vitrine", "collection", "boutique", "echanges", "minijeux", "communaute", "defis", "cadres", "concours", "communautaires"] },
    { name: "pilotes", re: /^\/pilotes\/?$/, keys: [] },
    { name: "chat", re: /^\/chat(?:\/(.+?))?\/?$/, keys: ["sub"] },
    { name: "leaderboard", re: /^\/classement(?:\/([^/]+))?\/?$/, keys: ["tab"], tabs: ["apercu", "chronos", "circuits", "voitures", "pilotes", "collection"] },
    { name: "circuit", re: /^\/circuit\/([^/]+)\/?$/, keys: ["key"] },
    { name: "pilot", re: /^\/pilote\/([^/]+)\/?$/, keys: ["uid"] },
    { name: "post", re: /^\/post\/([^/]+)(?:\/(c))?\/?$/, keys: ["id", "com"] },
    { name: "story", re: /^\/story\/([^/]+)\/?$/, keys: ["id"] },
    { name: "posts", re: /^\/posts\/([^/]+)\/?$/, keys: ["uid"] },
    { name: "tag", re: /^\/tag\/([^/]+)\/?$/, keys: ["tag"] },
    { name: "garage", re: /^\/garage(?:\/([^/]+))?\/?$/, keys: ["tab"], tabs: ["apercu", "voitures", "suivi"] },
    { name: "settings", re: /^\/reglages(?:\/([^/]+))?\/?$/, keys: ["tab"], tabs: ["apercu", "profil", "voiture", "compte", "ambiance", "confort", "notifications", "confidentialite", "donnees"] },
    { name: "admin", re: /^\/admin(?:\/([^/]+))?\/?$/, keys: ["tab"], tabs: ["tableau", "traiter", "pilotes", "catalogue", "photos", "chiffres", "cartes", "concours", "affiche", "raretes", "jeu", "annonce", "reponses", "pro", "pages", "saisons", "travaux", "equipe", "erreurs", "journal"] },
    { name: "pro", re: /^\/pro\/?$/, keys: [] },
    { name: "compare", re: /^\/comparer(?:\/([^/]+))?\/?$/, keys: ["ids"] },
    { name: "duel", re: /^\/duel(?:\/([^/]+)\/([^/]+))?\/?$/, keys: ["a", "b"] },
    { name: "club", re: /^\/club\/([^/]+)\/?$/, keys: ["id"] },
    { name: "clubs", re: /^\/clubs\/?$/, keys: [] },
    { name: "market", re: /^\/annonces\/?$/, keys: [] },
    { name: "fusion", re: /^\/fusion\/?$/, keys: [] },
    { name: "plusmoins", re: /^\/plusmoins\/?$/, keys: [] },
    { name: "battle", re: /^\/bataille\/?$/, keys: [] },
    { name: "quizgame", re: /^\/quiz(?:\/(devine|vraifaux))?\/?$/, keys: ["mode"] },
    { name: "achievements", re: /^\/succes\/?$/, keys: [] },
    { name: "timeline", re: /^\/frise(?:\/(\d{4}))?\/?$/, keys: ["dec"] },
    { name: "campaign", re: /^\/campagne\/?$/, keys: [] },
    { name: "news", re: /^\/nouveautes\/?$/, keys: [] },
    { name: "contact", re: /^\/contact\/?$/, keys: [] },
    { name: "dons", re: /^\/dons?\/?$/, keys: [] },
    { name: "engine", re: /^\/moteur\/([^/]+)\/?$/, keys: ["key"] },
    { name: "brand", re: /^\/marque\/([^/]+)\/?$/, keys: ["key"] },
    { name: "about", re: /^\/a-propos\/?$/, keys: [] },
    { name: "legal", re: /^\/legal(?:\/([^/]+))?\/?$/, keys: ["doc"] }
  ];
  const PAGE_ID = {
    welcome: "page-welcome", post: "page-post", posts: "page-posts", tag: "page-posts", about: "page-about", notfound: "page-notfound", closed: "page-closed", home: "page-home", catalog: "page-catalog", cathub: "page-cathub", engines: "page-engines", circuits: "page-circuits", magazines: "page-magazines", brands: "page-brands", car: "vehicle-modal", commcar: "page-commcar", community: "page-community",
    leaderboard: "leaderboard-modal", circuit: "page-circuit", pilot: "public-profile-modal",
    pilotes: "page-pilotes", chat: "page-chat", garage: "garage-modal", settings: "page-settings", pro: "page-pro", engine: "page-engine", brand: "page-brand", admin: "admin-panel-modal", contact: "page-contact", dons: "page-dons", legal: "page-legal",
    duel: "page-duel", compare: "page-compare", club: "page-club", clubs: "page-clubs", market: "page-market", play: "page-play",
    fusion: "page-fusion", plusmoins: "page-plusmoins", battle: "page-battle", quizgame: "page-quizgame", achievements: "page-achievements", timeline: "page-timeline", campaign: "page-campaign", news: "page-news"
  };
  // entrée de menu mise en avant pour chaque page
  const NAV_OF = { post: "home", tag: "home", posts: "pilotes", settings: "pilotes", garage: "pilotes", admin: "pilotes", pro: "home", contact: "home", dons: "home", legal: "home", about: "home", notfound: "home", compare: "catalog", home: "home", catalog: "catalog", cathub: "catalog", engines: "catalog", circuits: "catalog", magazines: "catalog", brands: "catalog", car: "catalog", engine: "catalog", brand: "catalog", commcar: "pilotes", community: "pilotes", pilot: "pilotes", chat: "chat", leaderboard: "pilotes", circuit: "catalog", duel: "play", quiz: "play", play: "play", club: "pilotes", clubs: "pilotes", market: "pilotes", fusion: "play", plusmoins: "play", battle: "play", quizgame: "play", achievements: "play", timeline: "catalog", campaign: "play", news: "home" };
  const TITLES = {
    welcome: "MOTORAUTO | Archive automobile & communauté de pilotes", post: "Post | MOTORAUTO", tag: "Posts | MOTORAUTO", posts: "Posts du pilote | MOTORAUTO", about: "À propos | MOTORAUTO", notfound: "Page introuvable | MOTORAUTO", closed: "Page en pause | MOTORAUTO", home: "MOTORAUTO | Archive automobile & communauté de pilotes", catalog: "Véhicules | MOTORAUTO", cathub: "Catalogue | MOTORAUTO", engines: "Moteurs | MOTORAUTO", circuits: "Circuits | MOTORAUTO", magazines: "Magazines | MOTORAUTO", brands: "Magazine des marques | MOTORAUTO", community: "Communauté | MOTORAUTO",
    play: "Jouer | MOTORAUTO", chat: "Chat | MOTORAUTO", leaderboard: "Classements | MOTORAUTO", circuit: "Circuit | MOTORAUTO", pilot: "Pilote | MOTORAUTO", garage: "Mon garage | MOTORAUTO", settings: "Réglages | MOTORAUTO",
    admin: "Administration | MOTORAUTO", pro: "MOTORAUTO PRO | Modifications voiture par voiture", legal: "Informations légales | MOTORAUTO", engine: "Moteur | MOTORAUTO", brand: "Marque | MOTORAUTO", contact: "Contact | MOTORAUTO", dons: "Dons | MOTORAUTO", commcar: "Voiture de pilote | MOTORAUTO", compare: "Comparateur | MOTORAUTO", duel: "Duel | MOTORAUTO", quiz: "Quiz | MOTORAUTO", club: "Club | MOTORAUTO", clubs: "Clubs | MOTORAUTO", market: "Annonces | MOTORAUTO", car: "Fiche véhicule | MOTORAUTO",
    fusion: "Fusion de cartes | MOTORAUTO", plusmoins: "Plus ou moins | MOTORAUTO", battle: "Bataille de cartes | MOTORAUTO", quizgame: "Quiz | MOTORAUTO", achievements: "Succès | MOTORAUTO", campaign: "Histoire | MOTORAUTO", campaign: "Histoire | MOTORAUTO", timeline: "Frise chronologique | MOTORAUTO", news: "Nouveautés | MOTORAUTO"
  };
  const DEFAULT_TAB = { settings: "apercu", community: "apercu", leaderboard: "apercu", garage: "apercu", admin: "tableau", play: "apercu" };
  // anciennes adresses (liens partagés, favoris) → adresse actuelle
  const REDIRECTS = { "/profil": "/pilotes", "/compte": "/reglages/compte", "/parametres": "/reglages", "/notifications": "/", "/comparateur": "/comparer", "/fil": "/", "/accueil": "/", "/boutique": "/jouer/boutique", "/cartes": "/jouer/cartes", "/collection": "/jouer/collection", "/echanges": "/jouer/echanges", "/jeux": "/jouer", "/defis": "/jouer/defis", "/histoire": "/campagne", "/voitures": "/catalogue/vehicules", "/moteurs": "/catalogue/moteurs", "/classements": "/classement", "/concours": "/jouer/communautaires", "/reglages/carte": "/reglages/confidentialite", "/marques": "/catalogue/marques", "/communaute/fil": "/communaute", "/communaute/evenements": "/communaute", "/communaute/carte": "/communaute", "/pass": "/jouer/defis", "/apropos": "/a-propos", "/plan": "/a-propos", "/circuits": "/classement/circuits", "/annonces": "/communaute", "/pro/offre": "/pro", "/pro/explorer": "/pro", "/pro/abonnement": "/pro", "/communaute/hub-pilotes": "/communaute", "/communaute/hub-clubs": "/clubs", "/communaute/hub-classements": "/classement/chronos", "/jouer/troc": "/jouer/echanges", "/marche": "/jouer/echanges", "/souhaits": "/jouer/echanges", "/garage": "/pilotes", "/garage/apercu": "/pilotes", "/garage/voitures": "/pilotes", "/garage/parametres": "/reglages/profil", "/garage/cartes": "/jouer/cartes", "/garage/entretien": "/garage/suivi", "/garage/budget": "/garage/suivi", "/garage/projets": "/garage/suivi", "/admin/moderation": "/admin/traiter" };
  // anciennes adresses fusionnées dans l'Atelier / l'onglet Échanges : on garde la section voulue pour l'afficher à l'arrivée
  const HINTS = { "/notifications": "bell", "/marche": "market", "/souhaits": "wish", "/fusion": "fuse" };
  const handlers = {};
  let current = null, previous = null, started = false;
  // place de chaque page dans l'historique (gardée par le navigateur, même après un rechargement) : 0 = arrivée sur le site
  let pos = 0;
  const stamp = () => { const s = history.state; if (s && typeof s.maPos === "number") { pos = s.maPos; return; } pos = started && current ? pos + 1 : 0; try { history.replaceState(Object.assign({}, s, { maPos: pos }), ""); } catch (_) { /* ignoré */ } };
  let backNav = false; const scrollAt = {};
  /** saut instantané : le CSS du site anime le défilement (scroll-behavior: smooth), ce qui montrait la page « déjà défilée » qui remonte */
  function jumpTo(y) { const el = document.documentElement, prev = el.style.scrollBehavior; el.style.scrollBehavior = "auto"; window.scrollTo({ left: 0, top: y, behavior: "instant" }); el.style.scrollBehavior = prev; }
  const markBack = () => { backNav = true; setTimeout(() => { backNav = false; }, 600); };   // retour arrière : on restaure le défilement et on évite l'animation d'entrée

  function parse(hash) {
    let path = String(hash || "").replace(/^#/, "");
    if (path && path[0] !== "/") path = "/" + path;
    const wanted = path, bare = path.replace(/\/+$/, "");
    if (REDIRECTS[bare]) { path = REDIRECTS[bare]; if (HINTS[bare]) window.MAHint = HINTS[bare]; }
    for (const d of DEFS) {
      const m = path.match(d.re);
      if (!m) continue;
      const params = {};
      d.keys.forEach((k, i) => { try { params[k] = decodeURIComponent(m[i + 1] || ""); } catch (_) { params[k] = m[i + 1] || ""; } });
      if (d.tabs) {
        if (!params.tab || !d.tabs.includes(params.tab)) {
          params.tab = DEFAULT_TAB[d.name];   // adresse de section sans onglet : le menu de la section
        }
      }
      return { name: d.name, params, path, redirected: path !== wanted };
    }
    // adresse inconnue : page 404 (les ancres simples du type #contenu, sans « / », restent sur l'accueil)
    if (/^#\/./.test(String(hash || "")) && bare !== "/" && bare !== "") return { name: "notfound", params: { path: wanted }, path: wanted };
    return { name: "home", params: {}, path: "/" };
  }

  function pathOf(name, params) {
    params = params || {};
    const e = encodeURIComponent;
    switch (name) {
      case "home": return "/";
      case "cathub": return "/catalogue";
      case "catalog": return "/catalogue/vehicules";
      case "engines": return "/catalogue/moteurs";
      case "circuits": return "/catalogue/circuits";
      case "brands": return "/catalogue/marques";
      case "magazines": return "/catalogue/magazines";
      case "car": return "/voiture/" + e(params.id);
      case "commcar": return "/voiture-pilote/" + e(params.id);
      case "community": return "/communaute" + (params.tab ? "/" + params.tab : "");
      case "leaderboard": return "/classement" + (params.tab ? "/" + params.tab : "");
      case "circuit": return "/circuit/" + e(params.key);
      case "pilot": return "/pilote/" + e(params.uid);
      case "welcome": return "/bienvenue";
      case "post": return "/post/" + e(params.id);
      case "story": return "/story/" + e(params.id);
      case "posts": return "/posts/" + e(params.uid);
      case "tag": return "/tag/" + e(params.tag);
      case "play": return "/jouer" + (params.tab ? "/" + params.tab : "");
      case "garage": return "/garage" + (params.tab ? "/" + params.tab : "");
      case "settings": return "/reglages" + (params.tab ? "/" + params.tab : "");
      case "admin": return "/admin" + (params.tab ? "/" + params.tab : "");
      case "pro": return "/pro";
      case "contact": return "/contact";
      case "dons": return "/dons";
      case "engine": return "/moteur/" + e(params.key);
      case "brand": return "/marque/" + e(params.key);
      case "about": return "/a-propos";
      case "legal": return "/legal" + (params.doc ? "/" + e(params.doc) : "");
      case "duel": return "/duel" + (params.a && params.b ? "/" + e(params.a) + "/" + e(params.b) : "");
      case "club": return "/club/" + e(params.id);
      case "clubs": return "/clubs";
      case "market": return "/annonces";
      case "compare": return "/comparer" + (params.ids ? "/" + params.ids : "");
      case "fusion": return "/fusion";
      case "plusmoins": return "/plusmoins";
      case "battle": return "/bataille";
      case "quizgame": return "/quiz" + (params.mode ? "/" + e(params.mode) : "");
      case "achievements": return "/succes";
      case "timeline": return "/frise" + (params.dec ? "/" + e(params.dec) : "");
      case "campaign": return "/campagne";
      case "news": return "/nouveautes";
      default: return "/";
    }
  }

  function setActiveNav(name, tab) {
    const key = name === "play" && tab === "cadres" ? "pilotes" : NAV_OF[name] || "";   // « Cadres et titres » s'ouvre depuis le profil
    document.querySelectorAll(".desktop-navigation .nav-link").forEach((l) => {
      const on = l.dataset.nav === key;
      l.classList.toggle("active", on);
      if (on) l.setAttribute("aria-current", "page"); else l.removeAttribute("aria-current");
    });
    document.querySelectorAll(".mobile-touch-bar .touch-bar-item").forEach((l) => l.classList.toggle("active", l.dataset.touch === key));
    if (window.MAApp && window.MAApp.moveGlider) window.MAApp.moveGlider();
  }

  function showPage(name) {
    const id = PAGE_ID[name];
    document.querySelectorAll(".page").forEach((p) => {
      const on = p.id === id;
      p.classList.toggle("page-on", on);
      if (on) p.removeAttribute("aria-hidden"); else p.setAttribute("aria-hidden", "true");
    });
    document.body.dataset.page = name;
  }

  // ---------------------------------------------------------------- en-tête commun : bouton retour + titre, identique sur toutes les pages
  const back = (t, b) => [t, b || ""];
  const CARTES = "/jouer/cartes", PLUS = "/jouer/plus", DEFIS = "/jouer/communaute", MINI = "/jouer/minijeux";
  /** [titre, page de retour] ; titre null = écrit par la page elle-même (nom du club, du circuit, document légal…) ; pas de retour sur les pages de la barre du bas */
  const HEADS = {
    home: back(null), post: back("Post", "/"), posts: back(null, "/pilotes"), cathub: back("Catalogue"), catalog: back("Véhicules", "/catalogue"), engines: back("Moteurs", "/catalogue"), circuits: back("Circuits", "/catalogue"), magazines: back("Magazines", "/catalogue"), brands: back("Magazine des marques", "/catalogue"), timeline: back("Frise chronologique", "/catalogue"),
    car: back("Fiche voiture", "/catalogue/vehicules"), brand: back("Marque", "/catalogue/marques"), engine: back("Moteur", "/catalogue/moteurs"),
    fusion: back("Fusion", CARTES), campaign: back("Histoire", "/jouer"), duel: back("Duel", MINI), compare: back("Comparateur", "/catalogue/vehicules"), plusmoins: back("Plus ou moins", MINI), battle: back("Bataille", MINI), quizgame: back(null, MINI), achievements: back("Succès", DEFIS),
    clubs: back("Clubs", "/communaute"), club: back(null, "/clubs"), market: back("Annonces", "/communaute"), commcar: back("Voiture de pilote", "/communaute/voitures"), circuit: back("Circuit", "/catalogue/circuits"),
    garage: back("Suivi de ma voiture", "/pilotes"), pro: back("MOTORAUTO PRO", "/"), contact: back("Contact", "/"), dons: back("Dons", "/"), news: back("Nouveautés", "/reglages"), about: back("À propos", "/"), legal: back(null, "/"), notfound: back("Page introuvable", "/"), closed: back("Page en pause", "/")
  };
  const TAB_HEADS = {
    play: { apercu: back("Jeux"), cartes: back("Cartes", "/jouer"), plus: back("Plus", CARTES), boutique: back("Boutique", CARTES), albums: back("Albums", PLUS), raretes: back("Raretés", PLUS), vitrine: back("Ma vitrine", PLUS), collection: back("Collection", CARTES), echanges: back("Échanges", CARTES),
      minijeux: back("Entraînement", "/campagne"), communaute: back("Défis", "/jouer"), defis: back("Défis personnels", DEFIS), cadres: back("Cadres et titres", "/pilotes"), communautaires: back("Défis communautaires", DEFIS), concours: back("Défis communautaires", DEFIS) },
    community: { apercu: back("Communauté", "/"), pilotes: back("Membres", "/communaute"), voitures: back("Garages", "/communaute") },
    leaderboard: { apercu: back("Classement", "/communaute"), chronos: back("Chronos", "/classement"), circuits: back("Circuits", "/classement"), voitures: back("Modèles", "/classement"), pilotes: back("Pilotes", "/classement"), collection: back("Collectionneurs", "/classement") },
    settings: { apercu: back("Réglages", "/pilotes"), profil: back("Profil", "/reglages"), voiture: back("Ma voiture", "/reglages"), compte: back("Compte et sécurité", "/reglages"), ambiance: back("Apparence", "/reglages"), confort: back("Langue et confort", "/reglages"), notifications: back("Notifications", "/reglages"), confidentialite: back("Confidentialité", "/reglages"), donnees: back("Données et application", "/reglages") },
    admin: { tableau: back("Administration", "/pilotes"), traiter: back("À traiter", "/admin"), pilotes: back("Pilotes", "/admin"), catalogue: back("Voitures et circuits", "/admin"), photos: back("Photos du site", "/admin"), pages: back("Pages", "/admin"), chiffres: back("Chiffres", "/admin"), cartes: back("Cartes spéciales", "/admin"), concours: back("Concours photo", "/admin"), affiche: back("Voitures à l'affiche", "/admin"), raretes: back("Échelons des cartes", "/admin"), jeu: back("Réglages du jeu", "/admin"), annonce: back("Annonce", "/admin"), reponses: back("Réponses prêtes", "/admin"), pro: back("MOTORAUTO PRO", "/admin"), saisons: back("Saisons", "/admin"), travaux: back("Mode travaux", "/admin"), equipe: back("Équipe", "/admin"), erreurs: back("Erreurs du site", "/admin"), journal: back("Journal", "/admin") }
  };
  const me = () => { try { const c = window.MAApp && window.MAApp.ctx ? window.MAApp.ctx() : null; return c && c.user ? c.user.uid : ""; } catch (_) { return ""; } };
  function headOf(r) {
    if (r.name === "pilot") return back("Profil", r.params.uid && r.params.uid === me() ? "" : "/communaute/pilotes");
    return (TAB_HEADS[r.name] && TAB_HEADS[r.name][r.params.tab]) || HEADS[r.name] || null;
  }
  function renderHead(pageEl, route) {
    const h = pageEl && pageEl.querySelector(".page-head.hd"), v = headOf(route); if (!h || !v) return;
    const a = h.querySelector(".hd-back"), t = h.querySelector(".page-title");
    h.classList.toggle("hd-main", !v[1]);   // page principale (barre de navigation) : pas de retour, grand titre
    if (a) { a.hidden = !v[1]; if (v[1]) { a.setAttribute("href", "#" + v[1]); a.setAttribute("data-back", "#" + v[1]); } }
    if (t && v[0] !== null) { const x = window.MAI18n ? window.MAI18n.t(v[0]) : v[0]; if (t.textContent !== x) t.textContent = x; }
  }

  function showTab(pageEl, tab) {
    if (!pageEl) return;
    pageEl.querySelectorAll(":scope .tab-panel").forEach((p) => { p.hidden = (" " + p.dataset.tab + " ").indexOf(" " + tab + " ") < 0; });
  }

  /** titre de l'onglet du navigateur : « Boutique · Jouer | MOTORAUTO » quand la page a des sous-onglets (UX-101) */
  function titleOf(route, pageEl) {
    const base = TITLES[route.name] || TITLES.home;
    if (!pageEl || route.params.tab === undefined) return base;
    const v = headOf(route), label = v && v[0] ? v[0] : "";
    const head = base.replace(/\s*\|\s*MOTORAUTO\s*$/, "");
    if (!label || label.toLowerCase() === head.toLowerCase()) return base;
    return label + " · " + head + " | MOTORAUTO";
  }

  let closed = null;   // js/pages-off.js : pages désactivées par l'administrateur → #page-closed
  let gate = null;   // js/onboarding.js : pages réservées aux comptes → #/bienvenue
  async function dispatch() {
    stamp();
    let route = parse(location.hash);
    if (gate) { const to = gate(route); if (to) { api.go(to, { replace: true }); return; } }
    if (closed) { const page = closed(route); if (page) route = { name: "closed", params: { page }, path: route.path }; }
    if (window.MALazy && window.MALazy.need && window.MALazy.need(route.name)) {   // page dont le code n'est pas encore arrivé
      await window.MALazy.load("later"); if (parse(location.hash).path !== route.path) return;
    }
    const pageChanged = !current || current.name !== route.name || ((route.name === "car" || route.name === "commcar") && current.params.id !== route.params.id) ||
      (route.name === "pilot" && current.params.uid !== route.params.uid) || (route.name === "circuit" && current.params.key !== route.params.key);
    if (current) scrollAt[current.path] = window.scrollY;
    const wasBack = backNav; backNav = false;
    document.documentElement.classList.toggle("nav-back", wasBack);
    previous = current;
    current = route;
    const pageEl = document.getElementById(PAGE_ID[route.name]);
    // garde d'accès éventuelle (connexion / admin) : la fonction peut renvoyer un chemin de repli
    const list = handlers[route.name] || [];
    for (const h of list) {
      if (!h.guard) continue;
      const redirect = await h.guard(route.params);
      if (redirect) { api.go(redirect, { replace: true }); return; }
    }
    if (route.redirected) history.replaceState(history.state, "", "#" + route.path);
    showPage(route.name);
    // démontage des pages lourdes quittées (DEL-104) : le contenu est reconstruit à la prochaine entrée ; jamais si la nouvelle route réutilise le même bloc
    if (previous && previous.name !== route.name && PAGE_ID[previous.name] !== PAGE_ID[route.name]) {
      (handlers[previous.name] || []).forEach((h) => { if (h.leave) { try { h.leave(); } catch (e) { console.error("Route " + previous.name + " (sortie) :", e); } } });
    }
    renderHead(pageEl, route);
    if (route.params.tab !== undefined) showTab(pageEl, route.params.tab);
    setActiveNav(route.name, route.params.tab);
    document.title = titleOf(route, pageEl);
    // défilement : nouvelle adresse = haut de page tout de suite (pas d'animation depuis l'ancienne position) ; retour = retour exactement où on était
    if (route.name === "chat" && previous && previous.name === "chat") { /* la conversation glisse par-dessus la liste : js/chat/tk-main.js garde la position */ }
    else if (pageChanged || !previous || previous.path !== route.path) {
      const y = wasBack ? scrollAt[route.path] : 0;
      jumpTo(y || 0);
      if (wasBack && y) { let n = 0; const back = () => { jumpTo(y); if (Math.abs(window.scrollY - y) > 40 && n++ < 20) setTimeout(back, 100); }; requestAnimationFrame(back); }   // contenu dessiné après coup : on réessaie jusqu'à 2 s (UX-105)
      else requestAnimationFrame(() => { if (!window.scrollY || window.scrollY < 4) return; jumpTo(0); });
    }
    document.dispatchEvent(new CustomEvent("ma:route", { detail: route }));
    for (const h of list) {
      if (!h.enter) continue;
      try { await h.enter(route.params, { pageChanged, route }); } catch (e) { console.error("Route " + route.name + " :", e); }
    }
  }

  document.addEventListener("ma:auth", () => { if (current) { const el = document.getElementById(PAGE_ID[current.name]); if (el) renderHead(el, current); } });

  const api = {
    /** enregistre le comportement d'une page : { guard(params) -> chemin|undefined, enter(params, info), leave() } ; leave() libère le DOM d'une page lourde */
    register(name, def) { (handlers[name] = handlers[name] || []).push(def); },
    setGate(fn) { gate = fn; }, setClosed(fn) { closed = fn; },
    parse, pathOf,
    current: () => current,
    /** rejoue les chargements de la page affichée (bouton « Réessayer ») */
    reload() { return dispatch(); },
    previous: () => previous,
    is(name, params) {
      if (!current || current.name !== name) return false;
      return Object.keys(params || {}).every((k) => current.params[k] === params[k]);
    },
    href(name, params) { return "#" + pathOf(name, params); },
    go(target, opts) {
      const path = typeof target === "string" ? target : pathOf(target.name, target.params);
      const hash = "#" + (path[0] === "/" ? path : "/" + path);
      if (location.hash === hash || (hash === "#/" && (location.hash === "" || location.hash === "#"))) {
        if (opts && opts.force) dispatch();
        return;
      }
      if (opts && opts.replace) history.replaceState(history.state, "", hash), dispatch();
      else location.hash = hash;
    },
    /** retour : toujours la page d'avant ; arrivée directe par un lien (rien avant dans le site) = page de repli */
    back(fallback) {
      if (pos > 0) { markBack(); history.back(); }
      else api.go(fallback || "/", { replace: true });
    },
    refresh() { if (started) dispatch(); },
    start() {
      started = true;
      try { history.scrollRestoration = "manual"; } catch (_) { /* navigateur ancien : on garde le comportement par défaut */ }   // c'est le routeur qui restaure le défilement
      window.addEventListener("popstate", markBack);
      // les flèches « retour » de l'interface valent le bouton retour du navigateur : on revient à la page d'avant, là où on était
      document.addEventListener("click", (e) => {
        const a = e.target && e.target.closest ? e.target.closest("a[data-back]") : null; if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || !/^#\//.test(a.getAttribute("href") || "")) return;
        e.preventDefault(); api.back(a.getAttribute("href").slice(1));
      }, true);
      window.addEventListener("hashchange", dispatch);
      dispatch();
    }
  };
  window.Router = api;
})();
