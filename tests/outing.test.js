"use strict";
/** Hashtags, post « Sortie », photos dans les notifications */
const { assert, read, ok } = require("./_helpers");
const vm = require("vm");
const reg = {}, mods = [], ctxWin = { MA: { register: (n, a) => { reg[n] = a; } }, MAModules: mods, MAI18n: { t: (s) => s, lang: () => "fr" } };
const sb = vm.createContext({ window: ctxWin, document: { addEventListener() {}, documentElement: { dataset: {} }, getElementById: () => null, querySelectorAll: () => [] }, console, navigator: {}, matchMedia: () => ({ matches: false }), setTimeout, clearTimeout, location: { origin: "" }, localStorage: { getItem: () => null } });
vm.runInContext(read("js/social/outing.js"), sb); vm.runInContext(read("js/social/posts.js"), sb);
mods[0]({ esc: (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"), user: { uid: "u1" } });
const O = reg.Outing, P = reg.Posts;
ok("hashtags : accents repliés, doublons et numéros écartés, 10 au plus", () => {
  assert.deepStrictEqual(Array.from(P.tagsOf("Sortie #Été #ete #1 #Peugeot306, mail a#b https://x.fr/#ancre (#Rasso)").keys()), ["ete", "peugeot306", "rasso"]);
  assert.strictEqual(P.tagsOf(Array.from({ length: 15 }, (_, i) => "#mot" + "abcdefghijklmno"[i]).join(" ")).size, 10);
});
ok("sortie : ce qui manque, dates passées, fin d'affichage", () => {
  const o = O.blank(); assert(/point.*date/.test(O.missing(o))); Object.assign(o, { lat: 45.52, lng: 4.87, date: "2099-01-03", time: "14:30" }); assert.strictEqual(O.missing(o), "");
  assert.strictEqual(O.data(o).expiresAt.getTime(), new Date(2099, 0, 3, 15, 30).getTime()); o.time = ""; assert.strictEqual(O.data(o).expiresAt.getTime(), new Date(2099, 0, 3, 23, 59, 59).getTime());
  o.until = "date"; assert(/fin/.test(O.missing(o))); o.end = "2099-02-01"; assert.strictEqual(O.data(o).expiresAt.getTime(), new Date(2099, 1, 1, 23, 59, 59).getTime()); o.until = "none"; assert.strictEqual(O.data(o).expiresAt, null);
  o.date = "2020-01-01"; assert(/passée/.test(O.missing(o)));
});
ok("sortie : coordonnées et liens de carte reconnus", () => {
  [["45.5231, 4.8745", 45.5231], ["https://www.google.com/maps/@45.5231,4.8745,15z", 45.5231], ["https://waze.com/ul?ll=45.5231%2C4.8745&navigate=yes", 45.5231]].forEach(([s, x]) => assert.strictEqual(O.coords(s).lat, x)); assert.strictEqual(O.coords("Vienne 38200"), null); assert.strictEqual(O.coords("12 rue 45"), null);
});
ok("sortie : carte, trois applications, contenu échappé, données abîmées sans erreur", () => {
  const h = O.card({ uid: "u2", data: { date: "2099-01-03", time: "09:05", lat: 45.52, lng: 4.87, place: "<b>x" } });
  assert(/tile\.openstreetmap\.org\/14\/8413\//.test(h) && /google\.com\/maps/.test(h) && /waze\.com\/ul/.test(h) && /maps\.apple\.com/.test(h) && /© OpenStreetMap/.test(h) && h.includes("&lt;b>x")); assert(/introuvable/.test(O.card({ data: { lat: "a" } })));
});
ok("règles et ménage : type, échéance réservée aux sorties, # vérifiés", () => {
  const r = read("firestore.rules"), f = read("functions/index.js"); assert(/d\.type == 'outing'/.test(r) && /'expiresAt' in request\.resource\.data/.test(r) && /match \/post_tags\/\{tag\}/.test(r)); assert(/require\("\.\/posts"\)\.cleanPosts/.test(f));
});
ok("notifications : photo du pilote et vrais émojis", () => { const c = read("js/common.js"); assert(/pictures\(\)/.test(c) && /like: "❤️"/.test(c) && /panel\.dataset\.noIcons/.test(c)); });
(async () => {
  const { cleanPosts } = require("../functions/posts"), gone = [], mk = (id) => ({ id, ref: { id, delete: async () => gone.push(id) } });
  const db = { batch: () => { const l = []; return { delete: (x) => l.push(x.id), commit: async () => gone.push(...l) }; }, collection: (c) => ({ where: () => ({ limit: () => ({ get: async () => ({ docs: c === "posts" ? [mk("p1")] : c === "post_comments" ? [mk("c1")] : [] }) }) }) }) };
  const n = await cleanPosts({ db, now: 1 }); ok("ménage : post et commentaires effacés", () => { assert.strictEqual(n, 1); assert.deepStrictEqual(gone, ["c1", "p1"]); });
})();
