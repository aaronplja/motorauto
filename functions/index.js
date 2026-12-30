"use strict";
/**
 * MOTORAUTO — Cloud Functions.
 *  • Jeu (toujours actif) : tirage des cartes, fabrication, défis, échanges, cartes spéciales, concours photo, série de visites.
 *    Les packs sont tirés ICI, sur le serveur : le navigateur ne peut plus écrire dans les collections de cartes.
 *  • E-mails (facultatifs) : activés seulement si functions/.env contient MAIL_ENABLED=true (voir mail-functions.js et README).
 */
const crypto = require("crypto");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");
if (!admin.apps.length) admin.initializeApp();
const db = admin.firestore();
const { createGame } = require("./game");
const gameCore = require("./game-core");
const STATIC_CATALOG = require("./catalog-static.json");
const { eraseUser } = require("./delete-account");

// Doit correspondre à la région de ta base Firestore (ex. "europe-west1", "us-central1"…) — et à js/firebase-init.js.
const REGION = "europe-west1";
const ADMIN_MAIL = "admin@motorauto.fr";
// App Check : passe à "true" (variable ENFORCE_APPCHECK) seulement après avoir activé la clé côté site (js/firebase-init.js)
const APPCHECK_ENFORCED = process.env.ENFORCE_APPCHECK === "true";
let VARIANTS = [];
try { VARIANTS = require("./catalog-variants.json"); } catch (_) { /* absent : plus ou moins sur les fiches entières */ }

/** une voiture de Firestore -> entrée du catalogue de jeu. DOIT donner les mêmes valeurs que le site (js/utils.js normalizeCar + js/game/minigames.js quizPool) :
 *  sinon le quiz rejoué ici à partir de la graine n'a pas les mêmes questions que celles affichées, et le score est faux. */
function poolEntry(id, x) {
  x = x || {};
  const num = (v) => { const n = typeof v === "number" ? v : parseFloat(String(v).replace(",", ".")); return Number.isFinite(n) ? n : 0; };
  const engines = (Array.isArray(x.phases) ? x.phases : []).flatMap((p) => (Array.isArray(p && p.engines) ? p.engines : []));
  const zeros = engines.map((e) => num(e.zeroToHundred)).filter((v) => v > 0);
  return {
    id, power: engines.length ? Math.max(...engines.map((e) => num(e.power))) : 0, speed: engines.length ? Math.max(...engines.map((e) => num(e.speed))) : 0,
    zero: zeros.length ? Math.min(...zeros) : 0, name: (String(x.brand || "") + " " + String(x.model || "")).trim(), brand: String(x.brand || ""), category: x.category || "Berline",
    year: gameCore.yearOf(Object.assign({}, x, { years: String(x.years || "") })), pics: gameCore.picKeys(x),
    ic: String(x.indexIC || ""), ip: String(x.indexIP || "")
  };
}

/** voitures tirables : catalogue local (catalog-static.json) + voitures ajoutées dans l'administration (Firestore) */
let poolMem = null, poolV = -1;
// catalogue de jeu déjà préparé, gardé compressé dans server_cache/pool (lisible par le serveur seulement) : au réveil, un document à lire au lieu de tout le catalogue
const zlib = require("zlib"), poolDoc = db.collection("server_cache").doc("pool"), POOL_SIG = crypto.createHash("md5").update(JSON.stringify(STATIC_CATALOG)).update(poolEntry.toString()).digest("hex");
async function loadPool() {
  const [log, kept] = await Promise.all([db.collection("config").doc("catalogLog").get().catch(() => null), poolMem ? null : poolDoc.get().catch(() => null)]), v = log && log.exists ? Number(log.data().v) || 0 : 0;
  if (v && poolMem && v === poolV) return poolMem;   // rien n'a changé depuis la dernière lecture
  if (v && kept && kept.exists) { const k = kept.data(); if (k.v === v && k.sig === POOL_SIG) try { poolMem = JSON.parse(zlib.gunzipSync(k.z).toString("utf8")); poolV = v; return poolMem; } catch (e) { logger.warn("Catalogue de jeu gardé illisible", e); } }
  const map = new Map(STATIC_CATALOG.filter((c) => !c.draft).map((c) => [c.id, { id: c.id, power: c.power, speed: c.speed || 0, zero: c.zero || 0, name: c.name, brand: c.brand || "", category: c.category || "", year: c.year || 0, pics: c.pics || [] }]));
  let whole = true;
  try {
    const snap = await db.collection("motorauto_catalog").limit(5000).get();
    snap.forEach((d) => {
      const x = d.data() || {};
      if (x.draft && !String(x.image || "").trim() && !(Array.isArray(x.images) && x.images.length)) { map.delete(d.id); return; } // fiche en préparation, sans image : pas dans le jeu
      map.set(d.id, poolEntry(d.id, x));
    });
  } catch (e) { whole = false; logger.warn("Catalogue Firestore illisible, catalogue local utilisé", e); }
  poolMem = Array.from(map.values()); poolV = whole ? v : -1;
  if (v && whole) try { const z = zlib.gzipSync(Buffer.from(JSON.stringify(poolMem))); if (z.length < 900000) await poolDoc.set({ v, sig: POOL_SIG, z, at: Date.now() }); } catch (e) { logger.warn("Catalogue de jeu non gardé", e); }
  return poolMem;
}
async function isAdmin(caller) {
  if (caller.token && caller.token.admin === true) return true;
  return (await db.collection("admins").doc(caller.uid).get()).exists;
}
const game = createGame({
  db, now: Date.now, isAdmin, cardPool: loadPool, variants: () => VARIANTS,
  accountCreatedMs: async (uid) => { try { return Date.parse((await admin.auth().getUser(uid)).metadata.creationTime) || 0; } catch (_) { return 0; } },
  ts: () => admin.firestore.FieldValue.serverTimestamp(),
  rng: () => crypto.randomInt(0, 4294967296) / 4294967296
});

