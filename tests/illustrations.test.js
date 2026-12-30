"use strict";
const { assert, read, ok } = (() => { const h = require("./_helpers.js"), fs = require("fs"), path = require("path"); return { assert: require("assert"), ok: h.ok || ((n, f) => { f(); console.log("✓ " + n); }), read: (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8") }; })();
const w = {}; const doc = { body: null, addEventListener() {} };
new Function("window", "document", read("js/emoji-icons.js"))(w, doc);
new Function("window", "document", read("js/game/hub-art.js"))(w, doc);
const A = w.MAEmoji.hubArt, SKIP = ["globe", "lot", "wheel", "PIN", "roue"];
ok("carte « Fiche » : la même courbe sur les cartes, les packs, les illustrations et l'image partagée", () => {
  const c = read("js/game/cards.js"), k = read("css/components/card-face.css"), q = "A244 277.500 0 0 0";
  assert(c.includes(q) && read("js/game/pack-art.js").includes(q) && /ellipse\(150, 0, 244, 277\.5/.test(read("js/catalogue/share.js"))); assert(/clip-path: ellipse\(78\.6% 100% at 50% 0\)/.test(k) && /ellipse\(78\.6% 100% at 50% 0\)/.test(read("css/components/pack-style.css")));
  assert(/class="cc-k"/.test(c) && /class="cc-bg"/.test(c) && /-19\.500, -5\.500, 8\.500/.test(read("js/game/hub-art.js"))); });
ok("illustrations : même cadre, même disque, aucune couleur en dur", () => {
  Object.keys(A).filter((k) => !SKIP.includes(k)).forEach((k) => { const s = A[k](); assert(/viewBox="0 0 160 120"/.test(s), k); assert(/class="a-disc"/.test(s), k); assert(!/#[0-9a-f]{3,6}\b|NaN|undefined/i.test(s), k); });
});
ok("illustrations : chaque clé demandée par les pages existe", () => {
  const src = ["js/game/play.js", "js/garage-home.js", "js/social/community-hub.js", "js/catalogue/cathub.js", "js/game/card-battle.js", "js/game/battle-live.js"].map(read).join("\n");
  [...src.matchAll(/(?:artTile|artOf|HA)\("(\w+)"/g)].map((m) => m[1]).concat([...read("js/social/community-hub.js").matchAll(/"", "(\w+)"\)/g)].map((m) => m[1]), ["packJour", "roue", "persos", "succes", "packBonus", "albums", "jeux"]).forEach((k) => assert(typeof A[k] === "function", k));
});
ok("icônes : un seul jeu, chaque nom utilisé existe", () => {
  w.MAEmoji.emojis.forEach((e) => assert(/<path/.test(w.MAEmoji.html(e)), e));
  ["js/game/exchange.js", "js/game/train.js", "js/game/quiz.js", "js/game/devine.js", "js/social/profile-menu.js", "js/social/post-composer.js", "js/admin/bo-core.js", "js/social/profile-stats.js", "js/game/campaign.js", "js/social/community-hub.js", "js/game/play.js"].forEach((f) => [...read(f).matchAll(/\bIC\("(\w+)"\)/g)].forEach((m) => assert(w.MAEmoji.icon(m[1]), f + " : " + m[1])));
});
ok("profil : plus de duel, ni de pastilles titre / cadre, ni de bouton de bataille hors ligne", () => {
  assert(!/duel/i.test(read("js/game/pilot-challenge.js"))); assert(!/ph-chip/.test(read("js/social/pilot-honors.js"))); assert(/b\.hidden = !\(p && p\.online\)/.test(read("js/game/battle-live.js"))); assert(!/pub-profile-badges/.test(read("pages/pilot.html") + read("js/app.js")));
});
ok("transitions : Cartes, Boutique, Plus… rejouent l'animation d'entrée à l'aller et au retour, pas un simple filtre", () => {
  const J = read("js/page-reveal.js"), on = {}; const mk = () => { const c = new Set(), n = { nodeType: 1, tagName: "DIV", className: "", children: [], plays: 0, style: { setProperty() {} }, classList: { add(x) { c.add(x); n.plays++; }, remove() { c.clear(); } } }; return n; };
  const wrap = mk(), pg = Object.assign(mk(), { id: "page-play", offsetWidth: 1, children: [wrap], querySelectorAll: () => [wrap] });
  new Function("document", "setTimeout", "clearTimeout", J)({ addEventListener: (t, f) => { on[t] = f; }, querySelector: () => pg }, () => 0, () => {});
  const go = (tab) => on["ma:route"]({ detail: { params: { tab } } });
  go("cartes"); go("boutique"); go("cartes"); go("plus"); go("cartes"); assert(wrap.plays === 5); go("cartes"); assert(wrap.plays === 5); assert(typeof on.click === "function");
});
ok("fenêtres du jeu : elles sortent en fondu (classe « off »)", () => {
  ["js/game/cards.js", "js/game/card-battle.js", "js/game/battle-live.js"].forEach((f) => assert(/classList\.add\("off"\)/.test(read(f)), f)); assert(/\.tcg-overlay\.off \{ animation: ovOut/.test(read("css/base/reveal.css")));
});
ok("packs : l'animation d'arrivée ne peut plus repartir de zéro, le halo n'est plus un filtre sur la carte", () => {
  const P = read("css/components/pack-style.css"), K = read("css/components/card-style.css"), J = read("js/game/cards.js");
  assert(/\.stack\.enter \.flip \{ animation: pkStackIn/.test(P)); assert(!/\.tcg-flips\.stack \.flip \{[^}]*pkStackIn/.test(P)); assert(/classList\.remove\("enter"\)/.test(J)); assert(/flip-halo/.test(J) && /\.flip-halo/.test(K)); assert(!/brightness/.test((read("css/themes/themefix.css").match(/@keyframes suspPulse[^\n]*/) || [""])[0]));
});
ok("notifications : elles se ferment quand on ouvre le menu ; fenêtres de confirmation au centre", () => {
  assert(/!panel\.contains\(e\.target\) && !anchor\.contains\(e\.target\)\) closePanel\(\); \}, true\)/.test(read("js/common.js"))); assert(!/place-items: end/.test(read("css/base/confirm.css")));
});
