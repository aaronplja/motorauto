"use strict";
const { assert, ok, read } = (() => { const h = require("./_helpers.js"), fs = require("fs"), path = require("path"); return { assert: require("assert"), ok: h.ok, read: (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8") }; })();
const S = read("js/game/shop.js"), K = read("js/game/cards.js");
ok("boutique : toutes les fonctions sont là", () => {
  ['data-pack="daily"', 'data-pack="bonus"', "data-daycard", "data-wheel", "data-offer-card", "data-bq-offer", "data-shop-freeze", "data-recycle", "data-dust-log", "data-bq-rates", "data-bq-log", "data-nextday", 'data-pack="shop"'].forEach((x) => assert(S.includes(x), x));
  assert(/window\.MAShop\.draw\(shop, shopData\(\)\)/.test(K));
});
ok("boutique : toucher un pack ouvre une fenêtre, l'achat ne part qu'avec le bouton", () => {
  assert(!/bq-pack[^`]*data-pack=/.test(S)); assert(/data-pack="shop" data-shop="\$\{p\.id\}"/.test(S)); assert(/if \(html === last/.test(S));
});
ok("boutique : fenêtres au centre, jamais en plein écran", () => { ["rates", "dustlog", "recycle", "guide"].forEach((k) => assert(read("css/components/card-pop.css").includes(`[data-kind="${k}"]`), k)); });
ok("chat : vraies bulles, avec une queue sur le dernier message de la série", () => { const C = read("css/pages/talk.css"); assert(/--tk-tail/.test(C) && /\.tk-m\.last \.tk-b:not\(\.big\)::after/.test(C)); });
