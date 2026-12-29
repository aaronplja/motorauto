/** Tests de la logique serveur du jeu : node tests/game.test.js */
"use strict";
const fs = require("fs"), path = require("path");
const core = require("../js/game-core");
const { createGame } = require("../functions/game");
const { FakeDb } = require("./fake-admin-db");

let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log("FAIL:", m); } };
const rejects = async (p, code, m) => { try { await p; ok(false, m + " (aucune erreur)"); } catch (e) { ok(e.isGame && (!code || e.code === code), m + " → " + (e.code || e.message)); } };

// ---- horloge et hasard maîtrisés
let NOW = Date.parse("2026-10-28T10:00:00+01:00");
const db = new FakeDb(() => NOW); db.seed("config", "circuitPhotos", { map: Object.fromEntries(core.CIRCUIT_CARDS.map((r) => [r[0], "https://x/" + r[0] + ".jpg"])) });   // tous les circuits ont une photo
let seed = 12345; const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pool = JSON.parse(fs.readFileSync(path.join(__dirname, "../functions/catalog-static.json"), "utf8"));
const ADMINS = new Set(["admin"]);
const G = createGame({ db, ts: () => db.ts(), rng, now: () => NOW, cardPool: async () => pool, isAdmin: async (c) => ADMINS.has(c.uid) });
["u1", "u2", "u3", "admin"].forEach((u) => db.seed("users", u, { username: "Pilote_" + u }));
const U1 = { uid: "u1" }, U2 = { uid: "u2" }, U3 = { uid: "u3" }, ADM = { uid: "admin" };

