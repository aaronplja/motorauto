/* Sondages : pourcentages, réponses valables, règles et cohérence des fichiers ; fiche voiture ; retrait du calendrier de l'Avent */
const assert = require("assert"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), rd = (f) => fs.readFileSync(path.join(root, f), "utf8");
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const win = { MA: { register: (k, v) => { win["MA" + k] = v; } }, MAModules: [] }; new Function("window", "document", rd("js/social/polls.js"))(win, { addEventListener() {} }); const P = win.MAPolls;
ok(P.shares([1, 1, 1]).reduce((a, b) => a + b) === 100, "trois voix égales : le total fait 100");
ok(JSON.stringify(P.shares([0, 0])) === "[0,0]" && JSON.stringify(P.shares([5, 0])) === "[100,0]", "aucun vote, puis un seul choix");
for (let i = 0; i < 300; i++) { const v = Array.from({ length: 2 + (i % 3) }, () => Math.floor(Math.random() * 50)); if (v.some(Boolean)) ok(P.shares(v).reduce((a, b) => a + b) === 100, "total 100 : " + v); }
ok(P.valid("Q ?", ["a", "b"]) && !P.valid("", ["a", "b"]) && !P.valid("Q ?", ["a", " "]) && !P.valid("Q ?", ["Oui", "oui"]), "question et deux réponses différentes obligatoires");
const R = rd("firestore.rules");
ok(/match \/post_votes\/\{vid\}[\s\S]{0,1100}allow update, delete: if false;/.test(R), "un vote est définitif");
ok(/resource\.data\.type == 'poll' && notMuted\(\)[\s\S]{0,60}request\.time < resource\.data\.data\.end/.test(R), "plus de vote après la fin");
ok(!/'poll'[^\n]*resource\.data\.uid != request\.auth\.uid/.test(R) && !/if \(x\.own \|\|/.test(rd("js/social/polls.js")), "l'auteur peut répondre à son propre sondage");
ok(/resource\.data\.type != 'poll'\s+&& request\.resource\.data\.diff/.test(R), "question non modifiable après publication");
ok(/match \/votes\/\{uid\}/.test(R) && /pollStep\(storyVote\(sid\)/.test(R), "votes des stories");
ok(/"post_votes"/.test(rd("functions/delete-account.js")), "votes effacés avec le compte");
for (const f of ["functions/index.js", "functions/game.js", "functions/game-core.js", "js/game/cards.js", "js/admin/bo-game.js", "css/components/cards.css"]) ok(!/openAdvent|adventHtml|adventToday|gs-advent|cg-advent/.test(rd(f)), "Avent retiré : " + f);
const S = rd("js/game/shop-plus.js"); ok(/M\(\)\.unveil\(/.test(S) && /unveil\(o\)/.test(rd("js/game/cards.js")), "carte du jour : même mise en scène qu'un pack");
const cat = require("../functions/catalog-static.json"); ok(cat.some((c) => c.id === "peugeot-104" && c.power === 93), "Peugeot 104 au catalogue");
const F = rd("css/pages/fiche.css"); ok(!/repeat\(\d+, 1fr\)|minmax\(\d+px/.test(F), "fiche : aucune colonne ne peut dépasser l'écran");
console.log(`✓ polls.test.js : ${n} vérifications`);
