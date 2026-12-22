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
    { name: "cathub", re: /^\/catalogue\/?$/, keys: [] },
    { name: "catalog", re: /^\/catalogue\/vehicules\/?$/, keys: [] },
    { name: "engines", re: /^\/catalogue\/moteurs\/?$/, keys: [] },
    { name: "magazines", re: /^\/catalogue\/magazines\/?$/, keys: [] },
    { name: "car", re: /^\/voiture\/([^/]+)\/?$/, keys: ["id"] },
    { name: "commcar", re: /^\/voiture-pilote\/([^/]+)\/?$/, keys: ["id"] },
    { name: "community", re: /^\/communaute(?:\/([^/]+))?\/?$/, keys: ["tab"], tabs: ["apercu", "fil", "voitures", "pilotes"] },
    { name: "play", re: /^\/jouer(?:\/([^/]+))?\/?$/, keys: ["tab"], tabs: ["apercu", "cartes", "albums", "raretes", "vitrine", "collection", "boutique", "echanges", "minijeux", "communaute", "defis", "cadres", "concours", "communautaires"] },
    { name: "pilotes", re: /^\/pilotes\/?$/, keys: [] },
    { name: "chat", re: /^\/chat(?:\/(.+?))?\/?$/, keys: ["sub"] },
    { name: "leaderboard", re: /^\/classement(?:\/([^/]+))?\/?$/, keys: ["tab"], tabs: ["chronos", "circuits", "voitures", "pilotes", "collection"] },
    { name: "circuit", re: /^\/circuit\/([^/]+)\/?$/, keys: ["key"] },
    { name: "pilot", re: /^\/pilote\/([^/]+)\/?$/, keys: ["uid"] },
    { name: "garage", re: /^\/garage(?:\/([^/]+))?\/?$/, keys: ["tab"], tabs: ["apercu", "voitures", "suivi"] },
    { name: "settings", re: /^\/reglages(?:\/([^/]+))?\/?$/, keys: ["tab"], tabs: ["profil", "ambiance", "notifications", "carte"] },
    { name: "admin", re: /^\/admin(?:\/([^/]+))?\/?$/, keys: ["tab"], tabs: ["tableau", "moderation", "catalogue", "jeu", "pro", "journal", "erreurs"] },
    { name: "pro", re: /^\/pro\/?$/, keys: [] },
    { name: "compare", re: /^\/comparer\/([^/]+)\/?$/, keys: ["ids"] },
    { name: "duel", re: /^\/duel(?:\/([^/]+)\/([^/]+))?\/?$/, keys: ["a", "b"] },
    { name: "club", re: /^\/club\/([^/]+)\/?$/, keys: ["id"] },
    { name: "clubs", re: /^\/clubs\/?$/, keys: [] },
    { name: "market", re: /^\/annonces\/?$/, keys: [] },
    { name: "fusion", re: /^\/fusion\/?$/, keys: [] },
    { name: "cardmarket", re: /^\/marche\/?$/, keys: [] },
    { name: "wishfeed", re: /^\/souhaits\/?$/, keys: [] },
    { name: "plusmoins", re: /^\/plusmoins\/?$/, keys: [] },
    { name: "quizgame", re: /^\/quiz(?:\/(devine|vraifaux))?\/?$/, keys: ["mode"] },
    { name: "achievements", re: /^\/succes\/?$/, keys: [] },
    { name: "timeline", re: /^\/frise\/?$/, keys: [] },
    { name: "campaign", re: /^\/campagne\/?$/, keys: [] },
    { name: "news", re: /^\/nouveautes\/?$/, keys: [] },
    { name: "contact", re: /^\/contact\/?$/, keys: [] },
    { name: "engine", re: /^\/moteur\/([^/]+)\/?$/, keys: ["key"] },
    { name: "brand", re: /^\/marque\/([^/]+)\/?$/, keys: ["key"] },
    { name: "about", re: /^\/a-propos\/?$/, keys: [] },
    { name: "legal", re: /^\/legal(?:\/([^/]+))?\/?$/, keys: ["doc"] }
  ];
  const PAGE_ID = {
    about: "page-about", notfound: "page-notfound", home: "page-home", catalog: "page-catalog", cathub: "page-cathub", engines: "page-engines", magazines: "page-magazines", car: "vehicle-modal", commcar: "page-commcar", community: "page-community",
    leaderboard: "leaderboard-modal", circuit: "page-circuit", pilot: "public-profile-modal",
    pilotes: "page-pilotes", chat: "page-chat", garage: "garage-modal", settings: "page-settings", pro: "page-pro", engine: "page-engine", brand: "page-brand", admin: "admin-panel-modal", contact: "page-contact", legal: "page-legal",
    duel: "page-duel", compare: "page-catalog", club: "page-club", clubs: "page-clubs", market: "page-market", play: "page-play",
    fusion: "page-fusion", cardmarket: "page-cardmarket", wishfeed: "page-wishfeed", plusmoins: "page-plusmoins", quizgame: "page-quizgame", achievements: "page-achievements", timeline: "page-timeline", campaign: "page-campaign", news: "page-news"
  };
  // entrée de menu mise en avant pour chaque page
  const NAV_OF = { about: "home", notfound: "home", compare: "catalog", home: "home", catalog: "catalog", cathub: "catalog", engines: "catalog", magazines: "catalog", car: "catalog", engine: "catalog", brand: "catalog", commcar: "pilotes", community: "pilotes", pilot: "pilotes", chat: "chat", leaderboard: "pilotes", circuit: "pilotes", duel: "play", quiz: "play", play: "play", club: "pilotes", clubs: "pilotes", market: "pilotes", fusion: "play", cardmarket: "play", wishfeed: "play", plusmoins: "play", quizgame: "play", achievements: "play", timeline: "catalog", campaign: "play", news: "home" };
  const TITLES = {
    about: "À propos | MOTORAUTO", notfound: "Page introuvable | MOTORAUTO", home: "MOTORAUTO | Archive automobile & communauté de pilotes", catalog: "Véhicules | MOTORAUTO", cathub: "Catalogue | MOTORAUTO", engines: "Moteurs | MOTORAUTO", magazines: "Magazines | MOTORAUTO", community: "Communauté | MOTORAUTO",
    play: "Jouer | MOTORAUTO", chat: "Chat | MOTORAUTO", leaderboard: "Classements | MOTORAUTO", circuit: "Circuit | MOTORAUTO", pilot: "Pilote | MOTORAUTO", garage: "Mon garage | MOTORAUTO", settings: "Réglages | MOTORAUTO",
    admin: "Administration | MOTORAUTO", pro: "MOTORAUTO PRO | Modifications voiture par voiture", legal: "Informations légales | MOTORAUTO", engine: "Moteur | MOTORAUTO", brand: "Marque | MOTORAUTO", contact: "Contact | MOTORAUTO", commcar: "Voiture de pilote | MOTORAUTO", compare: "Comparateur | MOTORAUTO", duel: "Duel | MOTORAUTO", quiz: "Quiz | MOTORAUTO", club: "Club | MOTORAUTO", clubs: "Clubs | MOTORAUTO", market: "Annonces | MOTORAUTO", car: "Fiche véhicule | MOTORAUTO",
    fusion: "Fusion de cartes | MOTORAUTO", cardmarket: "Marché de cartes | MOTORAUTO", wishfeed: "Souhaits et échanges | MOTORAUTO", plusmoins: "Plus ou moins | MOTORAUTO", quizgame: "Quiz | MOTORAUTO", achievements: "Succès | MOTORAUTO", campaign: "Histoire | MOTORAUTO", campaign: "Histoire | MOTORAUTO", timeline: "Frise chronologique | MOTORAUTO", news: "Nouveautés | MOTORAUTO"
  };
  const DEFAULT_TAB = { settings: "profil", community: "apercu", leaderboard: "chronos", garage: "apercu", admin: "tableau", play: "apercu" };
  // anciennes adresses (liens partagés, favoris) → adresse actuelle
  const REDIRECTS = { "/communaute/evenements": "/communaute/fil", "/communaute/carte": "/communaute/fil", "/pass": "/jouer/defis", "/apropos": "/a-propos", "/plan": "/a-propos", "/circuits": "/classement/circuits", "/annonces": "/communaute", "/pro/offre": "/pro", "/pro/explorer": "/pro", "/pro/abonnement": "/pro", "/communaute/hub-pilotes": "/communaute/fil", "/communaute/hub-clubs": "/clubs", "/communaute/hub-classements": "/classement/chronos", "/jouer/troc": "/jouer/echanges", "/marche": "/jouer/echanges", "/souhaits": "/jouer/echanges", "/garage": "/pilotes", "/garage/apercu": "/pilotes", "/garage/voitures": "/pilotes", "/garage/parametres": "/reglages/profil", "/garage/cartes": "/jouer/collection", "/garage/entretien": "/garage/suivi", "/garage/budget": "/garage/suivi", "/garage/projets": "/garage/suivi", "/admin/traiter": "/admin/tableau" };
  // barres d'onglets : une seule définition, dessinée dans chaque page de la section (nav[data-section])
  const SECTIONS = {
    pilotes: { page: "pilotes", items: [] },
    play: { page: "play", items: [["apercu", "Jouer"], ["cartes", "Cartes"], ["echanges", "Échanges"], ["defis", "Défis"], ["communautaires", "Communautaires"]] },
    community: { page: "community", items: [["fil", "Fil"], ["pilotes", "Pilotes"], ["voitures", "Garages"], ["clubs", "Clubs", "/clubs", ["clubs", "club"]], ["classement", "Classement", "/classement", ["leaderboard", "circuit"]]] },
    leaderboard: { page: "leaderboard", items: [["chronos", "Chronos"], ["circuits", "Circuits"], ["voitures", "Modèles"], ["pilotes", "Pilotes"], ["collection", "Cartes"]] },
    infos: { page: "about", items: [["about", "À propos", "/a-propos", ["about"]], ["news", "Nouveautés", "/nouveautes", ["news"]], ["contact", "Contact", "/contact", ["contact"]], ["legal", "Légal", "/legal/mentions", ["legal"]]] },
    garage: { page: "garage", items: [["apercu", "Aperçu"], ["voitures", "Mes voitures"], ["suivi", "Suivi"]] },
    settings: { page: "settings", items: [["profil", "Compte"], ["ambiance", "Ambiance"], ["notifications", "Notifications"], ["carte", "Vie privée"]] },
    admin: { page: "admin", items: [["tableau", "Vue d'ensemble"], ["moderation", "Modération"], ["catalogue", "Catalogue"], ["jeu", "Jeu"], ["pro", "PRO"], ["journal", "Journal"], ["erreurs", "Erreurs"]] },
  };
  // pictogrammes et libellés courts : toutes les barres tiennent sur l'écran d'un téléphone, sans défilement
  const TAB_SHORT = { classement: "Rang", "Mes voitures": "Voitures", "Tableau de bord": "Bord", "Vie privée": "Privé", notifications: "Notifs", moderation: "Modér.", tableau: "Vue" };
  const PREFIX = { settings: "/reglages", play: "/jouer", community: "/communaute", leaderboard: "/classement", garage: "/garage", admin: "/admin" };

  // anciennes adresses fusionnées dans l'Atelier / l'onglet Échanges : on garde la section voulue pour l'afficher à l'arrivée
  const HINTS = { "/marche": "market", "/souhaits": "wish", "/fusion": "fuse" };
  const handlers = {};
  let current = null, previous = null, internalMoves = 0, started = false;
  let backNav = false; const scrollAt = {};
  /** saut instantané : le CSS du site anime le défilement (scroll-behavior: smooth), ce qui montrait la page « déjà défilée » qui remonte */
  function jumpTo(y) { const el = document.documentElement, prev = el.style.scrollBehavior; el.style.scrollBehavior = "auto"; window.scrollTo(0, y); el.style.scrollBehavior = prev; }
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
          // adresse de section sans onglet : on rouvre le dernier onglet consulté (par section), sinon l'onglet par défaut
          let last = null; if (!params.tab && d.name !== "play" && d.name !== "community") { try { last = localStorage.getItem("ma.tab." + d.name); } catch (_) { /* ignoré */ } }
          params.tab = last && d.tabs.includes(last) ? last : DEFAULT_TAB[d.name];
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
      case "magazines": return "/catalogue/magazines";
      case "car": return "/voiture/" + e(params.id);
      case "commcar": return "/voiture-pilote/" + e(params.id);
      case "community": return "/communaute" + (params.tab ? "/" + params.tab : "");
      case "leaderboard": return "/classement" + (params.tab ? "/" + params.tab : "");
      case "circuit": return "/circuit/" + e(params.key);
      case "pilot": return "/pilote/" + e(params.uid);
      case "play": return "/jouer" + (params.tab ? "/" + params.tab : "");
      case "garage": return "/garage" + (params.tab ? "/" + params.tab : "");
      case "settings": return "/reglages" + (params.tab ? "/" + params.tab : "");
      case "admin": return "/admin" + (params.tab ? "/" + params.tab : "");
      case "pro": return "/pro";
      case "contact": return "/contact";
      case "engine": return "/moteur/" + e(params.key);
      case "brand": return "/marque/" + e(params.key);
      case "about": return "/a-propos";
      case "legal": return "/legal" + (params.doc ? "/" + e(params.doc) : "");
      case "duel": return "/duel" + (params.a && params.b ? "/" + e(params.a) + "/" + e(params.b) : "");
      case "club": return "/club/" + e(params.id);
      case "clubs": return "/clubs";
      case "market": return "/annonces";
      case "fusion": return "/fusion";
      case "cardmarket": return "/marche";
      case "wishfeed": return "/souhaits";
      case "plusmoins": return "/plusmoins";
      case "quizgame": return "/quiz" + (params.mode ? "/" + e(params.mode) : "");
      case "achievements": return "/succes";
      case "timeline": return "/frise";
      case "campaign": return "/campagne";
      case "news": return "/nouveautes";
      default: return "/";
    }
  }

  function setActiveNav(name) {
    const key = NAV_OF[name] || "";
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

  // ----- Jouer : trois onglets (Cartes / Mini-jeux / Communauté) et, dessous, les sous-onglets du groupe ; la même barre est posée sur chaque sous-page
  const PLAY_SUBS = {
    cartes: [],
    minijeux: [["Bataille", "#/jouer/minijeux", () => false, "data-battle-tile"], ["Devine", "#/quiz/devine", (r) => r.name === "quizgame" && r.params.mode === "devine"], ["Duel", "#/duel", (r) => r.name === "duel"]],
    troc: [],
    communaute: [["Personnels", "#/jouer/defis", (r) => r.name === "play" && r.params.tab === "defis"], ["Communautaires", "#/jouer/communautaires", (r) => r.name === "play" && (r.params.tab === "communautaires" || r.params.tab === "concours")], ["Cadres", "#/jouer/cadres", (r) => r.name === "play" && r.params.tab === "cadres"], ["Succès", "#/succes", (r) => r.name === "achievements"]]
  };
  function playGroup(r) {
    if (r.name === "play") return { apercu: "cartes", cartes: "cartes", albums: "cartes", raretes: "cartes", vitrine: "cartes", collection: "cartes", boutique: "cartes", echanges: "troc", minijeux: "minijeux", communaute: "communaute", defis: "communaute", cadres: "communaute", concours: "communaute", communautaires: "communaute" }[r.params.tab] || "cartes";
    return { fusion: "cartes", cardmarket: "troc", wishfeed: "troc", plusmoins: "minijeux", quizgame: "minijeux", duel: "minijeux", timeline: "minijeux", achievements: "communaute" }[r.name] || "cartes";
  }
  // ---- Pilotes : le grand espace des profils. 4 onglets (Profil · Garage · Communauté · Classement) et, dessous, les sous-onglets du groupe.
  //      Un visiteur ne voit que Communauté et Classement ; le profil et le garage demandent un compte.
  const PILOT_GROUPS = [["espace", "Mon espace"], ["communaute", "Communauté"], ["classement", "Classement"]];
  const PILOT_HREF = { espace: "#/pilotes", communaute: "#/communaute/fil", classement: "#/classement/chronos" };
  const PILOT_SUBS = {
    espace: [],
    communaute: [["Fil", "#/communaute/fil", (r) => r.name === "community" && r.params.tab === "fil"], ["Membres", "#/communaute/pilotes", (r) => r.name === "community" && r.params.tab === "pilotes"], ["Garages", "#/communaute/voitures", (r) => r.name === "community" && r.params.tab === "voitures" || r.name === "commcar"], ["Clubs", "#/clubs", (r) => r.name === "clubs" || r.name === "club"], ["Sorties", "#/communaute/evenements", (r) => r.name === "community" && (r.params.tab === "evenements" || r.params.tab === "carte")]],
    classement: [["Chronos", "#/classement/chronos", (r) => r.name === "leaderboard" && r.params.tab === "chronos"], ["Circuits", "#/classement/circuits", (r) => r.name === "leaderboard" && r.params.tab === "circuits" || r.name === "circuit"], ["Modèles", "#/classement/voitures", (r) => r.name === "leaderboard" && r.params.tab === "voitures"], ["Pilotes", "#/classement/pilotes", (r) => r.name === "leaderboard" && r.params.tab === "pilotes"], ["Cartes", "#/classement/collection", (r) => r.name === "leaderboard" && r.params.tab === "collection"]]
  };
  const me = () => { try { const c = window.MAApp && window.MAApp.ctx ? window.MAApp.ctx() : null; return c && c.user ? c.user.uid : ""; } catch (_) { return ""; } };
  function pilotGroup(r) {
    if (r.name === "pilot") return r.params.uid && r.params.uid === me() ? "espace" : "communaute";
    return { pilotes: "espace", settings: "espace", garage: "espace", leaderboard: "classement", circuit: "classement" }[r.name] || "communaute";
  }
  /** Communauté : l'entrée (#/communaute) n'a que des tuiles ; les pages dessous ont un lien de retour et leurs sous-onglets. Mon espace n'a que ses sous-onglets. */
  function renderPilotBar(nav, route) {
    const g = pilotGroup(route), logged = !!me(), t = route.name === "community" ? route.params.tab : "";
    nav.removeAttribute("aria-label"); nav.removeAttribute("role"); nav.classList.add("play-bar", "inner"); nav.classList.remove("page-tabs", "fit");
    const subs = PILOT_SUBS[g] || [];
    if (t === "apercu" || (g === "espace" && (!logged || route.name !== "garage" && route.name !== "settings"))) { nav.innerHTML = ""; nav.style.display = "none"; return; }
    nav.style.display = "";
    const back = g === "espace" ? `<a class="play-back" href="#/pilotes" aria-label="Mon profil"><span aria-hidden="true">‹</span> <span class="pb-l">Mon profil</span></a>` : `<a class="play-back" href="#/communaute" aria-label="Communauté"><span aria-hidden="true">‹</span> <span class="pb-l">Communauté</span></a>`;
    nav.innerHTML = back + (subs.length ? `<div class="page-tabs fit play-subtabs${subs.length > 5 ? " many" : ""}" role="tablist" aria-label="${g === "espace" ? "Mon espace" : g === "classement" ? "Classement" : "Communauté"}" style="--n:${subs.length}">${subs.map((x) => { const on = !!x[2](route); return `<a role="tab" class="page-tab${on ? " active" : ""}" href="${x[1]}" aria-selected="${on}"${on ? ' aria-current="page"' : ""}><span class="tl" data-s="${x[4] || x[0]}">${x[0]}</span></a>`; }).join("")}</div>` : "");
  }

  function groupBar(nav, route, label, groups, subs, g, landing, hrefOf, backTo) {
    nav.removeAttribute("aria-label"); nav.removeAttribute("role"); nav.classList.add("play-bar"); nav.classList.remove("page-tabs", "fit");
    nav.classList.toggle("inner", !!backTo && !landing);
    // dans une sous-page : plus de barre des univers, seulement un lien de retour et les sous-onglets
    const inner = !!backTo && !landing, gl = (groups.find((x) => x[0] === g) || [g, g])[1];
    nav.innerHTML = inner ? `<a class="play-back" href="${hrefOf(g)}" aria-label="${gl}"><span aria-hidden="true">‹</span> <span class="pb-l">${gl}</span></a>
      <div class="page-tabs fit play-subtabs${subs[g].length > 5 ? " many" : ""}" role="tablist" aria-label="${gl}" style="--n:${subs[g].length}">${subs[g].map((s) => { const on = !!s[2](route); return `<a role="tab" class="page-tab${on ? " active" : ""}" href="${s[1]}" aria-selected="${on}"${on ? ' aria-current="page"' : ""}${s[3] ? " " + s[3] : ""}><span class="tl" data-s="${s[4] || s[0]}">${s[0]}</span></a>`; }).join("")}</div>` :
      `<div class="page-tabs fit" role="tablist" aria-label="${label}" style="--n:${groups.length}">${groups.map(([k, l]) => `<a role="tab" class="page-tab${k === g ? " active" : ""}" href="${hrefOf(k)}" aria-selected="${k === g}"${k === g ? ' aria-current="page"' : ""}><span class="tl" data-s="${l}">${l}</span></a>`).join("")}</div>
      ${landing || !subs[g].length ? "" : `<div class="page-tabs fit play-subtabs${subs[g].length > 5 ? " many" : ""}" role="tablist" aria-label="${groups.find((x) => x[0] === g)[1]}" style="--n:${subs[g].length}">${subs[g].map((s) => { const on = !!s[2](route); return `<a role="tab" class="page-tab${on ? " active" : ""}" href="${s[1]}" aria-selected="${on}"${on ? ' aria-current="page"' : ""}${s[3] ? " " + s[3] : ""}><span class="tl" data-s="${s[4] || s[0]}">${s[0]}</span></a>`; }).join("")}</div>`}`;
  }
  /** Jouer : l'entrée (#/jouer) n'a pas de barre, seulement des tuiles. Les pages dessous ont un lien de retour et, au besoin, de petits sous-onglets. */
  /** titre de page de Jouer : suit l'onglet (Défis personnels, Cadres et titres…) ; texte d'origine rétabli ailleurs */
  const HEAD_COMMU = ["Défis", "Défis communautaires", "Concours photo, batailles et défis de la communauté."];
  const PLAY_HEADS = {
    cartes: ["Jouer", "Cartes", "Tes albums, ta vitrine, la boutique et les échanges."],
    boutique: ["Cartes", "Boutique", "Packs, offres du jour et gel de série."],
    albums: ["Cartes", "Albums", "Complète tes séries de cartes."],
    raretes: ["Cartes", "Raretés", "Tes cartes, niveau par niveau."],
    vitrine: ["Cartes", "Ma vitrine", "Expose tes plus belles cartes."],
    collection: ["Cartes", "Collection", "Toutes tes cartes."],
    echanges: ["Cartes", "Échanges", "Échange tes doublons avec les autres pilotes."],
    minijeux: ["Histoire", "Mini-jeux", "Devine la voiture, Duel et Bataille."],
    communaute: ["Jouer", "Défis", "Objectifs, concours, succès."],
    defis: ["Défis", "Défis personnels", "Défi du jour, de la semaine et de la saison."],
    cadres: ["Défis", "Cadres et titres", "Équipe un cadre autour de ta photo et un titre sous ton nom."],
    communautaires: HEAD_COMMU, concours: HEAD_COMMU
  };
  function playHead(pg, route, t) {
    const h = pg && route.name === "play" && pg.id === "page-play" ? pg.querySelector(".page-head") : null; if (!h) return;
    const tag = h.querySelector(".status-tag-verified"), ti = h.querySelector(".page-title"), sub = h.querySelector(".page-sub");
    if (!tag || !ti || !sub) return;
    if (!h.dataset.d) h.dataset.d = JSON.stringify([tag.textContent, ti.textContent, sub.textContent]);
    const v = PLAY_HEADS[t] || JSON.parse(h.dataset.d);
    tag.textContent = v[0]; ti.textContent = v[1]; sub.textContent = v[2];
  }
  function renderPlayBar(nav, route) {
    nav.removeAttribute("aria-label"); nav.removeAttribute("role"); nav.classList.add("play-bar", "inner"); nav.classList.remove("page-tabs", "fit");
    const t = route.name === "play" ? route.params.tab : "";
    const pg = nav.closest(".page");
    if (t === "apercu") { nav.innerHTML = ""; nav.style.display = "none"; return; }
    nav.style.display = "";
    playHead(pg, route, t);
    let back = ["Jouer", "#/jouer"], subs = [];
    if (route.name === "play") {
      if (/^(albums|raretes|vitrine|collection|boutique|echanges)$/.test(t)) back = ["Cartes", "#/jouer/cartes"];
      else if (t === "minijeux") back = ["Histoire", "#/campagne"];
      else if (t === "defis" || t === "concours" || t === "communautaires" || t === "cadres") { back = ["Défis", "#/jouer/communaute"]; subs = []; }   // Défis : seulement le bouton retour
    } else {
      const g = playGroup(route);
      if (route.name === "campaign") back = ["Jouer", "#/jouer"];
      else if (g === "cartes") back = ["Cartes", "#/jouer/cartes"];
      else if (g === "troc") back = ["Échanges", "#/jouer/echanges"];
      else if (g === "minijeux") { back = ["Jeux", "#/jouer/minijeux"]; subs = []; }
      else { back = ["Défis", "#/jouer/communaute"]; subs = []; }
    }
    nav.innerHTML = `<a class="play-back" href="${back[1]}" aria-label="${back[0]}"><span aria-hidden="true">‹</span> <span class="pb-l">${back[0]}</span></a>` +
      (subs.length ? `<div class="page-tabs fit play-subtabs${subs.length > 5 ? " many" : ""}" role="tablist" aria-label="${back[0]}" style="--n:${subs.length}">${subs.map((s) => { const on = !!s[2](route); return `<a role="tab" class="page-tab${on ? " active" : ""}" href="${s[1]}" aria-selected="${on}"${on ? ' aria-current="page"' : ""}${s[3] ? " " + s[3] : ""}><span class="tl" data-s="${s[4] || s[0]}">${s[0]}</span></a>`; }).join("")}</div>` : "");
  }
  function renderSectionTabs(pageEl, route) {
    if (!pageEl) return;
    pageEl.querySelectorAll("nav[data-section]").forEach((nav) => {
      const sec = SECTIONS[nav.dataset.section]; if (!sec) return;
      if (nav.dataset.section === "play") { renderPlayBar(nav, route); return; }
      if (nav.dataset.section === "pilotes") {
        const wrap = nav.parentElement; if (wrap && wrap.firstElementChild !== nav) wrap.insertBefore(nav, wrap.firstElementChild);   // même place sur chaque page de l'espace
        renderPilotBar(nav, route); return;
      }
      nav.setAttribute("role", "tablist"); nav.classList.add("page-tabs", "fit"); nav.style.setProperty("--n", sec.items.length); nav.setAttribute("aria-label", "Sections");
      nav.innerHTML = sec.items.map((it) => {
        const custom = !!it[2], href = "#" + (custom ? it[2] : PREFIX[nav.dataset.section] + "/" + it[0]);
        const on = custom ? it[3].indexOf(route.name) >= 0 : route.name === sec.page && route.params.tab === it[0];
        return `<a role="tab" class="page-tab${on ? " active" : ""}" href="${href}"${custom ? "" : ` data-tab="${it[0]}"`}${on ? ' aria-selected="true" aria-current="page"' : ' aria-selected="false"'}><span class="tl" data-s="${TAB_SHORT[it[0]] || TAB_SHORT[it[1]] || it[1]}">${it[1]}</span></a>`;
      }).join("");
    });
    const act = pageEl.querySelector(".page-tab.active");
    if (act && act.scrollIntoView) { const bar = act.parentElement; if (bar && bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: Math.max(0, act.offsetLeft - 24), behavior: "auto" }); }
  }

  function showTab(pageEl, tab) {
    if (!pageEl) return;
    pageEl.querySelectorAll(":scope .page-tab").forEach((a) => {
      if (a.closest(".play-bar")) return;
      const on = a.dataset.tab === tab;
      a.classList.toggle("active", on);
      a.setAttribute("aria-selected", on ? "true" : "false");
    });
    pageEl.querySelectorAll(":scope .tab-panel").forEach((p) => { p.hidden = (" " + p.dataset.tab + " ").indexOf(" " + tab + " ") < 0; });
  }

  /** titre de l'onglet du navigateur : « Boutique · Jouer | MOTORAUTO » quand la page a des sous-onglets (UX-101) */
  function titleOf(route, pageEl) {
    const base = TITLES[route.name] || TITLES.home;
    if (!pageEl || route.params.tab === undefined) return base;
    const act = pageEl.querySelector(".page-tab.active");
    const label = act ? act.textContent.replace(/\s+/g, " ").trim() : "";
    const head = base.replace(/\s*\|\s*MOTORAUTO\s*$/, "");
    if (!label || label.toLowerCase() === head.toLowerCase()) return base;
    return label + " · " + head + " | MOTORAUTO";
  }

  async function dispatch() {
    const route = parse(location.hash);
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
    if (route.redirected) history.replaceState(null, "", "#" + route.path);
    showPage(route.name);
    // démontage des pages lourdes quittées (DEL-104) : le contenu est reconstruit à la prochaine entrée ; jamais si la nouvelle route réutilise le même bloc
    if (previous && previous.name !== route.name && PAGE_ID[previous.name] !== PAGE_ID[route.name]) {
      (handlers[previous.name] || []).forEach((h) => { if (h.leave) { try { h.leave(); } catch (e) { console.error("Route " + previous.name + " (sortie) :", e); } } });
    }
    renderSectionTabs(pageEl, route);
    if (route.params.tab !== undefined) showTab(pageEl, route.params.tab);
    if (route.params.tab !== undefined) { try { localStorage.setItem("ma.tab." + route.name, route.params.tab); } catch (_) { /* ignoré */ } }
    setActiveNav(route.name);
    document.title = titleOf(route, pageEl);
    // défilement : nouvelle adresse = haut de page tout de suite (pas d'animation depuis l'ancienne position) ; retour = retour exactement où on était
    if (pageChanged || !previous || previous.path !== route.path) {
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

  document.addEventListener("ma:auth", () => { if (current) { const el = document.getElementById(PAGE_ID[current.name]); if (el) renderSectionTabs(el, current); } });

  const api = {
    /** enregistre le comportement d'une page : { guard(params) -> chemin|undefined, enter(params, info), leave() } ; leave() libère le DOM d'une page lourde */
    register(name, def) { (handlers[name] = handlers[name] || []).push(def); },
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
      internalMoves++;
      if (opts && opts.replace) history.replaceState(null, "", hash), dispatch();
      else location.hash = hash;
    },
    /** retour : historique du navigateur si on vient du site, sinon repli */
    back(fallback) {
      if (internalMoves > 0) { internalMoves--; history.back(); }
      else api.go(fallback || "/", { replace: true });
    },
    refresh() { if (started) dispatch(); },
    start() {
      started = true;
      try { history.scrollRestoration = "manual"; } catch (_) { /* navigateur ancien : on garde le comportement par défaut */ }   // c'est le routeur qui restaure le défilement
      window.addEventListener("popstate", markBack);
      // les liens « ← retour » de l'interface valent le bouton retour du navigateur : on revient là où on était
      document.addEventListener("click", (e) => { const a = e.target && e.target.closest ? e.target.closest("a.back-link, a.play-back, a.ssn-back, a[data-back]") : null; if (a && /^#\//.test(a.getAttribute("href") || "")) markBack(); }, true);
      window.addEventListener("hashchange", dispatch);
      dispatch();
    }
  };
  window.Router = api;
})();
