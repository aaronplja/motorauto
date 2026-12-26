"use strict";
/** Échanges refaits, filtres communs, catalogue en deux vues, page Dons, logo qui tourne sur son centre */
const { assert, read, ok } = require("./_helpers");
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");

ok("échanges : un seul conteneur, les anciens fichiers sont partis", () => {
  ["js/game/trades.js", "js/game/play-plus.js", "js/catalogue/catalog-ui.js", "js/catalogue/studio-catalog.js", "css/pages/trades.css"].forEach((f) => assert(!fs.existsSync(path.join(root, f)), f));
  const src = read("index.src.html"); ["exchange", "exchange-market", "exchange-wish", "fusion"].forEach((n) => assert(src.includes("js/game/" + n + ".js"), n));
});
ok("échanges : on ne propose et on ne vend que des doublons non verrouillés", () => {
  const x = read("js/game/exchange.js"), m = read("js/game/exchange-market.js");
  assert(/owned\(\)\[id\] > 1 && card\(id\) && !G\.isLocked\(MC\(\)\.mine\(\), id\)/.test(x)); assert(/sellable = \(\) => X\.spares\(\)\.filter/.test(m) && /"mythic"/.test(m));
});
ok("échanges : accepter et acheter demandent toujours une confirmation", () => {
  assert(/data-x-yes[\s\S]{0,260}MA\.confirm/.test(read("js/game/exchange.js"))); const m = read("js/game/exchange-market.js"); assert(/data-m-open/.test(m) && !/data-m-buy/.test(m));
});
ok("échanges : une seule action à la fois, une réponse en retard est ignorée", () => {
  const x = read("js/game/exchange.js"); assert(/if \(working\) return null; working = true/.test(x) && /me !== seq/.test(x));
});
ok("filtres : la même barre au catalogue, aux cartes, au marché, aux échanges, à la frise et aux favoris", () => {
  ["js/app.js", "js/game/cards.js", "js/game/exchange.js", "js/game/exchange-market.js", "js/game/exchange-wish.js", "js/game/frise.js"].forEach((f) => assert(read(f).includes("MAFilters.mount("), f));
});
ok("catalogue : vue en grille et vue en grand, choix gardé", () => {
  const a = read("js/app.js"); assert(/\["grid", "Vue en grille", "grid"\], \["big", "Vue en grand", "list"\]/.test(a) && /ma\.cat\.view/.test(a)); assert(!/hideSuggestions|adv-panel|brand-select/.test(a));
});
ok("dons : seulement un lien PayPal, écrit par l'administrateur principal", () => {
  const box = { window: {}, localStorage: { getItem: () => null }, document: { addEventListener() {} } }; new Function("window", "localStorage", "document", read("js/dons.js"))(box.window, box.localStorage, box.document);
  const f = box.window.MADons.isPaypal; assert(f("https://paypal.me/aaron") && f("https://www.paypal.com/donate/?hosted_button_id=ABC"));
  ["http://paypal.me/a", "https://paypal.com.pirate.fr/x", "https://pirate.fr/paypal.me/a", "javascript:alert(1)", "https://paypal.me/", ""].forEach((u) => assert(!f(u), u));
  const r = read("firestore.rules"), i = r.indexOf("match /config/dons"); assert(i > 0 && /allow create, update: if isSuper\(\)/.test(r.slice(i, i + 200)));
});
ok("logo : tourne autour du centre du disque", () => {
  const vb = /class="brand-mark" viewBox="(-?\d+) (-?\d+) (\d+) (\d+)"/.exec(read("index.src.html")).slice(1).map(Number), o = /\.brand-mark \{[^}]*transform-origin: ([\d.]+)% ([\d.]+)%/.exec(read("css/components/float.css")).slice(1).map(Number);
  assert(Math.abs(vb[0] + vb[2] * o[0] / 100) < .1 && Math.abs(vb[1] + vb[3] * o[1] / 100) < .1);
});