/** transforme un gestionnaire du jeu en fonction appelable depuis le site (connexion obligatoire) */
function callable(name) {
  return onCall({ region: REGION, maxInstances: 20, enforceAppCheck: APPCHECK_ENFORCED }, async (req) => {
    if (!req.auth) throw new HttpsError("unauthenticated", "Connecte-toi pour jouer.");
    const caller = { uid: req.auth.uid, name: req.auth.token.name || "", token: req.auth.token };
    try { return await game[name](caller, req.data || {}); }
    catch (e) {
      if (e && e.isGame) throw new HttpsError(e.code, e.message);
      logger.error("Erreur dans " + name, e);
      throw new HttpsError("internal", "Erreur du serveur, réessaie dans un instant.");
    }
  });
}
const GAME_CALLS = ["battleReport", "battleQueue", "claimBadgeReward", "battleDailyStart", "battleDailyPlay", "syncCollection", "openPack", "craftCard", "upgradeCard", "touchStreak", "buyFreeze", "seasonClaim", "claimWelcome", "claimDayCard", "clubClash", "clubGoal", "clubGoalClaim", "logAction", "weeklyStatus", "claimChallenge", "cardChallenges", "claimCardChallenge", "battleInvite", "battleRespond", "battleCancel", "battlePlay", "battleClaim", "battleEmote",
  "proposeTrade", "respondTrade", "cancelTrade", "claimSpecial", "claimReferral", "claimSets", "adminGameTool", "adminBroadcast", "adminGrantCard", "adminContest",
  "fuseCards", "pmPlay", "quizSubmit", "lockCard", "recycleCards", "spinWheel", "chronoStart", "chronoSubmit", "survivalStart", "survivalSubmit", "marketList", "marketBuy", "marketCancel"];
GAME_CALLS.forEach((n) => { exports[n] = callable(n); });

/**
 * Entrée unique du jeu : { fn, data } → résultat ; { fn: "ping" } réveille le serveur et prépare le catalogue ; { fn: "many", list: [{ fn, data }] } récupère plusieurs récompenses en un seul aller-retour.
 * Une fonction par action s'endormait entre deux usages : la première action attendait plusieurs secondes. Ici, un seul serveur reste éveillé pour tout le jeu.
 */
const GAME_SET = new Set(GAME_CALLS);
const gameError = (name, e) => { if (e && e.isGame) return { code: e.code, message: e.message }; logger.error("Erreur dans " + name, e); return { code: "internal", message: "Erreur du serveur, réessaie dans un instant." }; };
exports.play = onCall({ region: REGION, maxInstances: 20, memory: "512MiB", enforceAppCheck: APPCHECK_ENFORCED }, async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Connecte-toi pour jouer.");
  const caller = { uid: req.auth.uid, name: req.auth.token.name || "", token: req.auth.token }, d = req.data || {}, fn = String(d.fn || "");
  if (fn === "ping") { await game._getPool(); return { ok: 1 }; }
  if (fn === "many") {
    const out = [];
    for (const x of (Array.isArray(d.list) ? d.list : []).slice(0, 40)) {
      const n = String((x && x.fn) || ""); if (!/^claim/.test(n) || !GAME_SET.has(n)) { out.push({ error: { code: "invalid-argument", message: "Action inconnue." } }); continue; }
      try { out.push({ r: await game[n](caller, x.data || {}) }); } catch (e) { out.push({ error: gameError(n, e) }); }
    }
    return { list: out };
  }
  if (!GAME_SET.has(fn)) throw new HttpsError("unimplemented", "Action inconnue.");
  try { return await game[fn](caller, d.data || {}); } catch (e) { const x = gameError(fn, e); throw new HttpsError(x.code, x.message); }
});


