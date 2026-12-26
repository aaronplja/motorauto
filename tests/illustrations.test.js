"use strict";
const { assert, read, ok } = (() => { const h = require("./_helpers.js"), fs = require("fs"), path = require("path"); return { assert: require("assert"), ok: h.ok || ((n, f) => { f(); console.log("✓ " + n); }), read: (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8") }; })();
const w = {}; const doc = { body: null, addEventListener() {} };
new Function("window", "document", read("js/emoji-icons.js"))(w, doc);
new Function("window", "document", read("js/game/hub-art.js"))(w, doc);
const A = w.MAEmoji.hubArt, SKIP = ["globe", "lot", "wheel", "PIN", "roue"];
ok("illustrations : même cadre, même disque, aucune couleur en dur", () => {
  Object.keys(A).filter((k) => !SKIP.includes(k)).forEach((k) => { const s = A[k](); assert(/viewBox="0 0 160 120"/.test(s), k); assert(/class="a-disc"/.test(s), k); assert(!/#[0-9a-f]{3,6}\b|NaN|undefined/i.test(s), k); });
});
ok("illustrations : chaque clé demandée par les pages existe", () => {
  const src = ["js/game/play.js", "js/garage-home.js", "js/social/community-hub.js", "js/catalogue/cathub.js", "js/game/card-battle.js", "js/game/battle-live.js"].map(read).join("\n");
  [...src.matchAll(/(?:artTile|artOf|HA)\("(\w+)"/g)].map((m) => m[1]).concat([...read("js/social/community-hub.js").matchAll(/"", "(\w+)"\)/g)].map((m) => m[1]), ["packJour", "roue", "persos", "succes", "packBonus", "albums", "jeux"]).forEach((k) => assert(typeof A[k] === "function", k));
});
ok("icônes : un seul jeu, chaque nom utilisé existe", () => {
  w.MAEmoji.emojis.forEach((e) => assert(/<path/.test(w.MAEmoji.html(e)), e));
  ["js/game/exchange.js", "js/game/minigames.js", "js/social/profile-menu.js", "js/social/post-composer.js", "js/admin/bo-core.js", "js/social/profile-stats.js", "js/game/campaign.js", "js/social/community-hub.js", "js/game/play.js"].forEach((f) => [...read(f).matchAll(/\bIC\("(\w+)"\)/g)].forEach((m) => assert(w.MAEmoji.icon(m[1]), f + " : " + m[1])));
});
ok("profil : plus de duel, ni de pastilles titre / cadre, ni de bouton de bataille hors ligne", () => {
  assert(!/duel/i.test(read("js/game/pilot-challenge.js"))); assert(!/ph-chip/.test(read("js/social/pilot-honors.js"))); assert(/b\.hidden = !\(p && p\.online\)/.test(read("js/game/battle-live.js"))); assert(!/pub-profile-badges/.test(read("pages/pilot.html") + read("js/app.js")));
});
