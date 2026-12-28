"use strict";
const { assert, read, ok } = (() => { const fs = require("fs"), path = require("path"); return { assert: require("assert"), ok: (n, f) => { f(); console.log("  ok - " + n); }, read: (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8") }; })();
const L = read("css/components/legible.css"), H = read("index.src.html");
ok("squelettes : une seule règle, en transparence du texte, chargée en dernier", () => {
  assert(/\.skel, \.tcg-skeleton > i, \.tk-skel i/.test(L) && /--sk: color-mix\(in srgb, var\(--sk-c\)/.test(L));
  const css = [...H.matchAll(/href="(css\/[^"]+\.css)"/g)].map((m) => m[1]); assert(css[css.length - 1] === "css/components/legible.css");
});
ok("couleurs de sens : définies en clair et en sombre", () => { ["bad", "ok", "warn", "silver", "bronze", "dia", "like"].forEach((k) => assert((L.match(new RegExp("--t-" + k + ":", "g")) || []).length === 2, k)); });
ok("téléphone : les fenêtres et l'ouverture d'un pack ne défilent pas de côté", () => { assert(/\.tcg-overlay, \.modal-layer[^{]*\{ overflow-x: hidden/.test(L) && /data-kind="pack"\] \{ touch-action: pan-y/.test(L)); });
ok("histoire : Entraînement à côté de Commencer", () => { assert(/data-cp-go>[^\n]*<\/button><a href="#\/jouer\/minijeux">/.test(read("js/game/campaign.js"))); });
