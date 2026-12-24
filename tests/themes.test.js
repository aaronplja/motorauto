/** Thème (clair / sombre) et ambiances saisonnières : node tests/themes.test.js */
"use strict";
const T = require("../js/themes.js");
let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log("FAIL:", m); } };
// un seul thème, en clair et en sombre : couleurs lisibles dans les deux
const css = require("fs").readFileSync(require("path").join(__dirname, "../css/themes/themes-studio.css"), "utf8");
const names = Array.from(css.matchAll(/data-theme="([a-z-]+)"/g)).map((m) => m[1]);
ok(JSON.stringify(names) === JSON.stringify(["studio-creme", "studio-nuit", "neutre-clair", "neutre-sombre"]), "quatre apparences (" + names.join(", ") + ")");
names.forEach((n) => {
  const b = css.slice(css.indexOf('data-theme="' + n + '"')), v = (k) => T.hex2rgb(new RegExp("--" + k + ": (#[0-9a-f]{6})").exec(b)[1]);
  ["bg-core", "bg-surface", "bg-elevated"].forEach((g) => { [["color-ink", 7], ["color-secondary", 7], ["color-muted", 4.5], ["accent", 4.5], ["ok", 4.5], ["err", 4.5]].forEach(([k, min]) => { const r = T.contrast(v(k), v(g)); ok(r >= min, n + " : " + k + " sur " + g + " = " + r.toFixed(2)); }); });
  ok(T.contrast(v("on-accent"), v("accent")) >= 4.5, n + " : texte sur bouton");
});
// saisons
const s = (m, d) => T.seasonNow({ m, d });
ok(s(10, 26) === null && s(10, 27) === "halloween" && s(11, 2) === "halloween" && s(11, 3) === null, "Halloween 27/10 → 2/11");
ok(s(12, 1) === null && s(12, 2) === "noel" && s(12, 28) === "noel", "Noël 2/12 → 28/12");
ok(s(12, 29) === "nouvelan" && s(12, 31) === "nouvelan" && s(1, 1) === "nouvelan" && s(1, 3) === "nouvelan" && s(1, 4) === "hiver", "Nouvel an 29/12 → 3/1");
ok(s(1, 4) === "hiver" && s(3, 19) === "hiver" && s(3, 20) === null && s(4, 10) === null, "Hiver 4/1 → 19/3");
ok(s(6, 20) === null && s(6, 21) === "ete" && s(7, 14) === "ete" && s(9, 22) === "ete" && s(9, 23) === null, "Été 21/6 → 22/9");
// thèmes néon : quatre couleurs, sur noir pur et sur blanc
const neon = require("fs").readFileSync(require("path").join(__dirname, "../css/themes/neon.css"), "utf8");
["neon-noir", "neon-blanc"].forEach((t) => ["violet", "bleu", "vert", "rouge"].forEach((c) => {
  const b = neon.slice(neon.indexOf('data-theme="' + t + '"][data-neon="' + c + '"')), v = (k) => T.hex2rgb(new RegExp("--" + k + ": (#[0-9a-f]{6})").exec(b)[1]);
  ["bg-core", "bg-surface", "bg-elevated"].forEach((g) => [["color-ink", 7], ["color-secondary", 7], ["color-muted", 4.5], ["accent", 4.5], ["ok", 4.5], ["err", 4.5]].forEach(([k, min]) => { const r = T.contrast(v(k), v(g)); ok(r >= min, t + " " + c + " : " + k + " sur " + g + " = " + r.toFixed(2)); }));
  ["accent", "neon-b1", "neon-b2"].forEach((k) => { const r = T.contrast(v("on-accent"), v(k)); ok(r >= 4.5, t + " " + c + " : bouton " + k + " = " + r.toFixed(2)); });
  ok(T.rgb2hex(v("bg-core")) === (t === "neon-noir" ? "#000000" : "#ffffff"), t + " : fond pur");
}));
console.log(fails ? "\n" + fails + " ÉCHEC(S) sur " + n : "themes.test : " + n + " vérifications OK");
process.exit(fails ? 1 : 0);
