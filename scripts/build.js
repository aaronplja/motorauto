#!/usr/bin/env node
/**
 * MOTORAUTO — construction du site pour la mise en ligne.
 *
 * Source de vérité : index.src.html (+ js/*.js et css/*.css, que l'on continue d'éditer comme avant).
 * Ce script produit :
 *   - css/bundle.min.css : toutes les feuilles de style de index.src.html, dans le même ordre, minifiées
 *   - js/bundle.min.js   : tous les scripts locaux (defer) de index.src.html, dans le même ordre, minifiés
 *   - index.html         : la page réellement servie (2 fichiers au lieu de ~180, chargés dès le <head>)
 * Les fichiers js/ et css/ d'origine restent en place (chat.html et l'éditeur visuel s'en servent encore).
 *
 * Usage : node scripts/build.js          (à lancer après toute modification de index.src.html, js/ ou css/)
 *         node scripts/build.js --check  (vérifie que index.html est à jour, sans rien écrire ; code 1 sinon)
 * Minification : utilise « esbuild » s'il est installé (npm i -D esbuild) ; sinon les fichiers sont seulement regroupés.
 */
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const root = path.join(__dirname, "..");
const rd = (f) => fs.readFileSync(path.join(root, f), "utf8");
let es = null;
for (const p of ["esbuild", path.join(root, "node_modules/esbuild"), "/opt/npm-tools/node_modules/esbuild"]) { try { es = require(p); break; } catch (_) { /* suivant */ } }
// version d'esbuild épinglée dans package.json : une autre version donne des fichiers minifiés différents (TECH-110)
const PIN = (require(path.join(root, "package.json")).devDependencies || {}).esbuild;
const ESV = es && es.version;
const SAME_ESBUILD = !!es && ESV === PIN;
if (es && !SAME_ESBUILD) console.warn("⚠ esbuild " + ESV + " installé, " + PIN + " attendu : lance « npm install » pour obtenir les mêmes fichiers que la CI.");
if (!es) console.warn("⚠ esbuild introuvable : regroupement sans minification (npm i -D esbuild pour minifier).");

// fragments de pages (ORG-101) : voir scripts/include.js
const { include } = require("./include.js");
// --- liste des images présentes dans img/ : les fiches générées (data-kit, data-split) n'écrivent « img/<id>.jpg » que si le fichier existe,
//     sinon le navigateur envoie une requête qui finit en 404 pour chaque voiture sans photo (la carte affiche alors l'image de repli)
(function () {
  const dir = path.join(root, "img"); if (!fs.existsSync(dir)) return;   // dossier absent (copie sans images) : on garde la liste déjà générée
  const names = fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f)).sort();
  const out = "/* MOTORAUTO — images présentes dans img/ (généré par scripts/build.js, ne pas éditer) */\nwindow.MA_IMG = new Set(" + JSON.stringify(names) + ");\n";
  const f = path.join(root, "js/data/img-index.js"); if (!fs.existsSync(f) || fs.readFileSync(f, "utf8") !== out) fs.writeFileSync(f, out);
})();
const src = include(rd("index.src.html"));
const CSS_RE = /^[ \t]*<link rel="stylesheet" href="(css\/[^"?]+\.css)">[ \t]*\r?\n/gm;
const JS_RE = /^[ \t]*<script defer src="(js\/[^"?]+\.js)"><\/script>[ \t]*\r?\n/gm;

const cssFiles = [...src.matchAll(CSS_RE)].map((m) => m[1]);
const jsFiles = [...src.matchAll(JS_RE)].map((m) => m[1]);
if (!cssFiles.length || !jsFiles.length) { console.error("Aucune feuille de style ou aucun script trouvé dans index.src.html."); process.exit(1); }

