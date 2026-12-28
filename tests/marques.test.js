// Magazine des marques : une entrée par marque du catalogue, format respecté ; classements, membres et garages au même dessin.
const fs = require("fs"), path = require("path"), assert = require("assert");
const root = path.join(__dirname, ".."), rd = (f) => fs.readFileSync(path.join(root, f), "utf8");
let n = 0; const ok = (c, m) => { assert(c, m); n++; };
const w = global.window = { MA: {} };
require("../js/marques/mag-1.js"); require("../js/marques/mag-2.js");
const B = w.MA.brandMag, MA = require("../js/utils.js");
const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const cars = JSON.parse(rd("functions/catalog-static.json")).filter((c) => !c.draft);
const groups = new Set(cars.map((c) => norm(MA.brandGroup ? MA.brandGroup(c.brand) : c.brand)));
const miss = Array.from(groups).filter((k) => !B[k]);
ok(Object.keys(B).length >= 87, "87 marques racontées");
ok(!miss.length, "marque visible du catalogue sans texte : " + miss.join(", "));
Object.keys(B).forEach((k) => {
  const m = B[k]; ok(m.t && m.h && m.h.length, k + " : accroche et histoire");
  ["p", "r", "d", "k"].forEach((s) => { if (m[s]) ok(m[s].length && m[s].every((x) => x.length === 2 && x[0] && x[1]), k + "." + s + " : paires complètes"); });
  ok(!/[<>]/.test(JSON.stringify(m)), k + " : texte sans balise");
});
ok(/marques: \["js\/marques\/mag-1\.js", "js\/marques\/mag-2\.js"\]/.test(rd("scripts/build.js")), "textes chargés à la demande");
ok(/catalogue\\\/marques/.test(rd("js/router.js")) && /#\/catalogue\/marques/.test(rd("js/catalogue/cathub.js")), "page et tuile du magazine");
["js/app.js", "js/game/gamify.js", "js/game/circuits.js", "js/social/social.js", "js/social/pilot-profile.js"].forEach((f) => ok(/MA\.rank\(/.test(rd(f)), f + " : podium commun"));
["pilots-fx", "community-fx", "lb-fx"].forEach((id) => ok(rd("js/app.js").includes('MAFilters.mount($("' + id + '")'), id + " : filtres du site"));
console.log("marques.test OK : " + n + " contrôles, " + Object.keys(B).length + " marques");
