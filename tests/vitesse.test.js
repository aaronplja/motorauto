"use strict";
/** Vitesse et coûts : listes lues une seule fois (js/col-cache.js), modules et fiches chargés à la demande */
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, ".."), read = (f) => fs.readFileSync(path.join(root, f), "utf8");
let bad = 0; const ok = async (n, f) => { try { await f(); console.log("  ok - " + n); } catch (e) { bad++; console.log("  ÉCHEC - " + n + " : " + e.message); } };
const ts = (ms) => ({ toMillis: () => ms, ms });
function world(cols) {
  const n = { reads: 0 }; let now = 1e12;
  const snap = (rows) => { n.reads += Math.max(1, rows.length); const docs = rows.map(([id, d]) => ({ id, exists: true, data: () => d })); return { docs, forEach: (f) => docs.forEach(f) }; };
  const q = (c, f) => ({ where: (k, _, v) => q(c, (d) => d[k] && d[k].ms > v.ms), limit: () => q(c, f), get: async () => snap(Object.entries(cols[c] || {}).filter(([, d]) => f(d))), doc: (id) => ({ get: async () => { n.reads++; const d = (cols[c] || {})[id]; return { id, exists: !!d, data: () => d }; } }) });
  class D extends Date { static now() { return now; } }
  const w = { console, setTimeout, clearTimeout, Promise, Map, Date: D, indexedDB: { open() { const r = {}; setTimeout(() => r.onerror && r.onerror(), 0); return r; } } };
  w.window = w; w.MA = {}; w.MAFB = { db: { collection: (c) => q(c, () => true) } }; w.firebase = { firestore: { Timestamp: { fromMillis: ts } } };
  vm.runInNewContext(read("js/col-cache.js"), w); return { C: w.MA.cols, n, later: (ms) => { now += ms; } };
}
(async () => {
  await ok("liste : relit seulement les documents plus récents", async () => {
    const cols = { likes: {} }; for (let i = 0; i < 500; i++) cols.likes["l" + i] = { uid: "u" + i, createdAt: ts(1000 + i) };
    const w = world(cols); assert.strictEqual((await w.C.list("likes", { field: "createdAt" })).length, 500); assert.strictEqual(w.n.reads, 500);
    await w.C.list("likes", { field: "createdAt" }); assert.strictEqual(w.n.reads, 500, "aucune lecture dans la minute");
    cols.likes.nouveau = { uid: "x", createdAt: ts(9999) }; w.later(60000); const l = await w.C.list("likes", { field: "createdAt" });
    assert.strictEqual(l.length, 501); assert.strictEqual(w.n.reads, 501); assert.strictEqual(l.find((d) => d.id === "nouveau").data().createdAt.toMillis(), 9999);
    await w.C.drop("likes", "l3"); assert.strictEqual((await w.C.list("likes", { field: "createdAt" })).length, 500); w.later(13 * 3600000); await w.C.list("likes", { field: "createdAt" }); assert(w.n.reads > 1000, "relecture entière après 12 h");
  });
  await ok("liste sans date : gardée le temps prévu", async () => {
    const w = world({ users: { a: { n: 1 }, b: { n: 2 } } }); await w.C.list("users", { ttl: 600000 }); await w.C.list("users", { ttl: 600000 }); assert.strictEqual(w.n.reads, 2);
    await w.C.expire("users"); await w.C.list("users", { ttl: 600000 }); assert.strictEqual(w.n.reads, 4); w.later(700000); await w.C.list("users", { ttl: 600000 }); assert.strictEqual(w.n.reads, 6);
  });
  await ok("catalogue : une seule lecture quand rien n'a changé, sinon les fiches changées", async () => {
    const cars = {}; for (let i = 0; i < 300; i++) cars["c" + i] = { model: "m" + i };
    const cols = { motorauto_catalog: cars, config: { catalogLog: { since: 1, v: 1, ch: {} } } }, w = world(cols);
    await w.C.catalogue(); const n0 = w.n.reads; assert.strictEqual((await w.C.catalogue()).length, 300); assert.strictEqual(w.n.reads - n0, 1);
    cars.c5 = { model: "neuf" }; delete cars.c6; cols.config.catalogLog = { since: 1, v: 2, ch: { c5: 2, c6: 2 } }; const l = await w.C.catalogue();
    assert.strictEqual(w.n.reads - n0, 4); assert.strictEqual(l.length, 299); assert.strictEqual(l.find((d) => d.id === "c5").data().model, "neuf");
    cars.c7 = { model: "admin" }; assert.strictEqual((await w.C.catalogue(["c7"])).find((d) => d.id === "c7").data().model, "admin"); assert.strictEqual(w.n.reads - n0, 5);
  });
  await ok("catalogue sans journal : lecture entière, comme avant", async () => { const w = world({ motorauto_catalog: { a: {}, b: {} } }); assert.strictEqual((await w.C.catalogue()).length, 2); assert.strictEqual((await w.C.catalogue()).length, 2); });
  await ok("premier chargement : le fichier principal reste léger, les fiches sont à part", () => {
    const kb = (f) => fs.statSync(path.join(root, f)).size / 1024; assert(kb("js/bundle.min.js") < 1000, "fichier principal trop lourd"); assert(!read("js/bundle.min.js").includes("peugeot-206-berline\",\"brand"));
    ["data", "detail", "later", "engine"].forEach((k) => assert(fs.existsSync(path.join(root, "js/lazy-" + k + ".min.js")), k));
  });
  console.log(bad ? "ÉCHEC" : "fini"); process.exit(bad ? 1 : 0);
})();