// --- modules « à la demande » : chargés après le premier affichage (administration pour les administrateurs, quiz+ sur la page quiz)
//     le fichier reste listé dans index.src.html (mode développement sans build) ; le build le sort des bundles principaux
const LAZY = {
  // toutes les fiches du site (2 Mo) : demandées juste après le premier affichage (js/app.js, loadPublicCatalog)
  // le build exécute les fichiers js/data une fois et écrit le résultat : le navigateur n'a plus qu'à le lire. Les longs textes (histoire, palmarès, anecdotes) partent dans « detail »
  data: jsFiles.filter((f) => (/^js\/data\/data/.test(f) && !/data-circuits\.js$/.test(f)) || /car-(index|variants)\.js$/.test(f)),
  detail: [],
  // moteur du jeu dans le navigateur : seulement en développement, sans les fonctions serveur (js/game/game-api.js)
  engine: ["js/game-engine.js"],
  // pages et fenêtres dont l'accueil, le catalogue et les fiches voiture n'ont pas besoin pour s'afficher : chargées juste après, ou tout de suite si l'adresse en a besoin (js/lazy.js, js/router.js)
  later: `js/game/collection-plus.js js/social/profile-garage.js js/social/profile-extra.js js/catalogue/wiki-import.js js/catalogue/import-any.js js/game/circuits.js
    js/admin/admin-tools.js js/garage-tools.js js/garage-extra.js js/game/train.js js/game/plusmoins.js js/game/quiz.js js/game/devine.js
    js/social/pilot-card.js js/game/shop-plus.js js/game/pack-tear.js js/game/freeze-shop.js js/game/season.js js/social/profile-banner.js js/social/profile-reveal.js
    js/social/post-composer.js js/game/club-clash.js js/game/pilot-challenge.js js/game/battle-ui.js js/game/card-battle.js js/game/battle-live.js js/game/play.js
    js/game/contest.js js/game/community-cards.js js/social/carac.js js/social/pilot-profile.js js/social/pilot-honors.js js/social/profile-edit.js
    js/social/profile-menu.js js/social/community-hub.js js/legal.js js/catalogue/engines.js js/catalogue/circuit-book.js js/catalogue/brand-page.js js/social/referral.js
    js/account.js js/about.js js/guides.js js/news-seed.js js/game/fusion.js js/game/exchange.js js/game/exchange-market.js
    js/game/exchange-wish.js js/game/achievements.js js/game/frise.js js/game/campaign-story.js js/game/campaign-data.js js/game/campaign.js js/pro-cats.js
    js/pro.js js/dons.js js/news.js js/catalogue/share.js js/my-year.js js/settings.js js/settings-me.js
    js/settings-look.js js/game/duel-engine.js js/game/duel.js js/social/clubs.js js/social/clubs-plus.js js/social/stats.js js/social/report.js
    js/game/market.js js/catalogue/compare-share.js js/catalogue/compare-page.js`.split(/\s+/),
  proed: ["js/pro-admin.js"],
  admin: ["js/admin/bo-core.js", "js/admin/bo-inbox.js", "js/admin/bo-pilots.js", "js/admin/bo-cars.js", "js/admin/bo-photos.js", "js/admin/bo-game.js", "js/admin/bo-site.js", "js/admin/bo-home.js", "js/admin/admin-steps.js"],
  quiz: ["js/game/quiz-plus.js"],
  quizbank: ["js/quiz-bank.js"],
  marques: ["js/marques/mag-1.js", "js/marques/mag-2.js"],
  circuits: ["js/circuits/circ-data.js"],
  story: ["js/social/story-maker.js"],
  map: ["js/vendor/leaflet.js", "js/social/outing-map.js"],
  chat: ["store", "view", "list", "room", "write", "bg", "main"].map((n) => "js/chat/tk-" + n + ".js")
};
const lazyOf = new Map(); Object.keys(LAZY).forEach((k) => LAZY[k].forEach((f) => lazyOf.set(f, k)));
const mainFiles = jsFiles.filter((f) => !lazyOf.has(f));

const hash = (s) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 10);
const minJs = (code, f) => { if (!es) return code; try { return es.transformSync(code, { minify: true, target: "es2019", charset: "utf8", legalComments: "none" }).code; } catch (e) { throw new Error(f + " : " + e.message); } };
const minCss = (code, f) => { if (!es) return code; try { return es.transformSync(code, { loader: "css", minify: true, charset: "utf8", legalComments: "none" }).code; } catch (e) { throw new Error(f + " : " + e.message); } };

// --- CSS : un seul fichier, ordre conservé
const cssOut = cssFiles.map((f) => minCss(rd(f), f)).join("\n");
const cssHash = hash(cssOut);

