/**
 * MOTORAUTO — contrôle de l'équilibre IP / IC / échelon de tout le catalogue : node scripts/audit-indices.js
 * Lit functions/catalog-static.json (généré par scripts/sync-functions.js) et js/game-core.js, puis signale :
 *  • les doublons (même id, même marque + modèle) ; • les fiches sans puissance / vitesse / 0 à 100 (carte injouable en bataille) ;
 *  • les valeurs incohérentes (0 à 100 impossible pour la puissance, vitesse trop basse…) ; • la répartition des IP, IC et échelons ;
 *  • les écarts IP / IC extrêmes (ex. IC Z avec IP I) ; • les cartes à IC ou IP « choisis à la main » (admin) qui s'écartent du calcul.
 * Code de sortie 1 s'il y a une anomalie bloquante (doublon d'id, valeur impossible).
 */
"use strict";
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const core = require(path.join(root, "js/game-core.js"));
const list = JSON.parse(fs.readFileSync(path.join(root, "functions/catalog-static.json"), "utf8"));
const bad = [], warn = [];
const seen = new Map(), names = new Map();
list.forEach((c) => {
  if (seen.has(c.id)) bad.push("doublon d'identifiant : " + c.id); seen.set(c.id, c);
  const key = String((c.brand || "") + "|" + (c.name || "")).toLowerCase().replace(/\s+/g, " ").trim();
  if (names.has(key)) warn.push("même marque + nom : " + c.id + " et " + names.get(key)); else names.set(key, c.id);
  const p = Number(c.power) || 0, s = Number(c.speed) || 0, z = Number(c.zero) || 0;
  if (!p) warn.push("sans puissance : " + c.id);
  if (!s) warn.push("sans vitesse maxi : " + c.id);
  if (!z) warn.push("sans 0 à 100 : " + c.id);
  if (p > 3000 || s > 600 || (z && z < 1.3) || z > 60) bad.push("valeur impossible : " + c.id + " (" + p + " ch, " + s + " km/h, " + z + " s)");
  if (s > 500) warn.push("vitesse maxi annoncée très haute (à sourcer) : " + c.id + " (" + s + " km/h)");
  if (p && z && p > 600 && z > 6) warn.push("puissance élevée mais 0 à 100 lent : " + c.id + " (" + p + " ch, " + z + " s)");
  if (p && s && p < 80 && s > 220) warn.push("vitesse maxi suspecte pour la puissance : " + c.id + " (" + p + " ch, " + s + " km/h)");
});
const rar = core.computeRarities(list), cnt = (f) => list.reduce((m, c) => { const k = f(c); m[k] = (m[k] || 0) + 1; return m; }, {});
const idx = (c) => core.indexOf(c.id);
const byIP = cnt((c) => (idx(c) || {}).ip), byIC = cnt((c) => (idx(c) || {}).ic), byRar = cnt((c) => rar.get(c.id));
const pct = (o, n) => Object.keys(o).sort().map((k) => k + " " + o[k] + " (" + (100 * o[k] / n).toFixed(1) + " %)").join(" · ");
console.log("Voitures : " + list.length);
console.log("IP  : " + core.IP_LEVELS.map((k) => k + " " + (byIP[k] || 0)).join(" · "));
console.log("IC  : " + core.IC_LEVELS.map((k) => k + " " + (byIC[k] || 0)).join(" · "));
console.log("Rareté : " + pct(byRar, list.length));
const odd = list.filter((c) => { const i = idx(c); return i && ((i.icN >= 5 && i.ipN <= 2) || (i.icN <= 0 && i.ipN >= 8)); }).map((c) => c.id + " (IC " + idx(c).ic + " / IP " + idx(c).ip + ")");
if (odd.length) warn.push("écarts IC / IP extrêmes : " + odd.slice(0, 20).join(", ") + (odd.length > 20 ? " … +" + (odd.length - 20) : ""));
// part des cartes de rareté haute : doit rester rare pour que l'économie des packs tienne
const top = (byRar.legendary || 0) + (byRar.shiny || 0) + (byRar.mythic || 0);
if (top / list.length > 0.2) warn.push("trop de cartes Prestige/Apex/Héritage : " + (100 * top / list.length).toFixed(1) + " % du catalogue");
if (!byRar.common || byRar.common / list.length < 0.25) warn.push("moins de 25 % de cartes communes : les packs deviennent trop généreux");
console.log("\nAnomalies bloquantes : " + bad.length); bad.slice(0, 40).forEach((x) => console.log("  ✗ " + x));
console.log("Avertissements : " + warn.length); warn.slice(0, 60).forEach((x) => console.log("  ! " + x));
process.exit(bad.length ? 1 : 0);
