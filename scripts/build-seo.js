/**
 * Génère les pages statiques de partage / référencement :
 *   voiture/<id>.html, marque/<marque>.html, moteur/<cle>.html   (aperçus Discord, WhatsApp, Facebook… + contenu lisible par Google)
 *   sitemap.xml, robots.txt
 *
 * Usage :
 *   node scripts/build-seo.js                                   # URL par défaut : https://motorauto.fr
 *   node scripts/build-seo.js --url https://www.mon-domaine.fr
 *   node scripts/build-seo.js --csv motorauto-catalogue.csv     # ajoute aussi les véhicules créés dans l'administration
 *                                                               # (Administration > Importer > « Exporter le catalogue actuel »)
 * À relancer avant chaque déploiement si le catalogue a changé.
 */
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const MA = require(path.join(root, "js/utils.js"));

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf("--" + name); return i >= 0 && args[i + 1] ? args[i + 1] : def; };
const SITE = opt("url", "https://motorauto.fr").replace(/\/+$/, "");
const csvFile = opt("csv", "");

const src = fs.readFileSync(path.join(root, "js/data/data.js"), "utf8").replace(/^const MOTORAUTO_DATABASE/m, "var MOTORAUTO_DATABASE")
  + "\n" + fs.readFileSync(path.join(root, "js/data/data2.js"), "utf8")
  + "\n" + fs.readdirSync(path.join(root, "js/data")).filter((f) => /^data-(alfa|audi|lemans|bmw.*|mercedes.*|renault.*|alpine.*|rally.*|split|enrich.*)\.js$/.test(f)).map((f) => f.replace(/\.js$/, "")).sort((a, b) => (/enrich/.test(a) - /enrich/.test(b)) || (a < b ? -1 : 1)).concat([]).reduce((a, f) => a.concat(f), ["data-kit"]).map((f) => fs.readFileSync(path.join(root, "js/data/" + f + ".js"), "utf8")).join("\n");
const byId = new Map();
new Function(src + ";return MOTORAUTO_DATABASE;")().forEach((c) => byId.set(c.id, c));
if (csvFile) {
  const r = MA.csvToCars(fs.readFileSync(csvFile, "utf8"));
  r.errors.forEach((e) => console.warn("CSV :", e));
  r.cars.forEach((c) => byId.set(c.id, c));
}
const DUPES = require(path.join(root, "js/game-core.js")).DUPES;   // fiches en double réunies
const cars = Array.from(byId.values()).map(MA.normalizeCar).filter((c) => !(c.draft && !fs.existsSync(path.join(root, "img", c.id + ".jpg"))) && !DUPES[c.id]);   // fiche en préparation sans photo : pas de page publique

const esc = MA.esc;
const outDir = path.join(root, "voiture");
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

