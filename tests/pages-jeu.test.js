"use strict";
const { assert, ok, read } = (() => { const h = require("./_helpers.js"), fs = require("fs"), path = require("path"); return { assert: require("assert"), ok: h.ok, read: (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8") }; })();
const A = read("js/game/achievements.js"), D = read("js/game/duel.js"), M = read("js/game/minigames.js"), P = read("js/game/play.js"), K = read("js/game/cards.js"), H = read("js/game/hub-art.js");
ok("succès : les filtres du site, et chaque famille trouve ses succès", () => {
  assert(/MAFilters\.mount/.test(A) && /key: "etat"/.test(A) && /key: "palier"/.test(A) && /key: "famille"/.test(A)); assert(!/ac-tile|data-ac-f/.test(M));
  const G = require("../js/game-core.js"), fams = Array.from(A.matchAll(/\["(\w+)", "[^"]+", (\/\^[^\]]+\/)\]/g)).map((m) => [m[1], new RegExp(m[2].slice(1, -1))]); assert(fams.length === 7, fams.length);
  const lost = G.BADGES.filter((b) => !fams.some((f) => f[1].test(b.id))).map((b) => b.id); assert(!lost.length, "sans famille : " + lost.join(", "));
  fams.forEach((f) => assert(G.BADGES.some((b) => f[1].test(b.id)), "famille vide : " + f[0]));
});
ok("défis personnels : jour, semaine, tout récupérer", () => { ["data-chal-claim", "data-chal-all", "chal-left", "data-chal-day"].forEach((x) => assert(P.includes(x), x)); });
ok("entraînement : deux dés, jamais de manette", () => { const j = H.slice(H.indexOf("art.jeux ="), H.indexOf("art.jeux =") + 260); assert((j.match(/die\(/g) || []).length === 2); assert(!/manette/i.test(H.replace(/ne pas les remplacer/, ""))); });
ok("devine : la difficulté reste choisie après la connexion", () => { assert(/brand: "", level: dv\.level \}; pm\.state/.test(M)); assert(/class="dv-d"/.test(M)); });
ok("duel : l'essentiel est là et la course s'arrête en quittant", () => {
  ["data-slot", "duel-swap", "duel-rand", "duel-go", "duel-share", "ma:duel-done", "ma:compare-opened", "window.MADuel = { profile }"].forEach((x) => assert(D.includes(x), x));
  assert(/clearTimeout\(timer\)/.test(D) && /window\.MAShop\.pop\(/.test(D)); assert(/e\.detail\.name !== "duel"\) stop\(\)/.test(D));
});
ok("plus : albums, raretés, vitrine et aide", () => { ["#/jouer/albums", "#/jouer/raretes", "#/jouer/vitrine", "data-card-guide"].forEach((x) => assert(K.slice(K.indexOf("function moreHtml"), K.indexOf("function hubHtml")).includes(x), x)); });
ok("fenêtres : la croix reste sous la barre du haut", () => { const c = read("css/components/pop-top.css"); [".modal-layer", ".dc-pop", ".fx-pop", ".x-pop", ".pe-layer", ".ac-sheet", ".guide-ov", ".lightbox-x"].forEach((x) => assert(c.includes(x), x)); assert(/padding-top: var\(--pop-top\) !important/.test(c)); assert(/className = "dc-pop bq-pop"/.test(read("js/game/collection-plus.js"))); });
ok("boutique : la carte du jour obtenue s'affiche sur sa tuile", () => { assert(/got \? `<span class="bq-got"/.test(read("js/game/shop.js"))); });
