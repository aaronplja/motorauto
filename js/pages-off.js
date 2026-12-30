/**
 * MOTORAUTO — pages désactivées par l'administrateur (Administration › Pages) : site_settings/pages { off: ["circuits", …] }.
 * Une page désactivée ne s'ouvre plus, pour personne (js/router.js affiche #page-closed), et tous ses boutons disparaissent.
 * Sans réglage enregistré : les circuits du catalogue sont désactivés. Le dernier réglage connu est gardé sur l'appareil pour s'appliquer dès l'arrivée.
 *   window.MA.pages = { list, off(id) → oui ou non, set(liste) → promesse, onChange(fn) }
 */
(function () {
  "use strict";
  /** [clé, nom, description, adresses, autres boutons à masquer] */
  const LIST = [
    ["circuits", "Circuits", "Liste et fiches du catalogue", ["/catalogue/circuits"]],
    ["moteurs", "Moteurs", "Liste et fiches des moteurs", ["/catalogue/moteurs", "/moteur"]],
    ["marques", "Magazine des marques", "Numéros et fiches des marques", ["/catalogue/marques", "/marque"]],
    ["frise", "Frise chronologique", "Les voitures par décennie", ["/frise"]],
    ["comparateur", "Comparateur", "Voitures face à face", ["/comparer"], ["#compare-tray", '[data-action="toggle-compare"]']],
    ["histoire", "Histoire", "La campagne, pays par pays", ["/campagne"]],
    ["duel", "Duel", "Course entre deux voitures", ["/duel"]],
    ["quiz", "Quiz", "Quiz et voiture mystère", ["/quiz"]],
    ["bataille", "Bataille", "Parties de cartes et défi du jour", ["/bataille"]],
    ["plusmoins", "Plus ou moins", "Le jeu des chiffres", ["/plusmoins"]],
    ["echanges", "Échanges et marché", "Échanges, ventes et souhaits", ["/jouer/echanges", "/echanges", "/marche", "/souhaits"]],
    ["fusion", "Fusion", "Cinq doublons contre une carte", ["/fusion", "/jouer/fusion"]],
    ["communautaires", "Défis communautaires", "Concours photo et défi du mois", ["/jouer/communautaires"]],
    ["clubs", "Clubs", "Liste et pages des clubs", ["/clubs", "/club"]],
    ["voitures", "Voitures des pilotes", "Liste et fiches", ["/communaute/voitures", "/voiture-pilote"]],
    ["classement", "Classements", "Chronos, pilotes et collections", ["/classement"]],
    ["pro", "MOTORAUTO PRO", "Offre et fiches PRO", ["/pro"]],
    ["dons", "Dons", "Page de soutien", ["/dons"]]
  ];
  const KEY = "ma_pages_off", DEF = ["circuits"], subs = [], ids = new Set(LIST.map((x) => x[0]));
  let off = DEF; try { const v = JSON.parse(localStorage.getItem(KEY) || "null"); if (Array.isArray(v)) off = v; } catch (_) { /* réglage par défaut */ }
  const has = (id) => off.includes(id), hit = (path, p) => path === p || path.startsWith(p + "/");
  const pageOf = (path) => LIST.find((x) => has(x[0]) && x[3].some((p) => hit(path, p)));
  /** boutons : une règle de style par adresse, rien à surveiller dans la page (l'administration et les flèches retour restent) */
  function style() {
    let s = document.getElementById("ma-pages-off"); if (!s) { s = document.createElement("style"); s.id = "ma-pages-off"; document.head.appendChild(s); }
    const sel = LIST.filter((x) => has(x[0])).flatMap((x) => x[3].flatMap((p) => [`a[href="#${p}"]`, `a[href^="#${p}/"]`]).map((a) => a + ":not([data-back], #bo-view *)").concat(x[4] || []));
    s.textContent = sel.length ? sel.join(", ") + " { display: none !important; }" : "";
  }
  function apply(l) {
    const next = (Array.isArray(l) ? l : DEF).filter((x) => ids.has(x)), same = next.slice().sort().join() === off.slice().sort().join(); off = next;
    try { localStorage.setItem(KEY, JSON.stringify(off)); } catch (_) { /* ignoré */ }
    if (same) return; style(); subs.forEach((f) => f()); const r = window.Router.current(); if (r && (r.name === "closed" || pageOf(r.path))) window.Router.refresh();
  }
  const ref = () => window.MAFB.db.collection("site_settings").doc("pages");
  style(); window.Router.setClosed((route) => { const x = pageOf(route.path.replace(/\/+$/, "")); return x ? x[1] : ""; });
  window.Router.register("closed", { enter: (p) => { const e = document.getElementById("closed-name"); if (e) e.textContent = window.MAI18n ? window.MAI18n.t(p.page) : p.page; } });
  window.MA.pages = { list: LIST, off: has, onChange: (f) => subs.push(f), set: (l) => ref().set({ off: l, updatedAt: window.MAFB.FieldValue.serverTimestamp() }).then(() => apply(l)) };
  (window.MAModules = window.MAModules || []).push(() => { try { ref().onSnapshot((d) => apply(d.exists ? d.data().off : DEF), () => { /* règles pas encore publiées : réglage par défaut */ }); } catch (_) { /* hors ligne */ } });
})();