// poids / transmission / budget indicatifs (js/data/data-extra.js, chargé hors navigateur)
const EX = (() => { try { const w = {}; new Function("window", fs.readFileSync(path.join(root, "js/data/data-extra.js"), "utf8"))(w); return w.MAExtra; } catch (_) { return null; } })();
const slug = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const nfr = (n, d) => Number(n).toLocaleString("fr-FR", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
const imgOf = (car) => (/^https?:\/\//.test(car.image) ? car.image : (car.image ? `${SITE}/${car.image}` : `${SITE}/assets/icon-512.png`));
const shareOf = (car) => `${SITE}/share/${car.id}.jpg`;
const CSS = `@font-face{font-family:U;src:url(../fonts/unbounded-latin-400-normal.woff2) format("woff2");font-display:swap}@font-face{font-family:U;font-weight:700;src:url(../fonts/unbounded-latin-700-normal.woff2) format("woff2");font-display:swap}:root{color-scheme:light dark;--bg:#f6f3ec;--card:#fffdf8;--ink:#1d1b18;--mut:#625c53;--line:#ddd6c8;--ac:#0b6477;--on:#fff}@media(prefers-color-scheme:dark){:root{--bg:#0c1316;--card:#141d21;--ink:#eef2f3;--mut:#a3b0b5;--line:#2a373d;--ac:#3fa9bd;--on:#04222a}}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 Inter,system-ui,sans-serif}main{max-width:820px;margin:0 auto;padding:1.4rem 1.2rem 3rem}img{max-width:100%;height:auto;border-radius:22px}a{color:var(--ac)}a.cta{display:inline-block;margin:1rem 0;padding:.9rem 1.5rem;border-radius:99px;background:var(--ac);color:var(--on);font-weight:700;text-decoration:none}h1,h2,h3{line-height:1.2;overflow-wrap:anywhere}h1,h2{font-family:U,"Arial Black",sans-serif;font-weight:400;letter-spacing:-.02em}h1{font-size:clamp(1.6rem,6vw,2.3rem);margin:.6rem 0}h2{font-size:1.3rem;margin:2.2rem 0 .7rem}h3{margin:1.2rem 0 .3rem}li{margin:.25rem 0}a.k{display:inline-flex;align-items:center;gap:.5rem;color:var(--ink);font:700 1.15rem/1 U,"Arial Black",sans-serif;letter-spacing:-.02em;text-decoration:none}a.k svg{width:34px;height:34px;fill:var(--ac)}a.k b{color:var(--ac)}nav.bc{margin-top:1rem;font-size:.9rem;color:var(--mut)}table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid var(--line);padding:.55rem .6rem;text-align:left}th{color:var(--mut);font-weight:600;width:45%}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:.8rem;padding:0;list-style:none}.grid li{margin:0;background:var(--card);border:1px solid var(--line);border-radius:22px;padding:.8rem}.grid img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:14px}`;
const ROTOR = fs.readFileSync(path.join(__dirname, "rotor/rotor-d.txt"), "utf8").trim();
const LOGO = `<a class="k" href="../index.html" aria-label="MOTORAUTO"><svg viewBox="-105 -105 210 210" aria-hidden="true"><path fill-rule="evenodd" d="${ROTOR}"/></svg><span>MOTOR<b>AUTO</b></span></a>`;
/** un visiteur arrive directement sur la page du site (fiche interactive) ; les moteurs de recherche et les aperçus lisent cette page-ci */
const jump = (hash) => `<script src="../js/jump.js" data-to="${esc(hash)}"></script>`;
const head = ({ title, desc, url, img, type, ld }) => `<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="${type}"><meta property="og:site_name" content="MOTORAUTO">
<meta property="og:title" content="${esc(title.replace(/ \| MOTORAUTO$/, ""))}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(img)}">${/\/share\//.test(img) ? '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' : ""}<meta property="og:locale" content="fr_FR">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title.replace(/ \| MOTORAUTO$/, ""))}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}">
<meta name="theme-color" content="#f6f3ec">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<style>${CSS}</style>`;

const brandKey = (b) => encodeURIComponent(String(MA.brandGroup(b) || b).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, ""));   // même clé que js/catalogue/brand-page.js
const byBrand = new Map();
cars.forEach((c) => { if (!byBrand.has(c.brand)) byBrand.set(c.brand, []); byBrand.get(c.brand).push(c); });
const carUrl = (c) => `${SITE}/voiture/${c.id}.html`, brandUrl = (b) => `${SITE}/marque/${slug(b)}.html`;


// ---- contenu unique par fiche : classements, générations voisines, rivales d'époque (calculés à partir des données)
const yrs = (c) => { const m = String(c.years || "").match(/(\d{4})(?:\D+(\d{4}))?/); return m ? [Number(m[1]), m[2] ? Number(m[2]) : Number(m[1]) + (/pr[ée]sent|aujourd/i.test(c.years) ? 15 : 6)] : [0, 0]; };
const famKey = (c) => { let t = String(c.id).split("-"); if (["rally", "lm", "mb", "kit"].indexOf(t[0]) >= 0) t = t.slice(1); return t.slice(0, ["alfa", "aston", "land", "rolls", "de"].indexOf(t[0]) >= 0 ? 3 : 2).join("-"); };
const byPower = cars.slice().sort((a, b) => b.stats.power - a.stats.power), rankAll = new Map(byPower.map((c, i) => [c.id, i + 1]));
const catList = new Map(); cars.forEach((c) => { if (!catList.has(c.category)) catList.set(c.category, []); catList.get(c.category).push(c); });
const rankCat = new Map(); catList.forEach((l) => l.slice().sort((a, b) => b.stats.power - a.stats.power).forEach((c, i) => rankCat.set(c.id, [i + 1, l.length])));
const famList = new Map(); cars.forEach((c) => { const k = famKey(c); if (!famList.has(k)) famList.set(k, []); famList.get(k).push(c); });
const nameOnly = (c) => `${c.brand} ${c.model}`.replace(/\s*\(.*$/, "");
function extras(car) {
  const out = [], [rc, nc] = rankCat.get(car.id) || [0, 0], s = car.stats;
  const parts = [];
  if (s.power) parts.push(`Avec ${s.power} ch, cette voiture se place ${rankAll.get(car.id)}e sur ${cars.length} fiches du catalogue pour la puissance` + (nc > 3 ? ` et ${rc}e sur ${nc} dans la catégorie « ${car.category} ».` : "."));
  if (s.zero) { const faster = cars.filter((c) => c.stats.zero && c.stats.zero < s.zero).length; parts.push(`Son 0 à 100 km/h de ${nfr(s.zero, 1)} s ${faster < cars.length * 0.15 ? "la range parmi les plus rapides du catalogue" : faster > cars.length * 0.6 ? "est celui d'une voiture plus sage que la moyenne des sportives du catalogue" : "est dans la moyenne haute du catalogue"}.`);}
  if (parts.length) out.push(`<h2>En chiffres</h2><p>${esc(parts.join(" "))}</p>`);
  const fam = (famList.get(famKey(car)) || []).slice().sort((a, b) => yrs(a)[0] - yrs(b)[0]);
  if (fam.length >= 2 && fam.length <= 14) out.push(`<h2>Les générations</h2><p>La famille ${esc(nameOnly(car).split(" ").slice(0, 2).join(" "))} compte ${fam.length} fiches au catalogue :</p><ul>${fam.map((c) => `<li>${c.id === car.id ? "<b>" + esc(nameOnly(c)) + "</b>" : `<a href="${esc(c.id)}.html">${esc(nameOnly(c))}</a>`} — ${esc(c.years)}, ${c.stats.power} ch</li>`).join("")}</ul>`);
  const [a0, a1] = yrs(car), fk = famKey(car);
  const riv = cars.filter((c) => c.id !== car.id && famKey(c) !== fk && c.category === car.category && c.brand !== car.brand && yrs(c)[0] && Math.min(a1, yrs(c)[1]) >= Math.max(a0, yrs(c)[0]) && s.power && Math.abs(c.stats.power - s.power) / Math.max(c.stats.power, s.power) < 0.2)
    .sort((a, b) => Math.abs(a.stats.power - s.power) - Math.abs(b.stats.power - s.power)).slice(0, 4);
  if (riv.length) out.push(`<h2>Rivales d'époque</h2><p>Produites à la même période avec une puissance proche :</p><ul>${riv.map((c) => `<li><a href="${esc(c.id)}.html">${esc(nameOnly(c))}</a> — ${esc(c.years)}, ${c.stats.power} ch</li>`).join("")}</ul>`);
  const hist = Array.isArray(car.history) ? car.history : String(car.history || "").split(/\n+/);
  const h = hist.slice(0, 2).map((x) => (typeof x === "string" ? x : x && typeof x === "object" ? [x.title, x.text || x.description].filter(Boolean).join(" : ") : "")).filter(Boolean);
  if (h.length) out.push(`<h2>Histoire</h2>${h.map((t) => `<p>${esc(t)}</p>`).join("")}`);
  return { html: out.join("\n"), rank: parts[0] || "" };
}

// moteurs qui méritent leur page : partagés par au moins deux voitures, ou identifiés par un code (sinon la page répéterait la fiche voiture)
// un libellé trop général (« 1.8 essence turbo ») réunit des moteurs sans rapport : pas de page pour lui
const VAGUE = /essence|diesel|turbo|compress|hybrid|lectri|atmo|litre|soupape|valve|cylind|\bch\b|\bkwh?\b/i;
const ENG = new Map(Array.from(MA.buildEngineIndex(cars)).filter(([, it]) => {
  const ids = new Set(it.cars.map((x) => x.car.id)).size, groups = new Set(it.cars.map((x) => MA.brandGroup(x.car.brand))).size;
  return it.code ? !VAGUE.test(it.code) && /[a-z]/i.test(it.code) : ids > 1 && groups === 1;
}));
const carName = (c) => { const m = nameOnly(c), b = c.brand + " "; return m.startsWith(b + b) ? m.slice(b.length) : m; };
const engineUrl = (k) => `${SITE}/moteur/${k}.html`;

cars.forEach((car) => {
  const name = `${car.brand} ${car.model}`.trim();
  const ex = extras(car);
  const s = car.stats, engs = car.phases.flatMap((p) => p.engines);
  const tq = Math.max(0, ...engs.map((e) => e.torque || 0));
  const x = EX ? EX.carExtra(car) : null, ptw = EX ? EX.powerToWeight(car) : null;
  const title = `${name} (${car.years}) : ${s.power} ch${s.zero ? ", 0-100 en " + String(s.zero).replace(".", ",") + " s" : ""} — fiche technique | MOTORAUTO`;
  const sentence = `${name} : jusqu'à ${s.power} ch${tq ? " et " + tq + " Nm" : ""}, ${s.speed} km/h en pointe${s.zero ? ", 0 à 100 km/h en " + String(s.zero).replace(".", ",") + " s" : ""}. ${engs.length} motorisation${engs.length > 1 ? "s" : ""} sur ${car.phases.length} génération${car.phases.length > 1 ? "s" : ""}. `;
  const desc = (sentence + ex.rank + " " + (car.description || "")).replace(/\s+/g, " ").trim().slice(0, 300);
  const url = carUrl(car), app = `${SITE}/index.html?car=${encodeURIComponent(car.id)}`, img = imgOf(car);
  const sameBrand = (byBrand.get(car.brand) || []).filter((c) => c.id !== car.id);
  const related = (car.related || []).map((id) => cars.find((c) => c.id === id)).filter(Boolean).concat(sameBrand).filter((c, i, a) => a.indexOf(c) === i).slice(0, 8);
  const faq = [
    [`Quelle est la puissance de la ${name} ?`, (() => { const lo = Math.min(...engs.map((e) => e.power).filter(Boolean)); return lo < s.power ? `Selon les versions, la ${name} développe de ${lo} à ${s.power} ch.` : `La ${name} développe ${s.power} ch.`; })()],
    s.zero ? [`Quel est le 0 à 100 km/h de la ${name} ?`, `La version la plus rapide annonce ${String(s.zero).replace(".", ",")} s de 0 à 100 km/h, pour ${s.speed} km/h en vitesse de pointe.`] : null,
    [`Quelles motorisations pour la ${name} ?`, engs.slice(0, 6).map((e) => `${e.name} (${e.power} ch)`).join(", ") + "."]
  ].filter(Boolean);
  const ld = [{
    "@context": "https://schema.org", "@type": "Car", name, brand: { "@type": "Brand", name: car.brand }, model: car.model, bodyType: car.category,
    description: desc, image: img, url, vehicleModelDate: String(car.years).slice(0, 4),
    ...(x && x.kg ? { weight: { "@type": "QuantitativeValue", value: x.kg, unitCode: "KGM" } } : {}),
    vehicleEngine: engs.slice(0, 8).map((e) => ({ "@type": "EngineSpecification", name: e.name, enginePower: { "@type": "QuantitativeValue", value: e.power, unitText: "PS" } }))
  }, {
    "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "MOTORAUTO", item: SITE + "/" }, { "@type": "ListItem", position: 2, name: car.brand, item: brandUrl(car.brand) }, { "@type": "ListItem", position: 3, name, item: url }]
  }, { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }];
  const specs = [["Années de production", car.years], ["Catégorie", car.category], ["Puissance maximale", s.power + " ch"], tq ? ["Couple maximal", tq + " Nm"] : null, ["Vitesse de pointe", s.speed + " km/h"], s.zero ? ["0 à 100 km/h", nfr(s.zero, 1) + " s"] : null,
    x && x.drive ? ["Transmission", EX.DRIVE_LABEL[x.drive]] : null, x ? ["Poids indicatif", nfr(x.kg) + " kg" + (x.est ? " (estimé)" : "")] : null, ptw ? ["Rapport poids / puissance", nfr(ptw.kgPerHp, 1) + " kg/ch · " + nfr(ptw.hpPerTon) + " ch/tonne"] : null].filter(Boolean);
  const engines = car.phases.map((p) => `<h3>${esc(p.phaseName)}</h3><ul>${p.engines.map((e) => `<li>${ENG.has(MA.engineKey(e)) ? `<a href="../moteur/${MA.engineKey(e)}.html"><b>${esc(e.name)}</b></a>` : `<b>${esc(e.name)}</b>`} — ${e.power} ch${e.torque ? ", " + e.torque + " Nm" : ""}${e.speed ? ", " + e.speed + " km/h" : ""}${e.zeroToHundred ? ", 0-100 en " + e.zeroToHundred + " s" : ""}</li>`).join("")}</ul>`).join("");
  const html = `<!DOCTYPE html>
<html lang="fr"><head>
${head({ title, desc, url, img: shareOf(car), type: "article", ld })}
</head><body><main>
${LOGO}
<nav class="bc" aria-label="Fil d'Ariane"><a href="../index.html">MOTORAUTO</a> › <a href="../marque/${slug(car.brand)}.html">${esc(car.brand)}</a> › ${esc(car.model)}</nav>
<h1>${esc(name)}</h1>
<p>${esc(car.years)} · ${esc(car.category)}</p>
<img src="${esc(img)}" alt="${esc(name)}" width="760" loading="eager">
<p>${esc(car.description)}</p>
${ex.html}
<a class="cta" href="${esc(app)}">Ouvrir la fiche interactive (comparateur, duel, chronos)</a>
<h2>Fiche technique</h2><table><tbody>${specs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>
<h2>Motorisations</h2>${engines}
${car.records.length ? `<h2>Records &amp; anecdotes</h2><ul>${car.records.map((r) => `<li><b>${esc(r.type)}</b> — ${esc(r.description)}</li>`).join("")}</ul>` : ""}
<h2>Questions fréquentes</h2>${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("")}
${related.length ? `<h2>Voir aussi</h2><ul>${related.map((c) => `<li><a href="${esc(c.id)}.html">${esc(c.brand + " " + c.model)}</a> — ${c.stats.power} ch</li>`).join("")}</ul>` : ""}
<p><a href="../marque/${slug(car.brand)}.html">Toutes les ${esc(car.brand)}</a> · <a href="../index.html">← Tout le catalogue MOTORAUTO</a></p>
</main>
${jump("/voiture/" + encodeURIComponent(car.id))}
</body></html>`;
  fs.writeFileSync(path.join(outDir, car.id + ".html"), html);
});

// une page d'atterrissage par marque : « Peugeot sportives : toutes les fiches »
const brandDir = path.join(root, "marque");
fs.rmSync(brandDir, { recursive: true, force: true });
fs.mkdirSync(brandDir, { recursive: true });
byBrand.forEach((list, brand) => {
  const url = brandUrl(brand), img = imgOf(list[0]), top = list.slice().sort((a, b) => b.stats.power - a.stats.power);
  const title = `${brand} : ${list.length} fiche${list.length > 1 ? "s" : ""} techniques, moteurs et performances | MOTORAUTO`;
  const desc = `Toutes les ${brand} du catalogue MOTORAUTO : ${top.slice(0, 4).map((c) => c.model.replace(/\s*\(.*$/, "") + " (" + c.stats.power + " ch)").join(", ")}… Puissance, couple, 0-100 et phases.`.slice(0, 300);
  const ld = [{ "@context": "https://schema.org", "@type": "ItemList", name: `${brand} — MOTORAUTO`, itemListElement: top.map((c, i) => ({ "@type": "ListItem", position: i + 1, url: carUrl(c), name: `${c.brand} ${c.model}` })) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "MOTORAUTO", item: SITE + "/" }, { "@type": "ListItem", position: 2, name: brand, item: url }] }];
  fs.writeFileSync(path.join(brandDir, slug(brand) + ".html"), `<!DOCTYPE html>
<html lang="fr"><head>
${head({ title, desc, url, img, type: "website", ld })}
</head><body><main>
${LOGO}
<nav class="bc"><a href="../index.html">MOTORAUTO</a> › ${esc(brand)}</nav>
<h1>${esc(brand)} : fiches techniques</h1><p>${list.length} modèle${list.length > 1 ? "s" : ""} au catalogue, classés par puissance.</p>
<ul class="grid">${top.map((c) => `<li><a href="../voiture/${esc(c.id)}.html"><img src="${esc(imgOf(c))}" alt="${esc(c.brand + " " + c.model)}" loading="lazy"><b>${esc(c.model)}</b></a><br><small>${esc(c.years)} · ${c.stats.power} ch · ${c.stats.speed} km/h${c.stats.zero ? " · 0-100 en " + c.stats.zero + " s" : ""}</small></li>`).join("")}</ul>
<p><a href="../index.html">← Tout le catalogue MOTORAUTO</a></p></main>
${jump("/marque/" + brandKey(brand))}</body></html>`);
});

