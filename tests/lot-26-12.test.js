/* Carte en fenêtre, logos de marques, fil de la communauté retiré, bouton du profil, icônes des pages vides */
const assert = require("assert"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), rd = (f) => fs.readFileSync(path.join(root, f), "utf8");
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const css = fs.readdirSync(path.join(root, "css"), { recursive: true }).filter((f) => /\.css$/.test(f) && !/bundle/.test(f)).map((f) => rd("css/" + f)).join("\n");
ok(!/ st-\$\{cta/.test(rd("js/garage-home.js")) && ["pack", "wheel", "flag", "trophy", "bonus", "calm"].every((k) => !new RegExp("\\.dyn-" + k + "\\b").test(css)), "bouton du profil : ses noms d'état ne sont utilisés par aucun autre style (c'est ce qui l'écrasait en vertical)");
ok(/data-kind="detail"/.test(rd("css/components/card-pop.css")) && /class="dc-x" data-close/.test(rd("js/game/cards.js")), "carte : fenêtre au centre avec sa croix");
ok(!/communaute\/fil"/.test(rd("js/social/community-hub.js")) && !/data-tab="fil"/.test(rd("pages/community.html")) && /"\/communaute\/fil": "\/communaute"/.test(rd("js/router.js")), "fil de la communauté retiré, anciens liens redirigés");
ok(!/col\("feed"\)/.test(rd("functions/game.js")) && !fs.existsSync(path.join(root, "js/social/feed-social.js")), "plus rien n'est écrit dans l'ancien fil");
ok(/class="fv-brand"><a [^>]*data-brand=/.test(rd("js/app.js")), "logo de la marque sur la fiche");
const list = JSON.parse(rd("assets/brands/index.json")); ok(["peugeot", "mercedesbenz", "alfaromeo", "jaguar", "maserati", "rollsroyce"].every((b) => list.includes(b)), "logos des grandes marques dans la liste");
ok(!/viewBox='0 0 72 36'/.test(css) && /--ei-wrench/.test(css), "pages vides : icônes au trait, plus de voiture");
const p = rd("pages/cathub.html"); ok(p.indexOf("brand-marquee") > p.indexOf("cathub-root") && p.indexOf("brand-marquee") < p.lastIndexOf("</div>\n  </div>"), "bandeau des marques dans la largeur des tuiles");
console.log(`✓ lot-26-12.test.js : ${n} vérifications`);
