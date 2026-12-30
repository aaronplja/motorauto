"use strict";
/** Audit complet, lot 1 : liens de notification, chronos impossibles, envois en rafale, fiches en double, règles */
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, ".."), read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const core = require("../js/game-core.js"), guard = require("../functions/guard.js");
let bad = 0; const ok = async (n, f) => { try { await f(); console.log("  ok - " + n); } catch (e) { bad++; console.log("  ÉCHEC - " + n + " : " + e.message); } };
const fakeDb = (docs) => ({ collection: (c) => ({ doc: (id) => { const k = c + "/" + id, snap = () => ({ exists: k in docs, data: () => docs[k] }); return { get: async () => snap(), _s: snap, _k: k }; } }), runTransaction: async (f) => f({ get: async (r) => r._s(), set: (r, v) => { docs[r._k] = v; } }) });
(async () => {
  await ok("push : un pilote ne peut pas envoyer vers un autre site", () => {
    const src = read("functions/push.js"), a = src.slice(src.indexOf("const PILOT"), src.indexOf("\n", src.indexOf("const absolute"))), abs = vm.runInNewContext("const SITE='https://motorauto.fr';" + a + ";absolute");
    assert.strictEqual(abs("https://piege.fr", "dm"), "https://motorauto.fr/"); assert.strictEqual(abs("javascript:alert(1)", "game"), "https://motorauto.fr/"); assert.strictEqual(abs("//piege.fr", "like"), "https://motorauto.fr/");
    assert.strictEqual(abs("https://motorauto.fr.piege.com/", "dm"), "https://motorauto.fr/"); assert.strictEqual(abs("#/post/1", "like"), "https://motorauto.fr/#/post/1"); assert.strictEqual(abs("chat.html#dm/a", "dm"), "https://motorauto.fr/chat.html#dm/a");
  });
  await ok("notification refusée : pilote bloqué, puis rafale", async () => {
    assert.strictEqual(await guard.refused(fakeDb({ "blocks/b": { uids: ["a"] } }), "b", { fromUid: "a" }), true);
    const db = fakeDb({}); let last = false; for (let i = 0; i < 120; i++) last = await guard.refused(db, "b", { fromUid: "a" }); assert.strictEqual(last, false); assert.strictEqual(await guard.refused(db, "b", { fromUid: "a" }), true); assert.strictEqual(await guard.refused(db, "b", { fromUid: "c" }), false);
  });
  await ok("chrono impossible retiré, chrono normal gardé", async () => {
    assert.strictEqual(await guard.badLap(fakeDb({}), { track: "Spa-Francorchamps", chronoMs: 60000, pilotUid: "a" }), true);
    assert.strictEqual(await guard.badLap(fakeDb({}), { track: "Spa-Francorchamps", chronoMs: 160000, pilotUid: "a" }), false);
    assert.strictEqual(await guard.badLap(fakeDb({}), { track: "Circuit inconnu", chronoMs: 20000, pilotUid: "a" }), false);
  });
  await ok("fiches en double : les cartes gagnées suivent la fiche gardée", () => {
    const d = core.foldDupes({ owned: { "audi-rs-3-8y": 2, "audi-rs3-8y": 1 }, lv: { "audi-rs-3-8y": 3 } });
    assert.deepStrictEqual(d, { owned: { "audi-rs3-8y": 3 }, lv: { "audi-rs3-8y": 3 } });
    const idx = read("js/catalogue/car-index.js"); Object.keys(core.DUPES).forEach((k) => { assert(!idx.includes('"' + k + '"'), k); assert(idx.includes('"' + core.DUPES[k] + '"')); });
  });
  await ok("règles : réactions, blocage, liens, type « game »", () => {
    const r = read("firestore.rules"), emo = /EMO: \[(.*?)\]/.exec(read("js/chat/tk-store.js"))[1].replace(/"/g, "'");
    assert(r.includes(emo) && /function ownReaction/.test(r) && /!blockedIn\(convId\)/.test(r) && /type != 'game' \|\| isAdmin\(\)/.test(r));
    const re = new RegExp("^" + /link\.matches\('(.*?)'\)/.exec(r)[1] + "$");
    ["#/post/a", "index.html", "index.html#/voiture/x", "index.html?pilot=a", "chat.html#dm/a", ""].forEach((l) => assert(re.test(l), l)); ["https://x.fr", "javascript:x", "//x.fr", "index.html.evil"].forEach((l) => assert(!re.test(l), l));
  });
  console.log(bad ? "ÉCHEC" : "fini"); process.exit(bad ? 1 : 0);
})();