// une page par moteur : déclinaisons, chiffres et voitures équipées
const engDir = path.join(root, "moteur");
fs.rmSync(engDir, { recursive: true, force: true });
fs.mkdirSync(engDir, { recursive: true });
ENG.forEach((it, key) => {
  const list = Array.from(new Map(it.cars.map((x) => [x.car.id, x])).values()).sort((a, b) => (b.engine.power || 0) - (a.engine.power || 0)), vs = it.variants.slice().sort((a, b) => (b.power || 0) - (a.power || 0));
  const max = (k) => Math.max(0, ...vs.map((v) => Number(v[k]) || 0)), lo = Math.min(...vs.map((v) => Number(v.power) || Infinity)), brands = Array.from(new Set(list.map((x) => x.car.brand))), yr = list.flatMap((x) => String(x.car.years).match(/\b(?:19|20)\d{2}\b/g) || []).map(Number);
  const name = it.label + (it.code && !it.label.includes(it.code) ? ` (${it.code})` : ""), power = max("power"), torque = max("torque"), url = engineUrl(key), img = imgOf(list[0].car);
  const title = `Moteur ${name}${power ? " : " + (lo < power ? lo + " à " : "") + power + " ch" : ""}, voitures équipées | MOTORAUTO`;
  const intro = `Le moteur ${name}${power ? ` développe ${lo < power ? "de " + lo + " à " : ""}${power} ch${torque ? " et jusqu'à " + torque + " Nm" : ""}` : " est répertorié au catalogue"}. ${list.length > 1 ? "Il équipe " + list.length + " voitures du catalogue" : "Il équipe une voiture du catalogue : " + carName(list[0].car)}${brands.length > 1 ? " chez " + brands.slice(0, 4).join(", ") : ""}${yr.length ? (Math.min(...yr) === Math.max(...yr) ? ", en " + yr[0] : `, entre ${Math.min(...yr)} et ${Math.max(...yr)}`) : ""}.`;
  const desc = (intro + " " + list.slice(0, 5).map((x) => carName(x.car)).join(", ") + ".").slice(0, 300);
  const specs = [power ? ["Puissance", (lo < power ? lo + " à " : "") + power + " ch"] : null, torque ? ["Couple maximal", torque + " Nm"] : null, it.code ? ["Code moteur", it.code] : null, ["Marques", brands.join(", ")], ["Voitures équipées", String(list.length)]].filter(Boolean);
  const ld = [{ "@context": "https://schema.org", "@type": "ItemList", name: `Voitures équipées du moteur ${name}`, itemListElement: list.map((x, i) => ({ "@type": "ListItem", position: i + 1, url: carUrl(x.car), name: carName(x.car) })) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "MOTORAUTO", item: SITE + "/" }, { "@type": "ListItem", position: 2, name, item: url }] }];
  fs.writeFileSync(path.join(engDir, key + ".html"), `<!DOCTYPE html>
<html lang="fr"><head>
${head({ title, desc, url, img, type: "article", ld })}
</head><body><main>
${LOGO}
<nav class="bc" aria-label="Fil d'Ariane"><a href="../index.html">MOTORAUTO</a> › Moteurs › ${esc(name)}</nav>
<h1>Moteur ${esc(name)}</h1><p>${esc(intro)}</p>
<h2>Fiche technique</h2><table><tbody>${specs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>
${vs.length > 1 ? `<h2>Déclinaisons</h2><ul>${vs.map((v) => `<li><b>${esc(v.name)}</b>${v.power ? " — " + v.power + " ch" : ""}${v.torque ? ", " + v.torque + " Nm" : ""}</li>`).join("")}</ul>` : ""}
<h2>Voitures équipées</h2><ul class="grid">${list.map((x) => `<li><a href="../voiture/${esc(x.car.id)}.html"><img src="${esc(imgOf(x.car))}" alt="${esc(carName(x.car))}" loading="lazy"><b>${esc(carName(x.car))}</b></a><br><small>${esc(x.car.years)}${x.engine.power ? " · " + x.engine.power + " ch" : ""}</small></li>`).join("")}</ul>
<p><a href="../index.html">← Tout le catalogue MOTORAUTO</a></p></main>
${jump("/moteur/" + encodeURIComponent(key))}</body></html>`);
});

const today = new Date().toISOString().slice(0, 10);
const urls = [`${SITE}/`].concat(Array.from(byBrand.keys()).map(brandUrl), cars.map((c) => `${SITE}/voiture/${c.id}.html`), Array.from(ENG.keys()).map(engineUrl));
fs.writeFileSync(path.join(root, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map((u, i) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod><priority>${i === 0 ? "1.0" : u.endsWith("chat.html") ? "0.3" : "0.7"}</priority></url>`).join("\n") + `\n</urlset>\n`);
fs.writeFileSync(path.join(root, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /chat.html\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`${cars.length} pages voiture/ + ${byBrand.size} pages marque/ + ${ENG.size} pages moteur/, sitemap.xml et robots.txt pour ${SITE}`);
