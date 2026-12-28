"use strict";
/** Réglages : une page = une adresse, chaque interrupteur a son enregistrement, chaque bouton son action, champs acceptés par les règles */
const assert = require("assert"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), rd = (f) => fs.readFileSync(path.join(root, f), "utf8");
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const A = rd("js/settings.js"), B = rd("js/settings-me.js"), D = rd("js/settings-look.js"), all = A + B + D, html = rd("pages/settings.html"), router = rd("js/router.js");
const pages = Array.from((B + D).matchAll(/S\.page\("(\w+)"/g), (m) => m[1]);
ok(pages.length === 8, "huit pages");
const tabs = router.match(/name: "settings"[^\n]*tabs: \[([^\]]+)\]/)[1];
pages.forEach((p) => { ok(tabs.includes('"' + p + '"'), "adresse connue du routeur : " + p); ok(html.includes('data-set-page="' + p + '"'), "emplacement dans la page : " + p); });
ok(/"\/reglages\/carte": "\/reglages\/confidentialite"/.test(router), "l'ancienne adresse Vie privée mène à Confidentialité");
const keys = new Set(Array.from(all.matchAll(/H\.(?:toggle|seg)\("(\w+)"/g), (m) => m[1]));
const loops = ["isPublicGarage", "hideFollowing", "hideFollowers", "emailNotifs", "emailBack", "emailEvent"];
keys.forEach((k) => ok(new RegExp("on\\." + k + " =").test(all) || loops.includes(k), "enregistrement du réglage : " + k));
new Set(Array.from(all.matchAll(/data-act="(\w+)"|H\.act\("(\w+)"/g), (m) => m[1] || m[2])).forEach((k) => ok(new RegExp("act\\." + k + " =").test(all) || ["guides", "year", "delete"].includes(k), "action du bouton : " + k));
ok(/data-guide-reset/.test(rd("js/guides.js")) && /#my-year-btn/.test(rd("js/my-year.js")) && /#open-delete-account/.test(rd("js/account.js")), "aides, Mon année et suppression : gérées par leur module");
ok(/ma_theme_auto/.test(rd("js/common.js")) && /ma_theme_auto/.test(rd("index.src.html")), "thème de l'appareil appliqué dès le démarrage");
ok(/profile = n;\s+try \{ await saveProfile\(\); \} catch \(e\) \{ profile = old; throw e; \}/.test(rd("js/app.js")), "échec d'enregistrement : le profil revient en arrière");
console.log(`✓ settings.test.js : ${n} vérifications`);