// ---- abonnements « voiture / marque » : notifications quand une fiche change, qu'une voiture arrive ou qu'une annonce « Nouveautés » est publiée
const { onDocumentWritten, onDocumentCreated } = require("firebase-functions/v2/firestore");
const quiet = async (key, ms) => { const ref = db.collection("follow_notify").doc(key), s = await ref.get(); if (s.exists && Date.now() - Number(s.data().at || 0) < ms) return true; await ref.set({ at: Date.now() }); return false; };
// journal du catalogue : chaque visiteur lit ce seul document et ne relit que les fiches changées (js/col-cache.js), au lieu de tout le catalogue
const catLog = db.collection("config").doc("catalogLog");
async function noteCatalog(id) {
  for (let i = 0; i < 6; i++) {
    try { await db.runTransaction(async (tx) => { const s = await tx.get(catLog), now = Date.now(); if (!s.exists) tx.set(catLog, { since: now, v: now, ch: { [id]: now } }); else tx.update(catLog, new admin.firestore.FieldPath("ch", id), now, "v", now); }); return; }
    catch (e) { if (i === 5) logger.error("journal du catalogue", id, e); else await new Promise((r) => setTimeout(r, 400 * (i + 1) + Math.random() * 600)); }
  }
}
exports.followCatalog = onDocumentWritten({ document: "motorauto_catalog/{id}", region: REGION }, async (ev) => {
  await noteCatalog(ev.params.id);
  const after = ev.data && ev.data.after.exists ? ev.data.after.data() : null, before = ev.data && ev.data.before.exists ? ev.data.before.data() : null;
  if (!after) return;
  const id = ev.params.id, label = ((after.brand || "") + " " + (after.model || "")).trim(), fam = gameCore.familyOf(after.brand);
  try {
    if (!before) { if (!(await quiet("new_" + fam, 3600000))) await game.notifyFollowers({ brands: [fam], cars: [id], text: "🆕 Nouvelle voiture au catalogue : " + label, link: "#/voiture/" + encodeURIComponent(id) }); }
    else if (!(await quiet("car_" + id, 6 * 3600000))) await game.notifyFollowers({ cars: [id], text: "🔧 Fiche mise à jour : " + label, link: "#/voiture/" + encodeURIComponent(id) });
  } catch (e) { logger.warn("followCatalog", e); }
});
async function brandsIn(text) {
  const pool = await game._getPool(), fams = Array.from(new Set(pool.list.map((x) => gameCore.familyOf(x.brand)))).filter(Boolean), t = String(text || "").toLowerCase();
  return fams.filter((f) => t.indexOf(f.toLowerCase()) >= 0).slice(0, 2);
}
exports.followPilotCar = onDocumentCreated({ document: "community_cars/{id}", region: REGION }, async (ev) => {
  const c = ev.data && ev.data.data(); if (!c) return;
  try {
    const hit = await brandsIn(c.name); if (!hit.length) return;
    await game.notifyFollowers({ brands: hit, text: "🚗 " + (c.pilot || "Un pilote") + " publie : " + String(c.name || "").slice(0, 60), link: "#/voiture-pilote/" + encodeURIComponent(ev.params.id), exceptUid: c.uid, from: { uid: c.uid, name: c.pilot } });
  } catch (e) { logger.warn("followPilotCar", e); }
});
exports.followSpecialCard = onDocumentCreated({ document: "special_cards/{id}", region: REGION }, async (ev) => {
  const c = ev.data && ev.data.data(); if (!c || c.active === false) return;
  try {
    const hit = await brandsIn((c.name || "") + " " + (c.edition || "")); if (!hit.length) return;
    await game.notifyFollowers({ brands: hit, text: "✨ Nouvelle carte spéciale : " + String(c.name || "").slice(0, 60), link: "#/jouer/collection" });
  } catch (e) { logger.warn("followSpecialCard", e); }
});
exports.newsPublished = onDocumentWritten({ document: "news/{id}", region: REGION }, async (ev) => {
  const after = ev.data && ev.data.after.exists ? ev.data.after.data() : null, before = ev.data && ev.data.before.exists ? ev.data.before.data() : null;
  if (!after || after.published !== true || after.notified === true || (before && before.published === true && before.notified === true)) return;
  try {
    await ev.data.after.ref.update({ notified: true });
    const n = await game.notifyFollowers({ brands: after.brands || [], cars: after.cars || [], text: "🆕 " + String(after.title || "").slice(0, 100), link: "#/nouveautes" });
    logger.info("news notifiées", n);
  } catch (e) { logger.warn("newsPublished", e); }
});

