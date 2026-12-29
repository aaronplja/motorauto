/** Administration : un écran par adresse, chaque ancienne fonction toujours là, rien d'autre que le groupe chargé à la demande. */
const fs = require("fs"), path = require("path"), assert = require("assert");
const rd = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"); let n = 0; const ok = (t, fn) => { fn(); n++; console.log("  ✓ " + t); };
const FILES = ["core", "inbox", "pilots", "cars", "photos", "game", "site", "home"].map((x) => "js/admin/bo-" + x + ".js"), all = FILES.map(rd).join("\n"), css = rd("css/pages/admin.css");
ok("chaque adresse du routeur a son écran, et l'inverse", () => {
  const tabs = JSON.parse(rd("js/router.js").match(/name: "admin"[^}]*tabs: (\[[^\]]+\])/)[1]).sort(), views = Array.from(all.matchAll(/B\.view\("([a-z]+)"/g)).map((m) => m[1]).sort();
  assert.deepStrictEqual(tabs, views); tabs.forEach((t) => assert(new RegExp("[ {]" + t + ": back\\(").test(rd("js/router.js").match(/ {4}admin: \{ tableau[^\n]+/)[0]), "titre " + t));
});
ok("les liens internes mènent à un écran qui existe", () => {
  const tabs = JSON.parse(rd("js/router.js").match(/name: "admin"[^}]*tabs: (\[[^\]]+\])/)[1]);
  FILES.concat("js/maintenance.js", "js/guides.js").forEach((f) => Array.from(rd(f).matchAll(/#\/admin\/([a-z]+)/g)).forEach((m) => assert(tabs.includes(m[1]), f + " : " + m[1])));
});
ok("toutes les fonctions de l'ancienne administration sont là", () => {
  ["bonus", "dust", "resetDaily", "unlockAll", "resetCollection", "revokeLegend", "purgeSpecial", "gameSettings", "gameStats", "cardStats", "circuitPhoto"].forEach((a) => assert(all.includes('"' + a + '"') || all.includes(a + ":"), "outil " + a));
  ["adminBroadcast", "adminContest", "adminGrantCard", "openPack"].forEach((a) => assert(all.includes('"' + a + '"'), a));
  ["reports", "suggestions", "listing_reports", "contest_reports", "car_reports", "quiz_proposals", "pro_proposals", "contact_messages", "mutes", "canned_replies", "client_errors", "admin_log", "search_misses", "special_cards", "contests", "contest_entries", "site_stats", "car_views"].forEach((c) => assert(all.includes('"' + c + '"'), c));
  ["brand_logos", "rarities", "circuitPhotos", "carOfDay", "featured", "seasons"].forEach((c) => assert(all.includes('"' + c + '"'), c));
});
ok("chargée à la demande, sans reste de l'ancienne interface", () => {
  const b = rd("scripts/build.js"), h = rd("index.src.html"); FILES.forEach((f) => assert(b.includes('"' + f + '"') && h.includes('src="' + f + '"'), f));
  ["admin-dot", "admin-extra", "admin-game", "admin-logos", "admin-noimg", "admin-rarity"].forEach((f) => assert(!fs.existsSync(path.join(__dirname, "../js/admin/" + f + ".js")) && !h.includes(f), f));
});
ok("aucun attribut data-* confondu avec ceux de la page (data-season et data-theme sont posés sur <html>)", () => assert(!/closest\("\[data-(season|theme|anim|page|tab)[\]=]/.test(all)));
ok("textes échappés : rien de saisi par un pilote n'est inséré tel quel", () => ["x.msgText", "u.username", "r.title", "e.msg", "m.q"].forEach((v) => assert(!all.includes("${" + v + "}"), v)));
ok("fenêtres au centre, préfixe à l'abri des bloqueurs de publicité", () => assert(/\.bo-win \{[^}]*width: min\(100%, 460px\)/.test(css) && !/[.#]ads?-/.test(css)));
console.log(`Administration : ${n} vérifications OK`);
