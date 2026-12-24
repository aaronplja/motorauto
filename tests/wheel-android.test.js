"use strict";
/** Roue du jour aux couleurs du thème ; bande du bas d'Android assortie au thème */
const { assert, read, ok } = require("./_helpers");
ok("roue : aucune couleur hors thème, sauf la part « carte » et la pointe", () => { const c = read("css/components/jeu-polish.css"), w = c.slice(c.indexOf("/* ---------- roue du jour"), c.indexOf("/* le bloc de la roue")); assert.deepStrictEqual((w.match(/#[0-9a-f]{6}/gi) || []).sort(), ["#c8412f", "#d94a3d"]); assert(!/conic-gradient/.test(w)); });
ok("roue : une seule illustration, dans la boutique et dans la fenêtre", () => { assert(/art\.wheel = /.test(read("js/game/hub-art.js"))); assert(/A\.wheel\(WHEEL_SEG/.test(read("js/game/cards.js"))); });
ok("Android : un manifeste par thème, à la couleur du fond", () => { const css = read("css/themes/themes-studio.css"); ["studio-nuit", "neutre-clair", "neutre-sombre"].forEach((t) => { const m = JSON.parse(read("manifest-" + t + ".webmanifest")); assert(css.includes("--bg-core: " + m.theme_color) && m.theme_color === m.background_color, t); assert.strictEqual(m.start_url, JSON.parse(read("manifest.webmanifest")).start_url); }); });
ok("Android : les manifestes passent toujours par le réseau", () => assert(/manifest\[\\w-\]\*/.test(read("firebase-messaging-sw.js"))));