// suppression de compte demandée par le pilote (Mon garage → Réglages) : efface ses données puis son compte de connexion
exports.deleteAccount = onCall({ region: REGION, maxInstances: 5, timeoutSeconds: 300, enforceAppCheck: APPCHECK_ENFORCED }, async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Connecte-toi pour supprimer ton compte.");
  if (!req.data || req.data.confirm !== "SUPPRIMER") throw new HttpsError("failed-precondition", "Confirmation manquante.");
  if (req.auth.token.email === ADMIN_MAIL) throw new HttpsError("permission-denied", "Le compte administrateur principal ne peut pas être supprimé ici.");
  try {
    const bucket = (() => { try { return admin.storage().bucket(); } catch (_) { return null; } })();
    await eraseUser({ db, auth: admin.auth(), bucket, uid: req.auth.uid, log: (what, e) => logger.warn("Suppression : " + what, e) });
    return { ok: true };
  } catch (e) {
    logger.error("deleteAccount", e);
    throw new HttpsError("internal", "La suppression n'a pas pu aboutir, réessaie ou contacte l'administrateur.");
  }
});

// rôles par « custom claims » (admin, délégué, modérateur) : voir roles.js
{
  const roles = require("./roles").createRoles({ db, admin, onCall, HttpsError, region: REGION, adminMail: ADMIN_MAIL });
  exports.syncMyClaims = roles.syncMyClaims;
  exports.setUserRole = roles.setUserRole;
  exports.listStaff = roles.listStaff;
}

// notifications push (appareils enregistrés dans push_tokens) à chaque nouvelle notification
exports.pushOnNotification = require("./push").createPush({ db, messaging: admin.messaging(), region: REGION });

// le 1er de chaque mois : clôture du concours photo précédent (gagnant, carte spéciale) et ouverture du suivant
// chrono impossible ou envoyé en rafale : retiré du classement
exports.guardLap = onDocumentCreated({ document: "global_laps/{id}", region: REGION, maxInstances: 10 }, async (ev) => {
  const lap = ev.data && ev.data.data(); if (!lap) return;
  if (await require("./guard").badLap(db, lap)) { await ev.data.ref.delete(); logger.info("chrono retiré", ev.params.id); }
});
exports.cleanStories = onSchedule({ schedule: "*/10 * * * *", timeZone: "Europe/Paris", region: REGION }, async () => { const n = await require("./stories").cleanStories({ db, bucket: admin.storage().bucket(), log: (id, e) => logger.warn("Story " + id, e) }); if (n) logger.info("stories expirées effacées", n); const p = await require("./posts").cleanPosts({ db, log: (id, e) => logger.warn("Post " + id, e) }); if (p) logger.info("sorties arrivées à échéance effacées", p); });
exports.closeDueContests = onSchedule({ schedule: "20 0 * * *", timeZone: "Europe/Paris", region: REGION }, async () => { await game.closeDueContests(); });
exports.wishOffers = onSchedule({ schedule: "5 8 * * *", timeZone: "Europe/Paris", region: REGION }, async () => { await game.wishOffers(); });
exports.wishDigest = onSchedule({ schedule: "40 9 * * *", timeZone: "Europe/Paris", region: REGION }, async () => { await game.wishDigest(); });
exports.cardStatsNightly = onSchedule({ schedule: "50 3 * * *", timeZone: "Europe/Paris", region: REGION }, async () => { const s = await catLog.get(); if (!s.exists) { const now = Date.now(); await catLog.set({ since: now, v: now, ch: {} }); } await game.computeCardStats(); });
exports.dailyReminder = onSchedule({ schedule: "0 18 * * *", timeZone: "Europe/Paris", region: REGION }, async () => { await game.dailyReminder(); });
exports.monthlyContest = onSchedule({ schedule: "10 0 1 * *", timeZone: "Europe/Paris", region: REGION }, async () => { await game.monthlyContest(); });

// sauvegarde Firestore hebdomadaire (voir functions/backup.js : bucket + droits à configurer une fois)
exports.weeklyBackup = require("./backup").createBackup({ region: REGION });

if (process.env.MAIL_ENABLED === "true") Object.assign(exports, require("./mail-functions"));
// paiement MOTORAUTO PRO (Stripe) : activé seulement si functions/.env contient PRO_ENABLED=true (voir pro-functions.js)
if (process.env.PRO_ENABLED === "true") Object.assign(exports, require("./pro-functions"));
