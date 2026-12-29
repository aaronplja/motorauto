/** Un circuit et sa carte n'existent dans le jeu qu'avec une photo (config/circuitPhotos). */
const assert = require("assert"), fs = require("fs"), path = require("path"), core = require("../js/game-core"), { createGame } = require("../functions/game"), { FakeDb } = require("./fake-admin-db");
const NOW = Date.parse("2026-12-29T10:00:00+01:00"), pool = JSON.parse(fs.readFileSync(path.join(__dirname, "../functions/catalog-static.json"), "utf8"));
const game = (map) => { let s = 5; const db = new FakeDb(() => NOW); if (map) db.seed("config", "circuitPhotos", { map }); db.seed("users", "u", { username: "U" }); db.seed("collections", "u", Object.assign(core.blankCollection(), { dust: 90000 })); return createGame({ db, ts: () => db.ts(), now: () => NOW, rng: () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, cardPool: async () => pool, isAdmin: async () => true }); };
const U = { uid: "u" }, no = (p) => p.then(() => assert.fail("aurait dû être refusé"), (e) => assert(e.isGame, e.message));
(async () => {
  const on = { "ci-spa": "https://x/a.jpg", "ci-monza": "https://x/b.jpg", "ci-pau": "https://x/c.jpg" }, G = game(on);
  for (let i = 0; i < 25; i++) { const r = await G.openPack(U, { kind: "shop", pack: "circuit" }); r.cards.forEach((c) => assert(on[c.id], c.id)); }
  await no(G.craftCard(U, { id: "ci-suzuka" }));
  await no(game(null).openPack(U, { kind: "shop", pack: "circuit" }));   // aucun circuit : pack fermé
  await G.adminGameTool(U, { action: "circuitPhoto", id: "ci-suzuka", url: "https://x/d.jpg" }); assert(await G.craftCard(U, { id: "ci-suzuka" }), "photo ajoutée : la carte entre dans le jeu tout de suite");
  const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"); assert(/list = \(\) => every\(\)\.filter\(photo\)/.test(read("js/catalogue/circuit-book.js")) && /c && ph \? Object\.assign/.test(read("js/game/cards.js")), "site : même règle");
  core.setCircuits(on); assert(core.circuitRows().length === 3 && core.seenCount({ "ci-spa": 1, "ci-imola": 2, x: 1 }) === 2);
  console.log("circuits-photo OK");
})().catch((e) => { console.error(e); process.exit(1); });