// --- JS : groupes consécutifs ; un fichier qui commence par "use strict" reste seul (sinon la directive serait perdue ou s'étendrait aux voisins)
const isStrict = (code) => /^\s*(\/\*[\s\S]*?\*\/\s*|\/\/[^\n]*\n\s*)*["']use strict["']/.test(code);
const groups = []; let curG = null;
mainFiles.forEach((f) => {
  const code = rd(f);
  if (isStrict(code)) { groups.push({ strict: true, files: [f], parts: [minJs(code, f)] }); curG = null; return; }
  if (!curG) { curG = { strict: false, files: [], parts: [] }; groups.push(curG); }
  curG.files.push(f); curG.parts.push(minJs(code, f));
});
const outputs = groups.map((g, i) => { const name = groups.length === 1 ? "bundle.min.js" : `bundle${i + 1}.min.js`; const body = g.parts.join("\n;\n") + "\n"; return { name, body, h: hash(body), files: g.files }; });

// --- fiches du site : { lite, detail } prêtes à lire, calculées avec les mêmes fichiers que le site
const CAR_CODE = /data-(extra|track)\.js$/, CAR_LATE = /data-circuit-traces\.js$|car-(index|variants)\.js$/, LONG = ["history", "records", "anecdotes"];
const carData = (() => {
  const vm = require("vm"), w = { console, document: { addEventListener() {}, dispatchEvent() {} } }; w.window = w; const c = vm.createContext(w);
  ["js/utils.js", "js/data/img-index.js"].concat(LAZY.data.filter((f) => !/circuit-traces|car-/.test(f))).forEach((f) => vm.runInContext(rd(f), c, { filename: f }));
  const db = JSON.parse(vm.runInContext("JSON.stringify(MOTORAUTO_DATABASE)", c)), det = {};
  db.forEach((x) => { const d = {}; LONG.forEach((k) => { if (x[k] !== undefined) { d[k] = x[k]; delete x[k]; } }); if (Object.keys(d).length) det[x.id] = d; });
  // fiches en préparation sans photo : invisibles pour les visiteurs, elles attendent aussi « detail »
  const wait = (x) => x.draft && !x.image && !(x.images && x.images.length), late = db.filter(wait), now = db.filter((x) => !wait(x));
  const js = (o) => "'" + JSON.stringify(o).replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029") + "'";
  return { data: "var MOTORAUTO_DATABASE=JSON.parse(" + js(now) + ");\n", detail: "(function(){Array.prototype.push.apply(MOTORAUTO_DATABASE,JSON.parse(" + js(late) + "));var d=JSON.parse(" + js(det) + ");MOTORAUTO_DATABASE.forEach(function(c){var x=d[c.id];if(x)Object.assign(c,x)});window.MA_DETAIL=1})();\n" + LAZY.data.filter((f) => CAR_LATE.test(f)).map((f) => ";" + minJs(rd(f), f)).join("\n") + "\n" };
})();
const lazyOut = Object.keys(LAZY).map((k) => { if (k === "detail") return { key: k, name: `lazy-${k}.min.js`, body: carData.detail, h: hash(carData.detail) }; if (k === "data") LAZY.data = LAZY.data.filter((f) => CAR_CODE.test(f)); const body = (k === "data" ? carData.data : k === "later" ? "window.MALazy.rec(1);\n" : ";") + LAZY[k].filter((f) => jsFiles.includes(f)).map((f) => minJs(rd(f), f)).join("\n;\n") + "\n" + (k === "later" ? "window.MALazy.rec(0);\n" : ""); return { key: k, name: `lazy-${k}.min.js`, body, h: hash(body) }; });

// --- icônes à la source (TECH-107) : les emojis du HTML statique deviennent des SVG dès le build, sans clignotement au chargement
function iconifyStatic(h) {
  const w = {}; new Function("window", "document", rd("js/emoji-icons.js"))(w, { body: null, addEventListener() {} });   // le vrai fichier du site : un seul dessin, une seule règle
  const E = w.MAEmoji, keys = E.emojis.slice().sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const RE = new RegExp("(" + keys.join("|") + ")[\\uFE0F\\uFE0E]?", "g");
  const icon = (e) => (E.has(e) ? E.html(e) : null);
  let n = 0;
  const out = h.replace(/(<(script|style|textarea|option|title|noscript|pre|code|svg)\b[\s\S]*?<\/\2>)|>([^<]+)</g, (m, blk, tag, txt) => {
    if (blk || !txt) return m;
    RE.lastIndex = 0; if (!RE.test(txt)) return m;
    let res = "", last = 0, x; RE.lastIndex = 0;
    while ((x = RE.exec(txt))) { const i = icon(x[1]); if (!i) return m; res += txt.slice(last, x.index) + i; last = x.index + x[0].length; n++; }
    res += txt.slice(last);
    return '><span class="mi-w">' + res + "</span><";
  });
  console.log("Icônes : " + n + " emojis du HTML remplacés par des SVG au build.");
  return out;
}

// --- index.html
let html = src, firstCss = true, jsIdx = new Map();
// regroupe : on remplace le 1er fichier de chaque groupe par la balise du bundle, on supprime les autres
const firstOf = new Map(outputs.map((o) => [o.files[0], o]));
const skip = new Set(outputs.flatMap((o) => o.files.slice(1)));
html = html.replace(CSS_RE, (m, f) => { if (!firstCss) return ""; firstCss = false; return `  <link rel="stylesheet" href="css/bundle.min.css?v=${cssHash}">\n`; });
let headTags = "";
html = html.replace(JS_RE, (m, f) => { if (lazyOf.has(f)) return ""; if (firstOf.has(f)) { const o = firstOf.get(f); headTags += `  <script defer fetchpriority="low" src="js/${o.name}?v=${o.h}"></script>\n`; } return ""; });
// les scripts regroupés partent dans le <head> (téléchargement dès le début), juste après les scripts Firebase déjà présents
headTags = `  <script>window.MA_LAZY=${JSON.stringify(Object.fromEntries(lazyOut.map((o) => [o.key, "js/" + o.name + "?v=" + o.h])))};/* adresse d'une page « later » : son code est demandé tout de suite */(function(h){if(!h||/^#\\/?($|bienvenue)/.test(h))return;(/^#\\/(voiture\\/|catalogue(\\/vehicules)?$)/.test(h)?["data"]:["later","data"]).forEach(function(k){var l=document.createElement("link");l.rel="preload";l.as="script";l.href=MA_LAZY[k];document.head.appendChild(l)})})(location.hash);</script>\n` + headTags;
const lastFb = [...html.matchAll(/<script defer src="https:\/\/www\.gstatic\.com\/firebasejs\/[^"]+"><\/script>\r?\n/g)].pop();
if (!lastFb) { console.error("Scripts Firebase introuvables dans <head>."); process.exit(1); }
const at = lastFb.index + lastFb[0].length;
html = html.slice(0, at) + headTags + html.slice(at);
html = html.replace(/<head>/, "<head>\n<!-- FICHIER GÉNÉRÉ par scripts/build.js — ne pas modifier : éditer index.src.html puis relancer « node scripts/build.js » -->");

html = iconifyStatic(html);
const files = { "index.html": html, "css/bundle.min.css": cssOut };

// CSP sans « unsafe-inline » pour les scripts : chaque script en ligne des pages est autorisé par son empreinte SHA-256 (vercel.json est réécrit ici)
{
  const inline = (s) => { const out = []; const re = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi; let m; while ((m = re.exec(s))) { if (/type\s*=\s*["']?application\/(ld\+)?json/i.test(m[1])) continue; if (m[2].trim()) out.push(m[2]); } return out; };
  const pages = [html, fs.readFileSync(path.join(root, "chat.html"), "utf8")];
  const hs = Array.from(new Set([].concat(...pages.map(inline)).map((b) => "'sha256-" + crypto.createHash("sha256").update(b, "utf8").digest("base64") + "'"))).sort();
  const vj = fs.readFileSync(path.join(root, "vercel.json"), "utf8");
  const vjNew = vj.replace(/script-src 'self'(?: 'sha256-[^']+'| 'unsafe-inline')*/, "script-src 'self' " + hs.join(" "));
  // photos du site : gardées un jour par le téléphone, puis revérifiées en arrière-plan ; fichiers à la demande (?v=…) : gardés un an
  const vo = JSON.parse(vjNew), put = (source, value) => { if (!vo.headers.some((h) => h.source === source)) vo.headers.splice(2, 0, { source, headers: [{ key: "Cache-Control", value }] }); };
  put("/img/(.*)", "public, max-age=86400, stale-while-revalidate=2592000"); put("/js/lazy-(.*)\\.min\\.js", "public, max-age=31536000, immutable");
  const own = html.match(/\/\^\\\/\(([a-z|-]+)\)/); if (own && vo.rewrites && vo.rewrites[0]) vo.rewrites[0].source = `/(${own[1]})(/.*)?`;   // mêmes adresses propres que le script en tête de index.src.html
  const vjOut = JSON.stringify(vo, null, 2) + (/\n$/.test(vj) ? "\n" : ""); if (vjOut !== vj) files["vercel.json"] = vjOut;
}
// ADD-208 : flux RSS des Nouveautés, généré depuis js/news-seed.js (20 dernières entrées, en français)
{
  const vm = require("vm"), sb = { window: {} };
  vm.createContext(sb); vm.runInContext(fs.readFileSync(path.join(root, "js/news-seed.js"), "utf8"), sb);
  const list = (sb.window.MA_NEWS_SEED || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 20);
  const x = (v) => String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const items = list.map((n) => `  <item>\n    <title>${x(n.fr.title)}</title>\n    <link>https://motorauto.fr/#/nouveautes</link>\n    <guid isPermaLink="false">${x(n.id)}</guid>\n    <pubDate>${new Date(n.date + "T09:00:00Z").toUTCString()}</pubDate>\n    <description>${x(n.fr.body)}</description>\n  </item>`).join("\n");
  const last = list.length ? new Date(list[0].date + "T09:00:00Z").toUTCString() : new Date(0).toUTCString();
  // ORG-206 : CHANGELOG.md généré depuis la même source (js/news-seed.js) : une seule liste de nouveautés à tenir à jour
  const all = (sb.window.MA_NEWS_SEED || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  files["docs/CHANGELOG.md"] = "# Historique des nouveautés\n\n> Fichier généré par `node scripts/build.js` depuis `js/news-seed.js` : ne pas le modifier à la main.\n\n" + all.map((n) => `## ${n.date} — ${n.fr.title}\n\n${n.fr.body}\n`).join("\n");
  files["feed.xml"] = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n<channel>\n  <title>Nouveautés MOTORAUTO</title>\n  <link>https://motorauto.fr/#/nouveautes</link>\n  <description>Les nouveautés du site MOTORAUTO : voitures, cartes, jeux, communauté.</description>\n  <language>fr</language>\n  <lastBuildDate>${last}</lastBuildDate>\n${items}\n</channel>\n</rss>\n`;
}
// TECH-207 : le cache hors-ligne du service worker porte l'empreinte du build ; à chaque déploiement, l'ancien cache est supprimé à l'activation
{
  const swPath = path.join(root, "firebase-messaging-sw.js");
  const buildId = hash([hash(html), cssHash, ...outputs.map((o) => o.h), ...lazyOut.map((o) => o.h)].join("|"));
  const sw = fs.readFileSync(swPath, "utf8"), swNew = sw.replace(/const CACHE = "ma-offline-[a-z0-9]+";/, `const CACHE = "ma-offline-${buildId}";`);
  if (swNew !== sw) files["firebase-messaging-sw.js"] = swNew;
}
fs.readdirSync(path.join(root, "js")).filter((n) => /^(bundle\d*|lazy-[a-z]+)\.min\.js$/.test(n)).forEach((n) => { if (!outputs.find((o) => o.name === n) && !lazyOut.find((o) => o.name === n)) files["js/" + n] = null; });
outputs.forEach((o) => { files["js/" + o.name] = o.body; });
lazyOut.forEach((o) => { files["js/" + o.name] = o.body; });

if (process.argv.includes("--check")) {
  if (!SAME_ESBUILD) { console.warn("Vérification ignorée : version d'esbuild différente de celle épinglée (la CI, elle, vérifie)."); process.exit(0); }
  const bad = Object.keys(files).filter((f) => { const p = path.join(root, f); return files[f] === null ? fs.existsSync(p) : !fs.existsSync(p) || fs.readFileSync(p, "utf8") !== files[f]; });
  if (bad.length) { console.error("Pas à jour : " + bad.join(", ") + "\n→ lance : node scripts/build.js"); process.exit(1); }
  console.log("OK : index.html et les bundles sont à jour."); process.exit(0);
}
// un manifeste par thème : sur Android, la bande sous le site installé et l'écran de lancement prennent sa couleur (js/common.js choisit le bon)
{
  const base = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8")), tk = ["themes-studio", "neon"].map((n) => fs.readFileSync(path.join(root, "css/themes/" + n + ".css"), "utf8")).join("\n");
  ["studio-nuit", "neutre-clair", "neutre-sombre", "neon-noir", "neon-blanc"].forEach((t) => { const c = (tk.slice(tk.indexOf('[data-theme="' + t + '"]')).match(/--bg-core:\s*(#[0-9a-f]{6})/i) || [])[1]; if (!c) throw new Error("couleur de fond introuvable : " + t); files["manifest-" + t + ".webmanifest"] = JSON.stringify(Object.assign({}, base, { background_color: c, theme_color: c }), null, 2) + "\n"; });
}
Object.keys(files).forEach((f) => { const p = path.join(root, f); if (files[f] === null) { fs.rmSync(p, { force: true }); return; } fs.writeFileSync(p, files[f]); });
const kb = (n) => Math.round(n / 1024) + " Ko";
console.log(`CSS : ${cssFiles.length} fichiers → 1 (${kb(cssOut.length)})`);
console.log(`JS  : ${jsFiles.length} fichiers → ${outputs.length} (${outputs.map((o) => o.name + " " + kb(o.body.length)).join(", ")}) + à la demande : ${lazyOut.map((o) => o.name + " " + kb(o.body.length)).join(", ")}`);
console.log("index.html régénéré.");