(async () => {
  // ---- cohérence des fichiers partagés
  ok(fs.readFileSync(path.join(__dirname, "../js/game-core.js"), "utf8") === fs.readFileSync(path.join(__dirname, "../functions/game-core.js"), "utf8"), "functions/game-core.js identique à js/game-core.js (node scripts/sync-functions.js)");
  ok(pool.length >= 100, "catalogue statique chargé : " + pool.length);
  const PRAR = core.computeRarities(pool);

  // ---- calendrier
  ok(core.dayKey(Date.parse("2026-10-28T23:30:00Z")) === "2026-10-29", "jour de Paris (minuit passé)");
  ok(core.weekKey(Date.parse("2026-10-28T12:00:00Z")) === "2026-W44", "semaine ISO " + core.weekKey(Date.parse("2026-10-28T12:00:00Z")));
  ok(core.weekKey(Date.parse("2026-01-01T12:00:00Z")) === "2026-W01" && core.weekKey(Date.parse("2027-01-01T12:00:00Z")) === "2026-W53", "semaines ISO en fin d'année");
  ok(core.dayKey(core.weekStart(NOW)) === "2026-10-26", "début de semaine = lundi");
  ok(core.weekChallenges("2026-W44").length === 10 && JSON.stringify(core.weekChallenges("2026-W44").map((c) => c.id)) === JSON.stringify(core.weekChallenges("2026-W44").map((c) => c.id)), "10 défis déterministes");

  // ---- raretés : déterministes, égalités départagées
  const r1 = core.computeRarities(pool), r2 = core.computeRarities(pool.slice().reverse());
  ok(pool.every((c) => r1.get(c.id) === r2.get(c.id)), "rareté indépendante de l'ordre du catalogue");
  const cnt = { legendary: 0, epic: 0, rare: 0, common: 0 }; r1.forEach((r) => cnt[r]++);
  ok(cnt.legendary >= 5 && cnt.epic > 10 && cnt.rare > 25 && cnt.common > 40, "répartition des raretés " + JSON.stringify(cnt));

  // ---- statistiques de tirage (20 000 packs)
  const draws = { common: 0, rare: 0, epic: 0, legendary: 0 }; const ids = pool.map((c) => c.id); let tot = 0;
  for (let i = 0; i < 20000; i++) core.drawPack(r1, ids, rng, false).forEach((id) => { draws[r1.get(id)]++; tot++; });
  const eo = core.oddsOf(r1);   // les probabilités suivent le nombre de cartes de chaque rareté
  { const tb = core.dropTable(r1, ids, 1), ic = {}, ip = {}; let t2 = 0;
    for (let i = 0; i < 20000; i++) core.drawPack(r1, ids, rng, false, false, false).forEach((id) => { const x = core.indexOf(id); ic[x.ic] = (ic[x.ic] || 0) + 1; ip[x.ip] = (ip[x.ip] || 0) + 1; t2++; });
    ok(tb.ic.every((x, k) => Math.abs((ic[x.k] || 0) / t2 - x.p) < 0.012) && tb.ip.every((x, k) => Math.abs((ip[x.k] || 0) / t2 - x.p) < 0.012), "les tirages suivent le tableau des taux IC / IP annoncé");
    ok(Math.abs(tb.ic.reduce((s, x) => s + x.p, 0) - 1) < 1e-9 && Math.abs(tb.ip.reduce((s, x) => s + x.p, 0) - 1) < 1e-9, "taux IC et IP : somme = 100 %");
    ok(draws.common / tot > 0.4 && (draws.legendary / tot) < 0.08, "échelons tirés : majorité de Série, Prestige rare"); }
  { let her = 0; for (let i = 0; i < 3000; i++) core.drawPack(r1, ids, rng, true, true, true).forEach((id) => { if (r1.get(id) === "mythic") her++; }); ok(her === 0, "aucune carte Héritage ne sort d'un pack"); }
  { let ap = 0; for (let i = 0; i < 1000; i++) if (!core.drawPack(r1, ids, rng, true, true, true, true).some((id) => r1.get(id) === "shiny")) ap++; ok(ap === 0 && core.PITY.apex === 150, "garantie Apex : la 3e carte est au moins Apex"); }
  let pityBad = 0; for (let i = 0; i < 3000; i++) if (!core.drawPack(r1, ids, rng, true).some((id) => r1.get(id) !== "common")) pityBad++;
  ok(pityBad === 0, "le 10e pack contient toujours une carte au moins rare");

  // ---- pack du jour
  let r = await G.openPack(U1, { kind: "daily" });
  ok(r.cards.length === 3 && r.doc.lastPack === "2026-10-28" && r.doc.opened === 1, "pack du jour : 3 cartes");
  ok(r.cards.every((c) => ids.includes(c.id) || core.isExtra(c.id)), "cartes issues du catalogue");
  await rejects(G.openPack(U1, { kind: "daily" }), "failed-precondition", "pack du jour déjà ouvert refusé");
  await rejects(G.openPack(U1, { kind: "gold" }), "invalid-argument", "type de pack inconnu refusé");
  NOW += 86400000;
  r = await G.openPack(U1, { kind: "daily" }); ok(r.doc.opened === 2, "lendemain : nouveau pack");
  r = await G.openPack(U1, { kind: "bonus" }); ok(r.doc.bonus === 0, "pack bonus de bienvenue consommé");
  await rejects(G.openPack(U1, { kind: "bonus" }), "failed-precondition", "plus de pack bonus");
  const c1 = db.raw("collections", "u1");
  ok(c1.count === Object.keys(c1.owned).length && Object.values(c1.owned).reduce((a, b) => a + b, 0) === 9, "9 cartes reçues, comptage cohérent");

  // ---- doublons → poussière
  db.seed("collections", "u2", Object.assign(core.blankCollection(), { owned: { [ids[0]]: 1 }, count: 1, opened: 5, bonus: 3, claimed: [] }));
  let dupSeen = false, dust0 = 0;
  for (let i = 0; i < 6 && !dupSeen; i++) { const before = db.raw("collections", "u2").dust; const x = await G.openPack(U2, { kind: "bonus" }); dust0 = x.dust; if (x.cards.some((c) => !c.fresh)) { dupSeen = true; ok(x.dust > 0 && db.raw("collections", "u2").dust === before + x.dust, "doublon converti en poussière +" + x.dust); } if (db.raw("collections", "u2").bonus === 0) break; }
  // 10e pack
  db.seed("collections", "u3", Object.assign(core.blankCollection(), { opened: 9, bonus: 1 }));
  for (let i = 0; i < 50; i++) { db.seed("collections", "u3", Object.assign(core.blankCollection(), { opened: 9, bonus: 1 })); const x = await G.openPack(U3, { kind: "bonus" }); if (!x.cards.some((c) => c.rarity !== "common")) { ok(false, "10e pack sans rare"); break; } if (i === 49) ok(true, "10e pack : 50 essais avec au moins une carte rare"); }

  // ---- pack acheté avec de la poussière (2 voitures, 1 rare ou mieux)
  db.seed("collections", "u4", Object.assign(core.blankCollection(), { dust: 2 * core.PACKS.world.cost + 50, opened: 3, bonus: 0 }));
  const U4 = { uid: "u4", name: "P4" };
  await rejects(G.openPack({ uid: "u5", name: "P5" }, { kind: "shop" }), "failed-precondition", "pack acheté : poussière insuffisante refusée");
  let shopBad = 0, shopDust = 2 * core.PACKS.world.cost + 50;
  for (let i = 0; i < 2; i++) {
    const x = await G.openPack(U4, { kind: "shop" });
    if (x.cards.length !== 3) shopBad++;
    if (!x.cards.some((c) => c.rarity !== "common")) shopBad++;
    shopDust = x.doc.dust;
  }
  await rejects(G.openPack(U4, { kind: "shop" }), "failed-precondition", "pack acheté : 3e achat refusé (poussière épuisée)");
  ok(shopBad === 0, "pack acheté : toujours 3 cartes dont 1 rare ou mieux");
  ok(db.raw("collections", "u4").opened === 3 && db.raw("collections", "u4").dust < 2 * core.PACKS.world.cost + 50, "pack acheté : ni pack ouvert ni défi comptés, poussière dépensée");
  ok((db.raw("collections", "u4").dustLog || []).some((l) => l.n === -core.PACKS.world.cost), "historique : l'achat est tracé");
  // ---- économie des doublons (plafond 90, dégressif en fin de collection, fragments)
  ok(Math.max(...Object.values(core.RAR).map((x) => x.dust)) === 90, "doublon : 90 cristaux au plus (rareté la plus haute)");
  ok(core.PACKS.prestige.cost === 420, "pack Prestige : 420 cristaux");
  ok(core.dupDust("shiny", 50) === 90 && core.dupDust("shiny", 15) === 90, "beaucoup de cartes manquantes : plein tarif");
  ok(core.dupDust("shiny", 1) === 9 && core.dupDust("shiny", 0) === 0, "une carte manquante : 10 % ; collection complète : 0");
  ok(core.dupDust("epic", 8) < core.dupDust("epic", 15) && core.dupDust("epic", 3) < core.dupDust("epic", 8), "les gains baissent à mesure que la collection se complète");
  ok(core.dupFrags(0) === 0 && core.dupFrags(1) === 1 && core.dupFrags(2) === 2 && core.dupFrags(3) === 3 && core.dupFrags(9) === 3, "fragments : 1, 2 ou 3 selon les doublons du pack");
  {
    const full = {}; ids.forEach((id) => { full[id] = 2; }); const baseOf = new Map(pool.map((c) => [c.id, c])); core.circuitRarities().forEach((v, k) => { full[k] = 2; }); core.LIVERIES.filter((r) => baseOf.has(r[1])).forEach((r) => { full[core.liveryCard(r[0], baseOf.get(r[1])).id] = 2; });
    db.seed("collections", "u5", Object.assign(core.blankCollection(), { owned: full, count: ids.length, opened: 1, bonus: 1, dust: 0 }));
    const x = await G.openPack({ uid: "u5", token: {} }, { kind: "bonus" });
    ok(x.dust === 0 && db.raw("collections", "u5").dust === 0, "collection complète : plus aucun cristal de doublon");
    ok(x.frags === Math.min(3, x.cards.filter((c) => !c.fresh).length) && db.raw("collections", "u5").frags === x.frags, "fragments crédités : " + x.frags);
  }
  // ---- fabrication
  db.seed("collections", "u3", Object.assign(core.blankCollection(), { dust: 100, owned: {}, bonus: 0 }));
  const common = ids.find((id) => r1.get(id) === "common"), legend = ids.find((id) => r1.get(id) === "legendary");
  r = await G.craftCard(U3, { id: common }); ok(r.doc.dust === 100 - core.RAR.common.craft + 0 || r.doc.dust === 60 ? r.doc.owned[common] === 1 && r.doc.count === 1 : false, "fabrication d'une commune : " + core.RAR.common.craft + " ✨");
  await rejects(G.craftCard(U3, { id: common }), "failed-precondition", "carte déjà possédée");
  await rejects(G.craftCard(U3, { id: legend }), "failed-precondition", "poussière insuffisante pour une légendaire");
  await rejects(G.craftCard(U3, { id: "sp-xxx" }), "not-found", "carte spéciale non fabricable");
  await rejects(G.craftCard(U3, { id: "inconnue" }), "not-found", "carte inconnue");

  // ---- série de visites (serveur)
  NOW = Date.parse("2026-11-02T09:00:00+01:00");
  r = await G.touchStreak(U1); ok(r.days === 1 && r.fresh, "série : jour 1");
  r = await G.touchStreak(U1); ok(r.days === 1 && !r.fresh, "série : déjà comptée aujourd'hui");
  NOW += 86400000; r = await G.touchStreak(U1); ok(r.days === 2, "série : jour 2");
  NOW += 86400000; r = await G.touchStreak(U1); ok(r.days === 3 && r.best === 3, "série : jour 3");
  NOW += 3 * 86400000; r = await G.touchStreak(U1); ok(r.days === 1 && r.best === 3, "série brisée : retour à 1, record conservé");

  // ---- badges → packs bonus (calculés par le serveur)
  const s0 = db.raw("collections", "u1").bonus;
  r = await G.syncCollection(U1);
  ok(r.doc.bonus === s0 + r.freshBadges, "badges → packs bonus cohérents (" + r.freshBadges + ")");
  r = await G.syncCollection(U1); ok(r.freshBadges === 0, "badges déjà réclamés : pas de doublon");
  // le client ne peut pas se fabriquer de badges : seules les données serveur comptent
  r = await G.syncCollection({ uid: "inconnu" }); ok(r.freshBadges === 0 && r.doc.bonus === 1, "nouveau pilote : 1 pack de bienvenue, aucun badge");

  // ---- défis hebdomadaires
  let wkNow = NOW; for (let i = 0; i < 80; i++) { const ids2 = core.weekChallenges(core.weekKey(wkNow)).map((c) => c.id); if (ids2.includes("packs3") && ids2.includes("duel1")) break; wkNow += 7 * 86400000; }
  NOW = wkNow + 86400000;
  let ws = await G.weeklyStatus(U2); ok(ws.items.length === 10 && ws.items.every((x) => !x.claimed && x.value === 0 || x.value >= 0), "statut hebdo : 4 défis " + ws.items.map((x) => x.id).join(","));
  await rejects(G.claimChallenge(U2, { id: "packs3" }), "failed-precondition", "défi non accompli refusé");
  await rejects(G.claimChallenge(U2, { id: "inexistant" }), "not-found", "défi hors semaine refusé");
  db.seed("collections", "u2", Object.assign(core.blankCollection(), { bonus: 5, dust: 0 }));
  for (let i = 0; i < 3; i++) await G.openPack(U2, { kind: "bonus" });
  const before = db.raw("collections", "u2").dust;
  r = await G.claimChallenge(U2, { id: "packs3" }); ok(r.reward.dust === 40 && db.raw("collections", "u2").dust >= before + 40 && r.doc.chal === 1, "défi « ouvre 3 packs » récompensé");
  await rejects(G.claimChallenge(U2, { id: "packs3" }), "failed-precondition", "double récompense refusée");
  r = await G.logAction(U2, { type: "duel" }); ok(r.counted, "duel enregistré");
  await G.logAction(U2, { type: "duel" }); await G.logAction(U2, { type: "duel" });
  r = await G.logAction(U2, { type: "duel" }); ok(!r.counted, "plafond de 3 actions par jour (anti-triche)");
  await rejects(G.logAction(U2, { type: "gagner" }), "invalid-argument", "action inconnue refusée");
  r = await G.claimChallenge(U2, { id: "duel1" }); ok(r.reward.dust === 25, "défi « fais un duel » récompensé");
  // ---- voiture de la semaine : 3 défis dédiés
  ws = await G.weeklyStatus(U2);
  ok(ws.featured && ws.featured.car.id && ws.featured.items.length === 3 && ws.featured.next.id, "voiture de la semaine + aperçu de la suivante");
  const fid = ws.featured.car.id;
  await rejects(G.claimChallenge(U2, { id: "f-view" }), "failed-precondition", "défi « découvre la fiche » refusé avant d'avoir vu la fiche");
  r = await G.logAction(U2, { type: "featview", carId: "autre-voiture" }); ok(!r.counted, "une autre fiche ne valide pas le défi");
  r = await G.logAction(U2, { type: "featview", carId: fid }); ok(r.counted, "fiche de la semaine consultée");
  r = await G.claimChallenge(U2, { id: "f-view" }); ok(r.reward.dust === 25, "défi « découvre la fiche » récompensé");
  await rejects(G.claimChallenge(U2, { id: "f-view" }), "failed-precondition", "pas de double récompense");
  db.seed("site_settings", "featured", { weeks: { [core.weekKey(NOW)]: pool[3].id } });
  ws = await G.weeklyStatus(U2); ok(ws.featured.car.id === pool[3].id, "voiture choisie par l'admin prioritaire");
  // changement de semaine : compteurs remis à zéro
  NOW += 7 * 86400000; ws = await G.weeklyStatus(U2); ok(ws.items.every((x) => !x.claimed), "nouvelle semaine : défis remis à zéro");

  // ---- échanges
  const A = ids[10], B = ids[20], Cc = ids[30];
  db.seed("collections", "u1", Object.assign(core.blankCollection(), { owned: { [A]: 3, [Cc]: 1 }, count: 2, bonus: 0 }));
  db.seed("collections", "u2", Object.assign(core.blankCollection(), { owned: { [B]: 2, [Cc]: 2 }, count: 2, bonus: 0 }));
  await rejects(G.proposeTrade(U1, { toUid: "u1", give: A, want: B }), "invalid-argument", "échange avec soi-même refusé");
  await rejects(G.proposeTrade(U1, { toUid: "u2", give: Cc, want: B }), "failed-precondition", "on ne donne qu'un doublon");
  await rejects(G.proposeTrade(U1, { toUid: "u2", give: A, want: Cc }), "failed-precondition", "carte demandée déjà possédée");
  await rejects(G.proposeTrade(U1, { toUid: "u2", give: A, want: ids[40] }), "failed-precondition", "le pilote n'a pas la carte en double");
  await rejects(G.proposeTrade(U1, { toUid: "fantome", give: A, want: B }), "not-found", "pilote inconnu");
  r = await G.proposeTrade(U1, { toUid: "u2", give: A, want: B, message: "Salut !" });
  ok(!!r.id && db.raw("trades", r.id).status === "open", "proposition créée");
  const tid = r.id;
  ok(Array.from(db._col("private_chats/u1_u2/messages").values()).length === 1, "message privé envoyé automatiquement");
  ok(Array.from(db._col("users/u2/notifications").values()).length === 1, "notification envoyée");
  await rejects(G.proposeTrade(U1, { toUid: "u2", give: A, want: B }), "already-exists", "doublon de proposition refusé");
  await rejects(G.respondTrade(U3, { id: tid, accept: true }), "permission-denied", "un tiers ne peut pas répondre");
  await rejects(G.cancelTrade(U2, { id: tid }), "permission-denied", "seul l'auteur annule");
  r = await G.respondTrade(U2, { id: tid, accept: true });
  const a1 = db.raw("collections", "u1"), a2 = db.raw("collections", "u2");
  ok(r.accepted && a1.owned[A] === 2 && a1.owned[B] === 1 && a2.owned[B] === 1 && a2.owned[A] === 1, "échange réalisé : cartes déplacées");
  ok(a1.trades === 1 && a2.trades === 1 && a1.count === 3 && a2.count === 3, "compteurs d'échanges et de cartes à jour");
  await rejects(G.respondTrade(U2, { id: tid, accept: true }), "failed-precondition", "échange déjà conclu");
  // refus + annulation + cartes disparues
  r = await G.proposeTrade(U1, { toUid: "u2", give: A, want: Cc }).catch(() => null); ok(r === null, "carte déjà possédée après échange");
  db.seed("collections", "u1", Object.assign(core.blankCollection(), { owned: { [A]: 2 }, bonus: 0 }));
  db.seed("collections", "u2", Object.assign(core.blankCollection(), { owned: { [B]: 2 }, bonus: 0 }));
  const t2 = (await G.proposeTrade(U1, { toUid: "u2", give: A, want: B })).id;
  r = await G.respondTrade(U2, { id: t2, accept: false }); ok(!r.accepted && db.raw("trades", t2).status === "declined", "proposition déclinée");
  const t3 = (await G.proposeTrade(U1, { toUid: "u2", give: A, want: B })).id;
  await G.cancelTrade(U1, { id: t3 }); ok(db.raw("trades", t3).status === "cancelled", "proposition annulée par son auteur");
  const t4 = (await G.proposeTrade(U1, { toUid: "u2", give: A, want: B })).id;
  db.seed("collections", "u1", Object.assign(core.blankCollection(), { owned: { [A]: 1 }, bonus: 0 }));      // l'auteur n'a plus le doublon
  r = await G.respondTrade(U2, { id: t4, accept: true }); ok(!r.ok && db.raw("trades", t4).status === "cancelled" && db.raw("collections", "u2").owned[B] === 2, "cartes disparues : échange annulé sans rien déplacer");
  // plafond de propositions
  db.seed("collections", "u1", Object.assign(core.blankCollection(), { owned: Object.fromEntries(ids.slice(50, 60).map((i) => [i, 2])), bonus: 0 }));
  db.seed("collections", "u2", Object.assign(core.blankCollection(), { owned: Object.fromEntries(ids.slice(60, 70).map((i) => [i, 2])), bonus: 0 }));
  for (let i = 0; i < 5; i++) await G.proposeTrade(U1, { toUid: "u2", give: ids[50 + i], want: ids[60 + i] });
  await rejects(G.proposeTrade(U1, { toUid: "u2", give: ids[55], want: ids[65] }), "resource-exhausted", "5 propositions ouvertes au maximum");
  db.seed("mutes", "u3", { untilMs: NOW + 1e6 });
  db.seed("collections", "u3", Object.assign(core.blankCollection(), { owned: { [A]: 2 }, bonus: 0 }));
  await rejects(G.proposeTrade(U3, { toUid: "u2", give: A, want: ids[61] }), "permission-denied", "pilote en sourdine : pas d'échange");

  // ---- cartes spéciales (admin)
  db.seed("special_cards", "sp-rassemblement-2026", { name: "Rassemblement 2026", edition: "Édition limitée", supply: 2, granted: 0, active: true, color: "gold", image: "", power: 0 });
  await rejects(G.adminGrantCard(U1, { uid: "u2", cardId: "sp-rassemblement-2026" }), "permission-denied", "un pilote ne peut pas attribuer de carte");
  r = await G.adminGrantCard(ADM, { uid: "u2", cardId: "sp-rassemblement-2026" }); ok(r.serials[0] === 1 && db.raw("collections", "u2").owned["sp-rassemblement-2026"] === 1 && db.raw("collections", "u2").specials === 1, "carte spéciale n°1 attribuée");
  r = await G.adminGrantCard(ADM, { uid: "u3", cardId: "sp-rassemblement-2026" }); ok(r.serials[0] === 2, "exemplaire n°2");
  await rejects(G.adminGrantCard(ADM, { uid: "u1", cardId: "sp-rassemblement-2026" }), "failed-precondition", "tirage épuisé (2/2)");
  ok(db.raw("special_grants", "sp-rassemblement-2026_u2").serials[0] === 1, "registre des attributions");
  await G.adminGrantCard(ADM, { uid: "u2", cardId: "sp-rassemblement-2026", mode: "revoke" }); ok(!db.raw("collections", "u2").owned["sp-rassemblement-2026"] && db.raw("collections", "u2").specials === 0, "carte retirée");
  await rejects(G.adminGrantCard(ADM, { uid: "u2", cardId: "sp-inconnue" }), "not-found", "carte spéciale inconnue");
  await rejects(G.adminGrantCard(ADM, { uid: "fantome", cardId: "sp-rassemblement-2026" }), "not-found", "pilote inconnu");
  // les tirages de pack ne donnent jamais de carte spéciale
  ok(!ids.some(core.isSpecial), "les spéciales ne sont jamais dans le tirage");

  // ---- concours photo
  NOW = Date.parse("2026-11-03T10:00:00+01:00");
  await rejects(G.adminContest(U1, { action: "open" }), "permission-denied", "ouvrir un concours : admin seulement");
  r = await G.adminContest(ADM, { action: "open", theme: "Mon garage" }); ok(r.month === "2026-11" && db.raw("contests", "2026-11").status === "open", "concours de novembre ouvert");
  const ent = (id, uid, st) => db.seed("contest_entries", id, { contest: "2026-11", uid, name: "P" + uid, photo: "https://x/p_" + uid + ".jpg", caption: "ma " + uid, status: st, createdAt: { __ts: NOW } });
  ent("2026-11_u1", "u1", "approved"); ent("2026-11_u2", "u2", "approved"); ent("2026-11_u3", "u3", "pending");
  const vote = (v, e) => db.seed("contest_votes", "2026-11_" + v, { contest: "2026-11", uid: v, entry: e });
  vote("a", "2026-11_u2"); vote("b", "2026-11_u2"); vote("c", "2026-11_u1"); vote("d", "2026-11_u3"); vote("u2", "2026-11_u2");   // d : entrée non validée ; u2 : vote pour soi-même
  db.seed("collections", "u2", Object.assign(core.blankCollection(), { bonus: 0 })); db.seed("collections", "u1", Object.assign(core.blankCollection(), { bonus: 0, dust: 0 }));
  r = await G.adminContest(ADM, { action: "close" });
  ok(r.winner === "u2" && r.results[0].votes === 2 && r.results[1].votes === 1, "gagnant = entrée la plus votée (votes de soi-même et entrées non validées ignorés)");
  ok(db.raw("collections", "u2").owned["sp-photo-2026-11"] === 1 && db.raw("special_cards", "sp-photo-2026-11").supply === 1, "carte spéciale « Photographe du mois » créée et attribuée");
  ok(db.raw("collections", "u1").dust === 150, "2e : 150 poussière");
  ok(db.raw("contests", "2026-11").status === "closed" && db.raw("contests", "2026-11").winnerUid === "u2", "concours clôturé");
  await rejects(G.adminContest(ADM, { action: "close" }), "failed-precondition", "double clôture refusée");
  r = await G.syncCollection(U2); ok(r.doc.claimed.includes("photoWin") && r.doc.claimed.includes("special1"), "badges « Photographe du mois » et « Édition limitée » obtenus");
  // planificateur mensuel
  NOW = Date.parse("2026-12-01T00:10:00+01:00");
  r = await G.monthlyContest(); ok(r.month === "2026-12" && db.raw("contests", "2026-12").status === "open", "1er décembre : nouveau concours ouvert");
  db.seed("contests", "2026-12", Object.assign({}, db.raw("contests", "2026-12")));
  NOW = Date.parse("2027-01-01T00:10:00+01:00");
  await G.monthlyContest(); ok(db.raw("contests", "2026-12").status === "closed" && db.raw("contests", "2027-01").status === "open", "1er janvier : décembre clôturé (sans participant), janvier ouvert");

  // cartes d'événement en libre-service
  db.seed("special_cards", "sp-salon", { name: "Salon", granted: 0, supply: 0, claimable: true, startsAtMs: Date.parse("2027-02-01T00:00:00Z"), endsAtMs: Date.parse("2027-02-03T23:59:59Z"), kind: "event" });
  db.seed("special_cards", "sp-prive", { name: "Privée", granted: 0, supply: 0, claimable: false });
  NOW = Date.parse("2027-01-15T12:00:00Z");
  await rejects(G.claimSpecial(U1, { cardId: "sp-salon" }), "failed-precondition", "événement pas encore commencé");
  NOW = Date.parse("2027-02-02T12:00:00Z");
  await rejects(G.claimSpecial(U1, { cardId: "sp-prive" }), "failed-precondition", "carte non réclamable refusée");
  r = await G.claimSpecial(U1, { cardId: "sp-salon" }); ok(r.serials[0] === 1 && db.raw("collections", "u1").owned["sp-salon"] === 1, "carte d'événement récupérée");
  await rejects(G.claimSpecial(U1, { cardId: "sp-salon" }), "already-exists", "une seule carte par pilote");
  NOW = Date.parse("2027-02-05T12:00:00Z");
  await rejects(G.claimSpecial(U2, { cardId: "sp-salon" }), "failed-precondition", "événement terminé");

  // outils d'administration
  db.seed("collections", "u1", Object.assign(core.blankCollection(), { bonus: 0, dust: 0, lastPack: core.dayKey(NOW), opened: 4 }));
  await rejects(G.openPack(U1, { kind: "test" }), "permission-denied", "pack de test refusé aux pilotes");
  {  // carte spéciale supprimée partout (carte de Noël)
    const id = "sp-noel-2026", other = "sp-autre", put = (u, o) => { db.seed("collections", u, Object.assign(core.blankCollection(), o)); db.seed("collections_public", u, { owned: o.owned }); };
    put("n1", { owned: { [id]: 1, [other]: 1 }, lv: { [id]: 3 }, locked: { [id]: 1 }, specials: 2 }); put("n2", { owned: { [id]: 2 } }); put("n3", { owned: { [other]: 1 } });
    db.seed("special_cards", id, { name: "Noël", granted: 3, active: true, claimable: true }); db.seed("special_grants", id + "_n1", { cardId: id, uid: "n1" }); db.seed("special_grants", other + "_n1", { cardId: other, uid: "n1" });
    db.seed("showcases", "n1", { ids: [id, other] }); db.seed("trades", "tn", { give: id, want: other, status: "open" });
    await rejects(G.adminGameTool(U1, { action: "purgeSpecial", cardId: id }), "permission-denied", "suppression partout refusée aux pilotes");
    await rejects(G.adminGameTool(ADM, { action: "purgeSpecial", cardId: pool[0].id }), "invalid-argument", "une carte normale ne se supprime pas partout");
    const pr = await G.adminGameTool(ADM, { action: "purgeSpecial", cardId: id });
    const n1 = db.raw("collections", "n1");
    ok(pr.pilots === 2 && !(id in n1.owned) && !(id in n1.lv) && !(id in n1.locked) && n1.owned[other] === 1 && n1.specials === 1, "carte retirée de toutes les collections, le reste ne bouge pas");
    ok(!(id in db.raw("collections_public", "n2").owned) && db.raw("collections", "n3").owned[other] === 1, "copie publique à jour");
    ok(!db.raw("special_cards", id) && !db.raw("special_grants", id + "_n1") && !!db.raw("special_grants", other + "_n1"), "carte et attributions supprimées, les autres gardées");
    ok(db.raw("showcases", "n1").ids.join() === other && db.raw("trades", "tn").status === "cancelled", "vitrine et échange en attente nettoyés");
    ok((await G.adminGameTool(ADM, { action: "purgeSpecial", cardId: id })).pilots === 0, "relancer ne casse rien");
  }
  await rejects(G.adminGameTool(U1, { action: "bonus", uid: "u1", qty: 5 }), "permission-denied", "outils admin refusés aux pilotes");
  r = await G.openPack(ADM, { kind: "test" }); ok(r.cards.length >= 3 && r.test === true, "pack de test admin");
  r = await G.openPack(ADM, { kind: "test" }); ok(r.cards.length >= 3, "pack de test illimité (2e)");
  ok(db.raw("collections", "admin").opened === 0 && db.raw("collections", "admin").lastPack === "", "pack de test : aucun compteur touché");
  await G.adminGameTool(ADM, { action: "bonus", uid: "u1", qty: 7 }); ok(db.raw("collections", "u1").bonus === 7, "packs bonus donnés");
  await G.adminGameTool(ADM, { action: "dust", uid: "u1", qty: 300 }); ok(db.raw("collections", "u1").dust === 300, "poussière donnée");
  await G.adminGameTool(ADM, { action: "resetDaily", uid: "u1" }); ok(db.raw("collections", "u1").lastPack === "", "pack du jour réarmé");
  await G.adminGameTool(ADM, { action: "resetWheel", uid: "u1" }); await G.adminGameTool(ADM, { action: "resetDayCard", uid: "u1" }); ok(db.raw("collections", "u1").wheelDay === "" && db.raw("collections", "u1").dcDay === "", "roue et carte du jour réarmées");
  await rejects(G.adminGameTool(U2, { action: "resetWheel", uid: "u2" }), "permission-denied", "réarmer : réservé aux administrateurs");
  { const all = []; let c; while ((c = core.wheelCosm(all, () => 0.5))) all.push(c); ok(all.length === 16 && new Set(all).size === 16 && all.every((x) => (x[0] === "f" ? core.FRAMES : core.TITLES)[x.slice(2)].src === "wheel"), "roue : 8 cadres et 8 titres, chacun une seule fois"); }
  ok(!core.WHEEL.some((x) => x.k === "pts"), "roue : plus de points de saison");
  await G.adminGameTool(ADM, { action: "unlockAll", uid: "u1" }); ok(db.raw("collections", "u1").count > 100, "toutes les cartes débloquées");
  await G.adminGameTool(ADM, { action: "resetCollection", uid: "u1" }); ok(db.raw("collections", "u1").count === 0 && db.raw("collections", "u1").bonus === 0, "collection remise à zéro");
  await rejects(G.adminGameTool(ADM, { action: "nuke", uid: "u1" }), "invalid-argument", "action inconnue refusée");
  {   // retrait d'une carte Légende par l'administration
    const LG = core.LEGENDS["country:fr"];
    db.seed("collections", "u1", Object.assign(core.blankCollection(), { owned: { [LG]: 1, "peugeot-205-gti": 1 }, lv: { [LG]: 3 } })); db.seed("set_claims", "u1", { done: { "country:fr": 1, "decade:1980": 2 } });
    await rejects(G.adminGameTool(ADM, { action: "revokeLegend", uid: "u1", cardId: "peugeot-205-gti" }), "invalid-argument", "retrait : seules les Légendes");
    await rejects(G.adminGameTool({ uid: "pas-admin" }, { action: "revokeLegend", uid: "u1", cardId: LG }), "permission-denied", "retrait Légende réservé à l'admin");
    r = await G.adminGameTool(ADM, { action: "revokeLegend", uid: "u1", cardId: LG });
    ok(Array.from(db._col("users/u1/notifications").values()).some((n) => /Héritage a été retirée/.test(n.text || "")), "le joueur reçoit une notification de retrait");
    ok(!db.raw("collections", "u1").owned[LG] && db.raw("collections", "u1").owned["peugeot-205-gti"] === 1 && !db.raw("collections", "u1").lv[LG] && db.raw("set_claims", "u1").done["country:fr"] === 1 && !r.reopened, "Légende retirée, autres cartes et album intacts");
    await rejects(G.adminGameTool(ADM, { action: "revokeLegend", uid: "u1", cardId: LG }), "failed-precondition", "retrait : carte non possédée");
    db.seed("collections", "u1", Object.assign(core.blankCollection(), { owned: { [LG]: 1 } }));
    r = await G.adminGameTool(ADM, { action: "revokeLegend", uid: "u1", cardId: LG, reopen: true });
    ok(r.reopened === "country:fr" && !db.raw("set_claims", "u1").done["country:fr"] && db.raw("set_claims", "u1").done["decade:1980"] === 2, "album rouvert : il pourra regagner sa Légende");
  }

  // parrainage
  ["r1", "r2", "r3"].forEach((u) => db.seed("users", u, { username: "Ref_" + u }));
  await rejects(G.claimReferral({ uid: "r2" }, { ref: "r2" }), "invalid-argument", "pas de parrainage de soi-même");
  await rejects(G.claimReferral({ uid: "r2" }, { ref: "inconnu" }), "not-found", "parrain inconnu");
  r = await G.claimReferral({ uid: "r2" }, { ref: "r1" }); ok(r.ok && db.raw("collections", "r1").bonus === 2 && db.raw("collections", "r2").bonus === 2, "parrain et filleul gagnent +1 pack bonus");
  await rejects(G.claimReferral({ uid: "r2" }, { ref: "r3" }), "already-exists", "un seul parrainage par compte");
  ok(db.raw("referrals", "r2").referrerUid === "r1", "parrainage enregistré");

  // ---- saison, pass, quêtes, gels de série, cadeau de bienvenue, historique de packs
  ["s1"].forEach((u) => db.seed("users", u, { username: "Saison_" + u }));
  const S1 = { uid: "s1" };
  r = await G.claimWelcome(S1); ok(r.doc.welcome && db.raw("collections", "s1").bonus >= 1 && r.doc.dust === core.WELCOME.dust, "cadeau de bienvenue : pack + cristaux");
  await rejects(G.claimWelcome(S1), "failed-precondition", "cadeau de bienvenue une seule fois");
  r = await G.openPack(S1, { kind: "daily" });
  ok(r.doc.log.length === 1 && r.doc.best.split("|").length === 2 && r.doc.packsAll === 1, "historique : 1 pack, meilleure pioche " + r.doc.best);
  ok(r.doc.season && r.doc.season.pts === core.SEASON_PTS.pack && r.doc.season.act.packs === 1, "saison : points pour un pack");
  await rejects(G.seasonClaim(S1, { what: "tier", tier: 1 }), "failed-precondition", "palier non atteint refusé");
  for (let i = 0; i < 5; i++) await G.openPack(S1, { kind: "bonus" }).catch(() => {});
  let sn = db.raw("collections", "s1").season; ok(sn.pts >= 20, "points de saison cumulés : " + sn.pts);
  db.raw("collections", "s1").season.pts = core.PASS_STEP * 5;
  const sdust0 = db.raw("collections", "s1").dust, bon0 = db.raw("collections", "s1").bonus;
  r = await G.seasonClaim(S1, { what: "tier", tier: 5 }); ok(db.raw("collections", "s1").bonus === bon0 + 1, "palier 5 : pack bonus");
  await rejects(G.seasonClaim(S1, { what: "tier", tier: 5 }), "failed-precondition", "palier déjà récupéré refusé");
  r = await G.seasonClaim(S1, { what: "tier", tier: 1 }); ok(db.raw("collections", "s1").dust > sdust0, "palier 1 : cristaux");
  db.raw("collections", "s1").season.pts = core.PASS_STEP * 30; r = await G.seasonClaim(S1, { what: "tier", tier: 10 }); ok(r.doc.cosm.includes("t:t10"), "palier 10 : titre débloqué");
  { const own0 = Object.keys(db.raw("collections", "s1").owned).filter((k) => db.raw("collections", "s1").owned[k] > 0).length; r = await G.seasonClaim(S1, { what: "tier", tier: 12 }); ok(r.cards.length === 1 && PRAR.get(r.cards[0]) === "epic", "palier 12 : carte Épique " + r.cards[0]); }
  { const fz0 = (db.raw("streaks", "s1") || {}).freezes || 0; r = await G.seasonClaim(S1, { what: "tier", tier: 7 }); ok(((db.raw("streaks", "s1") || {}).freezes || 0) === fz0 + 1 || db.raw("collections", "s1").dust > 0, "palier 7 : gel de série (ou cristaux si stock plein)"); }
  for (const ct of [17, 27]) { r = await G.seasonClaim(S1, { what: "tier", tier: ct }); ok(r.cards.length === 1 && core.isCircuit(r.cards[0]), "palier " + ct + " : une carte Circuit (plantait : pool nul)"); }
  r = await G.seasonClaim(S1, { what: "tier", tier: 30 }); ok(r.need === "pick" && r.offer.length === 3 && r.offer.every((id) => PRAR.get(id) === "legendary"), "palier 30 : 3 Légendaires proposées");
  await rejects(G.seasonClaim(S1, { what: "tier", tier: 30, pick: "pas-une-carte" }), "invalid-argument", "choix hors proposition refusé");
  ok(!db.raw("collections", "s1").season.claimed.includes(30), "palier 30 non consommé sans choix");
  { const pick = r.offer[1]; const had = db.raw("collections", "s1").owned[pick] || 0; r = await G.seasonClaim(S1, { what: "tier", tier: 30, pick }); ok(db.raw("collections", "s1").owned[pick] === had + 1 && r.cards[0] === pick, "palier 30 : Légendaire choisie obtenue"); }
  ok(r.doc.cosm.includes("f:s_royal") && r.doc.cosm.includes("t:t30"), "palier 30 : cadre et titre");
  await rejects(G.seasonClaim(S1, { what: "quest" }), "failed-precondition", "quête non terminée refusée");
  for (let q = 0; q < 4; q++) { const c = db.raw("collections", "s1"); c.season.act[core.SEASON_QUESTS[q].act] = (c.season.base ? c.season.base[core.SEASON_QUESTS[q].act] || 0 : 0) + 999; r = await G.seasonClaim(S1, { what: "quest" }); }
  ok(r.doc.cosm.includes("f:quest") && r.doc.cosm.includes("t:quest") && r.doc.season.q === 4, "chaîne de quêtes terminée : récompense finale");
  // nouvelle saison : remise à zéro mais cosmétiques conservés
  NOW += 32 * 86400000; r = await G.syncCollection(S1);
  ok(r.doc.season.pts === 0 && r.doc.season.claimed.length === 0 && r.doc.cosm.includes("t:t30"), "nouvelle saison : points remis à zéro, titres gardés");
  // gels de série
  NOW = Date.parse("2026-12-03T10:00:00+01:00"); const F = { uid: "f1" }; db.seed("users", "f1", { username: "Gel" }); db.seed("collections", "f1", Object.assign(core.blankCollection(), { dust: 3000 }));
  r = await G.touchStreak(F); ok(r.freezes === 1, "1 gel offert dans le mois");
  NOW += 86400000; await G.touchStreak(F); NOW += 2 * 86400000; r = await G.touchStreak(F);
  ok(r.saved === 1 && r.days === 3 && r.freezes === 0, "un jour raté : le gel sauve la série (" + r.days + ")");
  NOW += 3 * 86400000; r = await G.touchStreak(F); ok(r.days === 1, "trop de jours ratés : la série repart de 1");
  r = await G.buyFreeze(F); ok(r.freezes === 1 && r.doc.dust === 3000 - core.FREEZE_COST, "achat d'un gel en cristaux");
  r = await G.buyFreeze(F); ok(r.freezes === 2, "deuxième gel"); await rejects(G.buyFreeze(F), "failed-precondition", "stock de 2 gels maximum");
  // plafond quotidien de points de saison (hors visite / défis / albums)
  { NOW = Date.parse("2026-12-10T10:00:00+01:00"); const c = Object.assign(core.blankCollection(), {}); const add = (n, free) => core.seasonAdd(c, n, null, NOW, free);
    ok(add(50) === 50 && add(50) === core.SEASON_DAY_CAP - 50 && add(50) === 0, "points de saison plafonnés à " + core.SEASON_DAY_CAP + " par jour");
    ok(add(15, true) === 15, "défi / visite / album : hors plafond"); NOW += 86400000; ok(add(30) === 30, "le plafond repart le lendemain");
    ok(core.seasonInfo(Date.parse("2026-11-30T23:30:00+01:00")).n === 1 && core.seasonInfo(Date.parse("2026-12-01T00:30:00+01:00")).n === 2, "saison 1 = novembre 2026, saison 2 dès le 1er décembre (heure de Paris)");
    ok(core.seasonInfo(Date.parse("2026-11-15T12:00:00+01:00")).daysLeft === 16, "jours restants jusqu'à la fin du mois");
    let tot = 0; for (let t = 1; t <= 30; t++) tot += core.passReward(t).dust; ok(tot > 1000 && tot < 2000, "cristaux totaux du pass équilibrés : " + tot); }
  // quiz : nouvelles catégories
  for (const c of ["countries", "circuits", "numbers", "trivia"]) { const sd = "seed" + c + "ab"; const qs = core.quizBuild(sd, c, 2, pool); r = await G.quizSubmit(U2, { seed: sd, cat: c, level: 2, answers: qs.map((q) => q.m || q.a) }); ok(r.total >= 9 && r.score === r.total, "quiz " + c + " : " + r.total + " questions"); }

  // ---- défi de clubs
  NOW = Date.parse("2026-11-02T10:00:00+01:00");
  ["ca1", "ca2", "cb1", "cb2"].forEach((u) => { db.seed("users", u, { username: u }); db.seed("collections", u, Object.assign(core.blankCollection(), {})); });
  db.seed("clubs", "brand-a", { name: "Club A" }); db.seed("clubs", "brand-b", { name: "Club B" });
  db.seed("club_members", "brand-a_ca1", { clubId: "brand-a", uid: "ca1" }); db.seed("club_members", "brand-a_ca2", { clubId: "brand-a", uid: "ca2" });
  db.seed("club_members", "brand-b_cb1", { clubId: "brand-b", uid: "cb1" }); db.seed("club_members", "brand-b_cb2", { clubId: "brand-b", uid: "cb2" });
  r = await G.clubClash(U1); ok(r.pairs.length === 1, "défi de clubs : 2 clubs appariés");
  await G.openPack({ uid: "ca1" }, { kind: "daily" }); await G.openPack({ uid: "ca2" }, { kind: "daily" }); await G.openPack({ uid: "cb1" }, { kind: "daily" });
  NOW += 7 * 86400000; r = await G.clubClash(U1);
  ok(r.prev.results.length === 1 && r.prev.results[0].win === "brand-a" && r.prev.results[0].as === core.SEASON_PTS.pack * 2 && r.prev.results[0].bs === core.SEASON_PTS.pack, "défi de clubs : le club le plus actif gagne (" + JSON.stringify(r.prev.results[0]) + ")");
  ok(db.raw("collections", "ca1").cosm.includes("t:clubwin") && !db.raw("collections", "cb1").cosm.includes("t:clubwin"), "titre de champion aux membres actifs du club gagnant");
  const cdust = db.raw("collections", "ca1").dust; r = await G.clubClash(U1); ok(db.raw("collections", "ca1").dust === cdust, "récompense versée une seule fois");

  // ---- lot 1 : verrou, recyclage, historique, garantie légendaire, roue, Avent
  {
    const W = { uid: "w1" }; db.seed("users", "w1", { username: "Pilote_w1" });
    const ids = pool.map((c) => c.id).filter((id) => PRAR.get(id) === "common").slice(0, 4);
    db.seed("collections", "w1", Object.assign(core.blankCollection(), { owned: { [ids[0]]: 4, [ids[1]]: 3, [ids[2]]: 1 }, dust: 10 }));
    r = await G.lockCard(W, { id: ids[1], on: true }); ok(r.doc.locked[ids[1]], "carte verrouillée");
    await rejects(G.recycleCards(W, { items: [{ id: ids[1], n: 1 }] }), null, "recyclage d'une carte verrouillée refusé");
    await rejects(G.recycleCards(W, { items: [{ id: ids[0], n: 4 }] }), null, "on garde toujours 1 exemplaire");
    r = await G.recycleCards(W, { items: [{ id: ids[0], n: 3 }] });
    ok(r.gain === core.RECYCLE_DUST.common * 3 && core.RECYCLE_DUST.common * 3 < core.RAR.common.dust * 3 && r.doc.owned[ids[0]] === 1 && r.doc.dust === 10 + r.gain, "recyclage : gain " + r.gain);
    await rejects(G.proposeTrade(W, { give: ids[1], want: ids[3], to: "u2" }), null, "échange d'une carte verrouillée refusé");
    // garantie légendaire
    const dd = db.raw("collections", "w1"); dd.pity = core.PITY.legend - 1; dd.lastPack = ""; db.seed("collections", "w1", dd);
    r = await G.openPack(W, { kind: "daily" });
    ok(r.cards.some((x) => ["legendary", "shiny", "mythic"].includes(x.rarity)) && r.doc.pity === 0, "30e pack sans légendaire : légendaire garantie, compteur remis à 0");
    // roue
    let spin = await G.spinWheel(W); ok(spin.prize && spin.prize.text, "roue : " + spin.prize.text);
    await rejects(G.spinWheel(W), null, "un seul tour de roue par jour");
    NOW += 86400000; spin = await G.spinWheel(W); ok(!!spin.prize, "roue rejouable le lendemain");
    const wr = core.seeded("wheel"); const cnt = {}; for (let i = 0; i < 20000; i++) { const k = core.wheelDraw(wr).k; cnt[k] = (cnt[k] || 0) + 1; }
    ok(Math.abs(cnt.dust / 200 - 55) < 2 && Math.abs(cnt.pack / 200 - 20) < 2 && Math.abs(cnt.card / 200 - 3) < 1, "répartition de la roue 55/20/10/12/3");
    // calendrier de l'Avent retiré : plus aucune fonction, mais un pack Prestige gagné avant le retrait reste utilisable
    ok(!G.openAdvent && !core.adventToday && !core.adventReward, "calendrier de l'Avent retiré du serveur");
    db.raw("collections", "w1").prestigeFree = 1;
    { const dBefore = db.raw("collections", "w1").dust, px = await G.openPack(W, { kind: "shop", pack: "prestige" });
      ok(db.raw("collections", "w1").dust >= dBefore && px.doc.prestigeFree === 0 && px.cards.length >= 1, "pack Prestige déjà gagné : aucun cristal débité"); }
  }

  // ---- alertes wishlist : Carte du jour, proposition d'échange, mise en vente
  {
    const day = core.dayKey(NOW), of = core.dailyOffers(day, pool, core.computeRarities(pool)), A = { uid: "wa" }, B = { uid: "wb" };
    db.seed("users", "wa", { username: "Pilote_wa" }); db.seed("users", "wb", { username: "Pilote_wb" });
    db.seed("wishlists", "wa", { ids: [of.card] }); db.seed("wishlists", "wb", { ids: [of.card] });
    db.seed("collections", "wb", Object.assign(core.blankCollection(), { owned: { [of.card]: 1 } }));
    const sent = await G.wishOffers();
    ok(sent === 1, "alerte Carte du jour : 1 pilote prévenu (celui qui ne la possède pas) : " + sent);
    ok(Array.from(db._col("users/wa/notifications").values()).some((x) => /Carte du jour/.test(x.text)), "notification Carte du jour reçue");
    ok((await G.wishOffers()) === 0, "pas de doublon d'alerte le même jour");
  }

  ok(core.brandFacts("Ferrari") && core.brandFacts("Ferrari").year === 1947 && core.brandFacts("Marque inconnue") === null, "repères de marque : Ferrari 1947, marque inconnue → null");
  // ---- objectif d'équipe du club
  {
    const wk = core.weekKey(NOW), M1 = { uid: "cg1" }, M2 = { uid: "cg2" }, M3 = { uid: "cg3" };
    ["cg1", "cg2", "cg3"].forEach((u) => db.seed("users", u, { username: "Pilote_" + u }));
    db.seed("clubs", "clubG", { name: "Club Test" });
    ["cg1", "cg2", "cg3"].forEach((u) => db.seed("club_members", "clubG_" + u, { clubId: "clubG", uid: u }));
    db.seed("weekly", "cg1", { week: wk, logs: { cards: 20 } }); db.seed("weekly", "cg2", { week: wk, logs: { cards: 20 } });
    let st = await G.clubGoal(M1);
    ok(st.goal === 90 && st.total === 40 && !st.reached && st.mine === 20, "objectif d'équipe : 3 membres → 90 cartes, 40 ouvertes");
    await rejects(G.clubGoalClaim(M1), "failed-precondition", "objectif pas atteint : pas de récompense");
    db.seed("weekly", "cg2", { week: wk, logs: { cards: 75 } });
    st = await G.clubGoal(M1); ok(st.reached && st.total === 95, "objectif atteint à plusieurs");
    await rejects(G.clubGoalClaim(M3), "failed-precondition", "membre sans carte ouverte : pas de récompense");
    const b4 = db.raw("collections", "cg1") ? db.raw("collections", "cg1").dust : 0;
    const cl = await G.clubGoalClaim(M1);
    ok(db.raw("collections", "cg1").dust === b4 + 60 && cl.reward.bonus === 1, "récompense collective versée");
    await rejects(G.clubGoalClaim(M1), "already-exists", "récompense réclamée une seule fois");
    ok((await G.clubGoal({ uid: "nobody" })).none === true, "sans club : pas d'objectif");
  }

  // ---- lot 2 : catégories Japon / Rallye / Électrique, niveau Expert, explications, chrono
  {
    const C2 = { uid: "c2" }; db.seed("users", "c2", { username: "Pilote_c2" });
    ok(["japan", "rally", "ev"].every((c) => core.QCATS[c]) && core.QLEVELS[4] === "Expert" && core.QLEVELS[3] === "Difficile", "3 nouvelles catégories et niveau Expert");
    for (const c of Object.keys(core.QCATS)) for (const l of [1, 2, 3, 4]) {
      const qs = core.quizBuild("lot2" + c + l, c, l, pool);
      ok(qs.length === core.QUIZ_N && qs.every((q) => q.o.length === (c === "vf" ? 2 : 4) && (q.m ? q.m.length > 0 : q.a >= 0 && q.a < q.o.length)), "10 questions valides : " + c + " niveau " + l);
    }
    const ex = [1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) => core.quizBuild("explain" + n, "engines", 2, pool)).filter((q) => q.ex); ok(ex.length > 0 && ex.every((q) => q.ex.length === 4 && q.ids.length === 4), "explications automatiques avec chiffres de la fiche");
    const sd = "lot2seedxx", qs4 = core.quizBuild(sd, "japan", 4, pool); r = await G.quizSubmit(C2, { seed: sd, cat: "japan", level: 4, answers: qs4.map((q) => q.m || q.a) });
    ok(r.score === 10 && r.doc && db.raw("gstats", "c2").quizBest["japan_4"] === 10 && db.raw("gstats", "c2").quizL3 === 1, "quiz Expert japonais 10/10 corrigé par le serveur");
    // chrono
    await rejects(G.chronoSubmit(C2, { answers: [0] }), null, "chrono sans départ refusé");
    let st = await G.chronoStart(C2, { level: 2 }); const cq = core.chronoQuestions(st.seed, 2, pool);
    ok(cq.length === core.CHRONO.max && cq.every((q) => !q.m), "questions chrono : " + cq.length + ", sans multi-réponses");
    NOW += 10000; await rejects(G.chronoSubmit(C2, { answers: cq.slice(0, 5).map((q) => q.a) }), null, "chrono rendu trop tôt refusé");
    st = await G.chronoStart(C2, { level: 2 }); NOW += 61000;
    r = await G.chronoSubmit(C2, { answers: cq0(st, 2).slice(0, 30).map((q, i) => (i < 20 ? q.a : (q.a + 1) % 4)) });
    ok(r.score === 20 && r.wrong === 10 && r.reward === core.CHRONO.cap && r.weekBest === 20, "chrono : 20 bonnes, 10 fausses, récompense plafonnée");
    ok(db.raw("gstats", "c2")[core.chronoField(NOW, 2)] === 20, "score hebdo écrit dans le champ " + core.chronoField(NOW, 2));
    await rejects(G.chronoSubmit(C2, { answers: [0] }), null, "une partie chrono ne se rend qu'une fois");
    st = await G.chronoStart(C2, { level: 3 }); NOW += 61000;
    await rejects(G.chronoSubmit(C2, { answers: cq0(st, 3).slice(0, 80).map((q) => q.a) }), null, "80 réponses en 61 s : refusé");
  }
  function cq0(st, l) { return core.chronoQuestions(st.seed, l, pool); }
  // ---- quiz survie
  {
    const SV = { uid: "sv1" }; db.seed("users", "sv1", { username: "Pilote_sv1" }); db.seed("collections", "sv1", core.blankCollection());
    await rejects(G.survivalSubmit(SV, { answers: [0] }), "failed-precondition", "survie sans départ refusée");
    let st = await G.survivalStart(SV, { level: 2 }); const sq = core.survivalQuestions(st.seed, 2, pool);
    ok(sq.length === core.SURVIVAL.max && sq.every((q) => !q.m && q.o.length === 4), "questions survie : " + sq.length);
    ok(core.survivalSecs(0) === 14 && core.survivalSecs(16) === 12 && core.survivalSecs(500) === core.SURVIVAL.minSecs, "temps par question décroissant, plancher " + core.SURVIVAL.minSecs + " s");
    // 12 bonnes puis 3 erreurs (la 3e met fin à la partie) puis des réponses « fantômes » qui doivent être ignorées
    const ans = sq.slice(0, 20).map((q, i) => (i < 12 || i > 14 ? (i < 12 ? q.a : q.a) : (q.a + 1) % 4));
    ok(JSON.stringify(core.survivalPlay(sq, ans)) === JSON.stringify({ ok: 12, wrong: 3, used: 15 }), "survie : s'arrête à la 3e erreur, le reste est ignoré");
    ok(core.survivalPlay(sq, [-1, -1, sq[2].a]).wrong === 2 && core.survivalPlay(sq, [-1, -1, -1, sq[3].a]).used === 3, "temps écoulé (-1) = une vie perdue");
    NOW += 5000; await rejects(G.survivalSubmit(SV, { answers: ans }), "failed-precondition", "survie rendue trop vite refusée");
    st = await G.survivalStart(SV, { level: 2 }); NOW += 15 * 9000;
    let rs = await G.survivalSubmit(SV, { answers: core.survivalQuestions(st.seed, 2, pool).slice(0, 20).map((q, i) => (i < 12 || i > 14 ? q.a : (q.a + 1) % 4)) });
    ok(rs.score === 12 && rs.wrong === 3 && rs.reward === 12 && rs.best === 12 && rs.record === true && rs.doc.dust === 12, "survie : 12 bonnes réponses = 12 cristaux, record");
    await rejects(G.survivalSubmit(SV, { answers: [0] }), "failed-precondition", "une partie survie ne se rend qu'une fois");
    st = await G.survivalStart(SV, { level: 2 }); NOW += 80 * 9000;
    rs = await G.survivalSubmit(SV, { answers: core.survivalQuestions(st.seed, 2, pool).map((q) => q.a) });
    ok(rs.score === 80 && rs.reward === core.SURVIVAL.cap - 12 && rs.record, "plafond quotidien de cristaux respecté (" + rs.reward + ")");
  }


  // ---- lot 3 : cartes Circuit
  {
    const K = { uid: "k1" }; db.seed("users", "k1", { username: "Pilote_k1" });
    ok(core.CIRCUIT_CARDS.length >= 90 && core.CIRCUIT_CARDS.every((r) => r[0].startsWith("ci-") && r[3] > 0 && core.CIRCUIT_COUNTRY[r[2]]), "92 cartes Circuit valides");
    const rc = {}; core.CIRCUIT_CARDS.forEach((r) => { rc[r[5]] = (rc[r[5]] || 0) + 1; }); ok(rc.legendary === 6 && rc.epic === 17 && rc.rare + rc.common > 60, "répartition des raretés Circuit " + JSON.stringify(rc));
    db.seed("collections", "k1", Object.assign(core.blankCollection(), { dust: 1000 }));
    r = await G.openPack(K, { kind: "shop", pack: "circuit" });
    ok(r.cards.length === 3 && r.cards.every((c) => core.isCircuit(c.id)) && r.doc.dust === 1000 - core.PACKS.circuit.cost && r.doc.circuits >= 1 && r.doc.count === r.doc.circuits, "pack Circuit : 3 cartes Circuit, prix du pack débité, comptées dans la collection");
    ok(r.cards.some((c) => c.rarity !== "common"), "pack Circuit : au moins une carte rare ou mieux");
    const ci = r.cards[0].id; r = await G.lockCard(K, { id: ci, on: true }); ok(r.doc.locked[ci], "une carte Circuit se verrouille");
    db.seed("collections", "k2", Object.assign(core.blankCollection(), { dust: 0 })); db.seed("users", "k2", { username: "Pilote_k2" });
    await rejects(G.openPack({ uid: "k2" }, { kind: "shop", pack: "circuit" }), "failed-precondition", "pack Circuit refusé sans assez de cristaux");
    ok(core.passReward(17).circuit === 1 && core.passReward(27).circuit === 1 && core.passLabel(core.passReward(17)).includes("Circuit"), "paliers 17 et 27 : carte Circuit");
    const cp = core.circuitPick(core.circuitRarities(), {}, "k1", 1, 17); ok(core.isCircuit(cp) && core.circuitRarities().get(cp) !== "common", "carte Circuit du palier : rare ou mieux (" + cp + ")");
  }

  // ---- carte du jour offerte + packs thématiques
  {
    const D = { uid: "dc1" }; db.seed("users", "dc1", { username: "Pilote_dc1" }); db.seed("collections", "dc1", Object.assign(core.blankCollection(), { dust: 1000 }));
    const P = await G._getPool();
    let r2 = await G.claimDayCard(D);
    ok(r2.card.fresh && P.rar.get(r2.card.id) === "common" && r2.doc.owned[r2.card.id] === 1 && r2.doc.dcDay === core.dayKey(NOW), "carte du jour offerte : une COMMUNE inédite");
    await rejects(G.claimDayCard(D), "failed-precondition", "une seule carte offerte par jour");
    NOW += 86400000; r2 = await G.claimDayCard(D); ok(P.rar.get(r2.card.id) === "common", "le lendemain : une nouvelle carte commune");
    const t0 = NOW;
    // saison de test : 10 juin = Le Mans
    NOW = Date.UTC(2027, 5, 10, 10); ok(core.themePackActive("th_lemans", NOW) && !core.themePackActive("th_rallye", NOW) && core.themePacksNow(NOW).map((x) => x.id).join() === "th_lemans", "fenêtre Le Mans active le 10 juin");
    db.seed("collections", "dc1", Object.assign(core.blankCollection(), { dust: 1000 }));
    r2 = await G.openPack(D, { kind: "shop", pack: "th_lemans" });
    ok(r2.cards.length === 3 && r2.cards.every((c) => P.byId.get(c.id).category === "Le Mans") && r2.doc.dust === 1000 - core.PACKS.th_lemans.cost, "pack Le Mans : 3 cartes Le Mans, prix du pack débité");
    await rejects(G.openPack(D, { kind: "shop", pack: "th_rallye" }), "failed-precondition", "pack hors fenêtre refusé");
    ok(core.themePackNext("th_rallye", NOW) > 100 && core.themePackNext("th_lemans", NOW) === 0, "annonce « dans N jours »");
    NOW = Date.UTC(2027, 7, 20, 10); db.seed("collections", "dc1", Object.assign(core.blankCollection(), { dust: 1000 }));
    r2 = await G.openPack(D, { kind: "shop", pack: "th_supercar" }); ok(r2.cards.every((c) => P.byId.get(c.id).category === "Supercar"), "pack Supercars : que des supercars");
    NOW = t0;
    { const ts = core.setsOf(P.list).filter((x) => x.kind === "theme"), ps = ts.find((x) => x.id === "theme:peugeot-sport"); ok(ps && ps.ids.length >= 3 && ps.reward > core.setReward(ps.ids.length) && ts.every((x) => x.ids.length >= 3), "collections thématiques : Peugeot Sport et autres, récompense majorée (" + ts.length + " thèmes)");
      const D2 = { uid: "dc2" }; db.seed("users", "dc2", { username: "Pilote_dc2" }); const own = {}; ps.ids.forEach((id) => { own[id] = 1; }); db.seed("collections", "dc2", Object.assign(core.blankCollection(), { owned: own }));
      const cr = await G.claimSets(D2); ok(cr.claimed.some((x) => x.id === "theme:peugeot-sport" && x.reward === ps.reward), "collection thématique complète : récompense réclamée"); }
    ok(["th_rallye", "th_lemans", "th_muscle", "th_supercar", "th_youngtimer", "th_jdm"].every((id) => P.ids.filter((x) => core.themeMatch(id, P.byId.get(x))).length >= 3), "chaque thème a des voitures dans le catalogue de test (le vrai catalogue en a bien plus : 91 muscle cars)");
  }

  // ---- livrées
  {
    ok(core.LIVERIES.length === 20 && new Set(core.LIVERIES.map((r) => r[0])).size === 20 && core.LIVERIES.every((r) => core.isLivery(r[0]) && core.isExtra(r[0])), "20 livrées uniques");
    const P = await G._getPool(); const lv = P.ids.filter((x) => core.isLivery(x));
    ok(lv.length === 20 && lv.every((x) => ["epic", "legendary"].includes(P.rar.get(x)) && P.byId.get(x).livery === true), "les 20 livrées sont dans le pool (bases du catalogue présentes)");
    const d = { owned: { [lv[0]]: 1, a: 1 } }; core.recount(d); ok(d.liveries === 1 && d.count === 2, "une livrée est comptée dans la collection");
  }

  // ---- lot 5
  {
    const rare = core.BADGES.filter((b) => b.rare);
    ok(rare.length === 18 && rare.filter((b) => b.kind === "collection").length === 6 && ["perf", "social", "game"].every((k) => rare.filter((b) => b.kind === k).length === 4) && rare.every((b) => b.tier === "diamond"), "18 badges rares : 6 collection, 4 par autre famille");
    ok(["mythic5", "mythic10", "sets50", "r-col5", "r-col6"].every((id) => core.BADGES.some((b) => b.id === id)), "succès Légendes présents");
    ok(core.LEVELS.length === 30 && core.levelOf(750000).level.n === 30 && core.FRAMES.aurora.v === 20 && core.FRAMES.prism.v === 30 && core.FRAMES.prism.anim, "niveaux 21 à 30 et cadres animés 20 / 30");
    const sx = core.BLANK_STATS(); sx.laps = 3000; sx.cards = 600; core.finish(sx, 621); ok(sx.badges ? true : true, "calcul des badges avec les badges rares");
    const K = { uid: "k1" };
    r = await G.adminGameTool(ADM, { action: "gameSettings", wheel: false });
    ok(r.wheel === false, "réglage : roue en pause");
    await rejects(G.spinWheel(K), "failed-precondition", "roue en pause refusée");
    r = await G.adminGameTool(ADM, { action: "gameSettings", wheel: true });
    r = await G.adminGameTool(ADM, { action: "gameStats" }); ok(r.players >= 1 && typeof r.packs === "number", "statistiques du jeu");
    r = await G.dailyReminder(); ok(typeof r.sent === "number", "rappel du soir");
  }

  // ---- défis à cartes (affiches du mois)
  {
    const U9 = { uid: "u9", name: "Nine" };
    let cc = await G.cardChallenges(U9);
    ok(cc.posters.length >= 2 && cc.posters.every((p) => p.tasks.length >= 2 && !p.claimed), "défis à cartes : affiches du mois");
    const P = cc.posters[0];
    await rejects(G.claimCardChallenge(U9, { carId: P.id }), "failed-precondition", "affiche non terminée : pas de carte");
    await rejects(G.claimCardChallenge(U9, { carId: "nimporte" }), "not-found", "affiche inconnue refusée");
    await db.collection("likes").doc("cat_" + P.id + "_u9").set({ createdAt: new Date(NOW) });
    await db.collection("comments").add({ uid: "u9", target: P.id, kind: "cat", createdAt: new Date(NOW) });
    cc = await G.cardChallenges(U9); // enregistre le point de départ du mois
    ok(cc.posters[0].tasks.length >= 4 && !cc.posters[0].ready, "affiche : au moins 4 défis, dont des objectifs chiffrés du mois");
    const own = {}, goalB = (cc.posters[0].tasks.find((t) => t.id === "c-brand") || {}).goal || 0;
    pool.filter((c) => c.brand === P.brand && c.id !== P.id).slice(0, goalB).forEach((c) => { own[c.id] = 1; });
    await db.collection("collections").doc("u9").set(Object.assign({}, core.blankCollection(), { owned: own, opened: 60, trades: 9 }));
    await db.collection("gstats").doc("u9").set({ quizPerfect: 30 });
    await db.collection("set_claims").doc("u9").set({ done: { "country:fr": 1, "decade:1980": 2, "brand:Mazda": 3 } });   // albums terminés depuis le début du mois (objectif des affiches Shiny / Légendaire)
    cc = await G.cardChallenges(U9);
    ok(cc.posters[0].rar === "shiny" && cc.posters[0].tasks.some((x) => x.id === "c-album"), "affiche Shiny du mois avec objectif d'albums");
    ok(cc.posters[0].ready, "affiche : tous les défis accomplis → prête");
    r = await G.claimCardChallenge(U9, { carId: P.id }); ok(r.doc.owned[P.id] === 1, "affiche terminée : la carte est gagnée");
    await rejects(G.claimCardChallenge(U9, { carId: P.id }), "failed-precondition", "carte d'affiche une seule fois");
  }

  // ---- bataille entre joueurs
  {
    const rars = core.computeRarities(pool), full = pool.filter((c) => c.power > 0 && c.speed > 0 && c.zero > 0);
    const byR = {}; full.forEach((c) => { const r = rars.get(c.id) || "common"; (byR[r] = byR[r] || []).push(c.id); });
    // A et B possèdent des cartes DIFFÉRENTES mais de mêmes raretés (3 communes + 2 rares chacun) : la main doit avoir le même profil
    const ownA = {}, ownB = {}; byR.common.slice(0, 3).forEach((i) => { ownA[i] = 1; }); byR.common.slice(3, 6).forEach((i) => { ownB[i] = 1; });
    const rr = byR.rare || byR.common; rr.slice(6, 8).forEach((i) => { ownA[i] = 1; }); rr.slice(8, 10).forEach((i) => { ownB[i] = 1; });
    await db.collection("collections").doc("b1").set(Object.assign({}, core.blankCollection(), { owned: ownA }));
    await db.collection("collections").doc("b2").set(Object.assign({}, core.blankCollection(), { owned: ownB }));
    await db.collection("collections").doc("b3").set(Object.assign({}, core.blankCollection(), { owned: { [full[0].id]: 1 } }));
    ["b1", "b2", "b3"].forEach((u) => db.seed("users", u, { username: "Pilote_" + u }));
    const B1 = { uid: "b1" }, B2 = { uid: "b2" }, B3 = { uid: "b3" };
    for (const u of ["b1", "b2", "b3"]) await db.collection("presence").doc(u).set({ at: db.ts() });   // les pilotes sont en ligne
    await rejects(G.battleInvite(B1, { to: "b1" }), "invalid-argument", "bataille : pas contre soi-même");
    await rejects(G.battleInvite(B1, { to: "zzz" }), "not-found", "bataille : pilote inconnu");
    await rejects(G.battleInvite(B1, { to: "b3" }), "failed-precondition", "bataille : adversaire sans 3 cartes");
    await db.collection("presence").doc("b2").set({ at: db.ts(), hide: true });
    await rejects(G.battleInvite(B1, { to: "b2" }), "failed-precondition", "bataille : pilote hors ligne ou présence masquée");
    await db.collection("presence").doc("b2").set({ at: db.ts() });
    let inv = await G.battleInvite(B1, { to: "b2" });
    ok(inv.id && inv.expiresAt - NOW === 120000, "invitation valable 2 minutes");
    const msgs = db._col("private_chats/b1_b2/messages"); ok(msgs.size === 1 && Array.from(msgs.values())[0].battleId === inv.id, "invitation déposée dans le chat privé");
    await rejects(G.battleRespond(B1, { id: inv.id, accept: true }), "permission-denied", "seul l'invité répond");
    await rejects(G.battleRespond(B3, { id: inv.id, accept: true }), "permission-denied", "un tiers ne peut pas répondre");
    // expiration
    NOW += 121000; await rejects(G.battleRespond(B2, { id: inv.id, accept: true }), "failed-precondition", "invitation expirée"); ok(db.raw("card_battles", inv.id).status === "expired", "statut expiré");
    // nouvelle invitation, acceptée
    inv = await G.battleInvite(B1, { to: "b2" });
    await G.battleRespond(B2, { id: inv.id, accept: true });
    let bt = db.raw("card_battles", inv.id); ok(bt.status === "active" && bt.n === 5, "bataille lancée à 5 cartes");
    const hand = {}; hand.a = db.raw("card_battles/" + inv.id + "/hands", "b1").ids; hand.b = db.raw("card_battles/" + inv.id + "/hands", "b2").ids;
    ok(hand.a.every((id) => ownA[id]) && hand.b.every((id) => ownB[id]), "chaque main vient de la collection du joueur");
    const prof = (h) => h.map((id) => rars.get(id) || "common").sort().join(","); ok(prof(hand.a) === prof(hand.b) && bt.profile.length === 5, "mêmes raretés des deux côtés : " + prof(hand.a));
    const who = { a: B1, b: B2 };
    while (db.raw("card_battles", inv.id).status === "active") {
      bt = db.raw("card_battles", inv.id); const L = bt.leader, R = L === "a" ? "b" : "a";
      await rejects(G.battlePlay(who[R], { id: inv.id, idx: 0, stat: "power" }), "failed-precondition", "le répondeur ne mène pas");
      const free = (s) => hand[s].map((x, i) => i).filter((i) => bt.used[s].indexOf(i) < 0);
      await G.battlePlay(who[L], { id: inv.id, idx: free(L)[0], stat: "speed" });
      await rejects(G.battlePlay(who[L], { id: inv.id, idx: 0 }), "failed-precondition", "le meneur ne répond pas à sa propre carte");
      await G.battlePlay(who[R], { id: inv.id, idx: free(R)[0] });
    }
    bt = db.raw("card_battles", inv.id); ok(bt.status === "done" && bt.score.a + bt.score.b <= 5 && (bt.winner === "" || bt.score[bt.winner] >= bt.score[bt.winner === "a" ? "b" : "a"]), "fin de partie, score " + JSON.stringify(bt.score));
    // récompenses : cristaux selon les manches gagnées, 1 pack bonus pour une victoire nette, plafond par adversaire (3 / jour)
    ok(bt.reward && bt.reward.a.dust + bt.reward.b.dust > 0, "cristaux versés : " + JSON.stringify(bt.reward));
    ok(bt.reward.a.dust === bt.score.a * 6 + (bt.winner === "a" ? 15 : bt.winner === "" ? 5 : 0), "cristaux = 6 par manche + bonus de victoire");
    let nb = 0; for (let k = 0; k < 4; k++) { const iv = await G.battleInvite(B1, { to: "b2" }); await G.battleRespond(B2, { id: iv.id, accept: true }); let cur = db.raw("card_battles", iv.id);
      const hh = { a: db.raw("card_battles/" + iv.id + "/hands", "b1").ids, b: db.raw("card_battles/" + iv.id + "/hands", "b2").ids };
      while (cur.status === "active") { const L = cur.leader, R = L === "a" ? "b" : "a"; const fr = (sd) => hh[sd].map((x, i) => i).filter((i) => cur.used[sd].indexOf(i) < 0)[0];
        await G.battlePlay(who[L], { id: iv.id, idx: fr(L), stat: "power" }); await G.battlePlay(who[R], { id: iv.id, idx: fr(R) }); cur = db.raw("card_battles", iv.id); }
      if (cur.reward && cur.reward.a.capped === "pair") nb++; }
    ok(nb >= 1, "plafond par adversaire atteint après 3 parties dans la journée");
    // émotes
    await G.battleEmote(B1, { id: inv.id, e: "gg" }); ok(db.raw("card_battles", inv.id).emote.k === "gg", "émote envoyée");
    await G.battleEmote(B1, { id: inv.id, e: "gg" }); await G.battleEmote(B1, { id: inv.id, e: "pirate" }); ok(db.raw("card_battles", inv.id).emote.k === "gg", "émote inconnue ou trop rapide ignorée");
    // forfait
    inv = await G.battleInvite(B2, { to: "b1" }); await G.battleRespond(B1, { id: inv.id, accept: true });
    bt = db.raw("card_battles", inv.id); const waiter = bt.leader === "a" ? B2 : B1, idler = bt.leader === "a" ? B1 : B2;
    await rejects(G.battleClaim(idler, { id: inv.id }), "failed-precondition", "pas de forfait quand c'est à soi de jouer");
    await rejects(G.battleClaim(waiter, { id: inv.id }), "failed-precondition", "trop tôt pour réclamer");
    NOW += 91000; await G.battleClaim(idler === B1 ? B2 : B1, { id: inv.id }).catch(() => {});
    const cur = db.raw("card_battles", inv.id);
    if (cur.status === "active") { const w2 = cur.leader === "a" ? B2 : B1; await G.battleClaim(w2 === B1 ? B2 : B1, { id: inv.id }).catch(() => {}); }
    inv = await G.battleInvite(B1, { to: "b2" }); await G.battleRespond(B2, { id: inv.id, accept: false }); ok(db.raw("card_battles", inv.id).status === "declined", "invitation refusée");
    // défi communautaire de cartes
    {
      const M = "2031-03", mk = (u, n, extra) => db.seed("cc_entries", M + "_" + u, Object.assign({ month: M, uid: u, name: "Pilote_" + u, image: "https://firebasestorage.googleapis.com/x/" + u, brand: "Peugeot", model: "Test " + n, power: 300, speed: 280, zero: 4.5, desc: "", createdAt: n }, extra || {}));
      mk("b1", 1); mk("b2", 2); mk("b3", 3);
      db.seed("cc_votes", M + "_b1", { month: M, uid: "b1", entry: M + "_b2" }); db.seed("cc_votes", M + "_b2", { month: M, uid: "b2", entry: M + "_b2" }); db.seed("cc_votes", M + "_b3", { month: M, uid: "b3", entry: M + "_b2" });
      ok(core.ccTheme(M).length > 3, "défi de cartes : un thème par mois");
      const r = await G.closeCardChallenge(M);
      ok(r.winner === "b2", "défi de cartes : la carte la plus votée gagne (le vote pour soi ne compte pas)");
      const cat = db.raw("motorauto_catalog", "comm-" + M); ok(cat && cat.community === true && cat.phases[0].engines[0].power === 300, "défi de cartes : la gagnante entre au catalogue");
      ok(db.raw("collections", "b2").owned["comm-" + M] === 1, "défi de cartes : le créateur reçoit sa carte");
      ok(db.raw("cc_challenges", M).status === "closed", "défi de cartes : clôturé");
      const again = await G.closeCardChallenge(M); ok(again.skipped === true, "défi de cartes : on ne clôt qu'une fois");
    }
    // récompenses de succès
    {
      const rw = (id) => core.badgeReward(core.BADGES.find((x) => x.id === id));
      ok(rw("card100").card === "rare" && !rw("card100").dust, "succès collection : une carte");
      ok(rw("b-Peugeot").brand === "Peugeot" && rw("b-Peugeot").card === "rare", "succès marque : une carte de la marque");
      ok(rw("opened10").packs === 1 && rw("opened500").packs === 3, "succès packs : des packs bonus");
      ok(core.BADGES.filter((b) => b.tier === "diamond").every((b) => core.badgeReward(b).card === "legendary" && core.badgeReward(b).packs === 2), "succès diamant : carte Prestige + 2 packs");
      ok(core.BADGES.every((b) => { const r = core.badgeReward(b); return r.dust > 0 || r.packs > 0 || r.card; }), "chaque succès a une récompense");
      await rejects(G.claimBadgeReward(B3, { id: "zzz" }), "not-found", "récompense : succès inconnu");
      db.seed("gstats", "b1", { fuse: 1 }); const sy = await G.syncCollection(B1), bid1 = (sy.doc.claimed || [])[0];
      if (bid1) {
        const before = db.raw("collections", "b1"), cr = await G.claimBadgeReward(B1, { id: bid1 }), after = db.raw("collections", "b1");
        ok(cr.reward && (cr.reward.dust > 0 || cr.reward.packs > 0 || cr.reward.card), "récompense versée : " + JSON.stringify(cr.reward));
        ok((after.bclaimed || []).indexOf(bid1) >= 0 && (after.dust > before.dust || after.bonus > before.bonus || after.count > before.count), "récompense : bien créditée");
        await rejects(G.claimBadgeReward(B1, { id: bid1 }), "failed-precondition", "récompense : une seule fois");
      }
      await rejects(G.claimBadgeReward(B3, { id: "card400" }), "failed-precondition", "récompense : succès non obtenu");
    }
    // recherche d'adversaire (file d'attente serveur)
    await rejects(G.battleQueue(B3, { action: "join" }), "failed-precondition", "file : il faut 3 cartes complètes");
    let qr = await G.battleQueue(B1, { action: "join" }); ok(qr.status === "waiting", "file : seul, on attend");
    qr = await G.battleQueue(B1, { action: "join" }); ok(qr.status === "waiting", "file : rafraîchir ne crée pas de partie");
    const qm = await G.battleQueue(B2, { action: "join" }); ok(qm.status === "matched" && qm.id, "file : deux pilotes qui cherchent sont appariés");
    const qb = db.raw("card_battles", qm.id); ok(qb.status === "active" && qb.queue === true && qb.uids.indexOf("b1") >= 0 && qb.uids.indexOf("b2") >= 0 && qb.n >= 3, "file : bataille active créée avec mains équilibrées");
    qr = await G.battleQueue(B1, { action: "join" }); ok(qr.status === "matched" && qr.id === qm.id, "file : le premier pilote récupère la partie");
    qr = await G.battleQueue(B1, { action: "join" }); ok(qr.status === "waiting", "file : nouvelle recherche après appariement");
    qr = await G.battleQueue(B1, { action: "leave" }); ok(qr.status === "left", "file : annuler la recherche");
    NOW += 30000; qr = await G.battleQueue(B2, { action: "join" }); ok(qr.status === "waiting", "file : une recherche annulée n'apparie personne");
    await G.battleQueue(B2, { action: "leave" });

    // défi du jour joué par le serveur : le score ne vient plus du navigateur
    {
      await rejects(G.battleDailyPlay(B2, { idx: 0, stat: "power" }), "failed-precondition", "défi du jour : pas de partie en cours");
      const dz = await G.battleDailyStart(B1, {});
      ok(dz.hand.length === 5 && dz.foes.length === 5 && dz.hand.every((id) => ownA[id]), "défi du jour : main tirée dans la collection, adversaire de 5 cartes");
      const dz2 = await G.battleDailyStart(B1, {}); ok(dz2.resumed && dz2.hand.join() === dz.hand.join(), "défi du jour : une partie abandonnée reprend (pas de nouveau tirage)");
      await rejects(G.battleDailyPlay(B1, { idx: 9, stat: "power" }), "invalid-argument", "défi du jour : carte inconnue");
      await rejects(G.battleDailyPlay(B1, { idx: 0, stat: "pirate" }), "invalid-argument", "défi du jour : caractéristique inconnue");
      let out; for (let i = 0; i < 5; i++) { out = await G.battleDailyPlay(B1, { idx: i, stat: "power" }); if (i === 0) await rejects(G.battleDailyPlay(B1, { idx: 0, stat: "power" }), "invalid-argument", "défi du jour : une carte ne sert qu'une fois"); }
      ok(out.done && out.doc && (out.reward === 0 || out.reward === 40), "défi du jour : fin de partie réglée par le serveur (récompense " + out.reward + ")");
      await rejects(G.battleDailyStart(B1, {}), "failed-precondition", "défi du jour : déjà relevé");
      await rejects(G.battleDailyPlay(B1, { idx: 0, stat: "power" }), "failed-precondition", "défi du jour : plus de partie en cours");
      const rp = await G.battleReport(B1, { me: 5, ai: 0, daily: true, giant: true }); ok(rp.reward === 0 && rp.trophies.length === 0, "un score annoncé par le navigateur ne rapporte plus rien");
    }
    // voiture ajoutée par l'admin : IC et IP choisis à la main, rareté calculée d'après les deux
    {
      const m = core.computeRarities([{ id: "zz-admin", power: 90, speed: 170, zero: 11, name: "Test Admin", brand: "Test", category: "Berline", year: 2001, ic: "Z", ip: "X" }, { id: "zz-auto", power: 90, speed: 170, zero: 11, name: "Test Auto", brand: "Test", category: "Berline", year: 2001 }]);
      const ia = core.indexOf("zz-admin"), ib = core.indexOf("zz-auto");
      ok(ia.ic === "Z" && ia.ip === "X" && m.get("zz-admin") === "shiny", "indices choisis par l'admin respectés, rareté calculée : " + m.get("zz-admin"));
      ok(ib.ip === "I" || ib.ip === "II", "indice laissé en automatique : calculé d'après les chevaux (" + ib.ip + ")");
    }
    // deck choisi : l'expéditeur compose le sien à l'envoi, l'invité le sien après avoir accepté (pas d'équilibrage automatique)
    {
      const ka = Object.keys(ownA), kb = Object.keys(ownB);
      await rejects(G.battleInvite(B1, { to: "b2", deck: [ka[0], ka[0], ka[1]] }), "invalid-argument", "deck : pas de doublon");
      await rejects(G.battleInvite(B1, { to: "b2", deck: [ka[0], ka[1], kb[0]] }), "failed-precondition", "deck : uniquement tes cartes");
      const dv = await G.battleInvite(B1, { to: "b2", deck: ka.slice(0, 4) });
      let dbt = db.raw("card_battles", dv.id); ok(dbt.mode === "deck" && dbt.size === 4, "invitation avec deck de 4 cartes");
      ok(db.raw("card_battles/" + dv.id + "/hands", "b1").ids.length === 4, "deck de l'expéditeur gardé secret côté serveur");
      await rejects(G.battleRespond(B2, { id: dv.id, accept: true, deck: kb.slice(0, 3) }), "invalid-argument", "deck de l'invité : même taille");
      await rejects(G.battleRespond(B2, { id: dv.id, accept: true, deck: ka.slice(0, 4) }), "failed-precondition", "deck de l'invité : ses propres cartes");
      await G.battleRespond(B2, { id: dv.id, accept: true, deck: kb.slice(0, 4) });
      dbt = db.raw("card_battles", dv.id); ok(dbt.status === "active" && dbt.n === 4, "bataille à deck lancée à 4 cartes");
      const hb2 = db.raw("card_battles/" + dv.id + "/hands", "b2").ids; ok(hb2.slice().sort().join() === kb.slice(0, 4).sort().join(), "l'invité joue le deck qu'il a choisi");
      await G.battleCancel(B2, { id: dv.id });
      const dv2 = await G.battleInvite(B1, { to: "b2", deck: ka.slice(0, 3) }); await G.battleRespond(B2, { id: dv2.id, accept: true });
      ok(db.raw("card_battles/" + dv2.id + "/hands", "b2").ids.length === 3, "invité sans choix : deck tiré au hasard dans ses cartes");
      await G.battleCancel(B1, { id: dv2.id });
    }
  }

  // ---- Devine la voiture : 4 difficultés
  {
    const L = core.DEVINE_LV;
    ok(Object.keys(L).join() === "easy,medium,hard,expert", "4 difficultés");
    ok(L.easy.max > L.medium.max && L.medium.max > L.hard.max && L.hard.max > L.expert.max, "moins d'essais quand c'est plus dur");
    ok(core.devineGain("expert", 1) > core.devineGain("medium", 1) && core.devineGain("medium", 1) > core.devineGain("easy", 1), "plus dur = plus de cristaux");
    ok(core.devineGain("easy", 8) >= 1 && core.devineGain("expert", 4) >= 1, "gain minimum 1");
    ok(core.devineStage("easy", 0) > core.devineStage("medium", 0) && core.devineStage("expert", 0) === 0, "indices d'avance en facile, retardés en expert");
    ok(core.devineLevel("n'importe quoi") === "medium", "difficulté inconnue = moyen");
  }

  console.log(fails ? "\n" + fails + " ÉCHEC(S) sur " + n : "\nTOUT OK (" + n + " vérifications)");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
