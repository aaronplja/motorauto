"use strict";
/**
 * MOTORAUTO — garde-fous côté serveur contre les abus : notifications en rafale ou venant d'un pilote bloqué, chronos impossibles.
 * Compteurs dans push_rate/{clé} (aucune règle Firestore ne l'ouvre : seul le serveur y accède).
 */
const core = require("./game-core");
const WINDOW_MS = 10 * 60000, MAX_NOTIFS = 120, MAX_LAPS = 15;

/** compte un envoi ; vrai au-delà de « max » en 10 minutes */
function burst(db, key, max) {
  const ref = db.collection("push_rate").doc(key);
  return db.runTransaction(async (tx) => {
    const s = await tx.get(ref), d = s.exists ? s.data() : {}, now = Date.now(), fresh = !d.at || now - d.at > WINDOW_MS, count = fresh ? 1 : (d.n || 0) + 1;
    tx.set(ref, { at: fresh ? now : d.at, n: count }); return count > max;
  });
}
/** notification d'un pilote : refusée s'il est bloqué par le destinataire ou s'il envoie en rafale */
async function refused(db, to, n) {
  const from = String(n.fromUid || ""); if (!from || from === "motorauto") return false;
  try {
    const b = await db.collection("blocks").doc(to).get();
    if (b.exists && Array.isArray(b.data().uids) && b.data().uids.indexOf(from) >= 0) return true;
    return await burst(db, from, MAX_NOTIFS);
  } catch (_) { return false; }   // en cas de panne, on laisse passer
}
/** chrono plus rapide que le possible sur un circuit connu, ou trop de chronos d'un coup */
async function badLap(db, lap) {
  const low = core.lapFloor(lap.track); if (low && Number(lap.chronoMs) < low) return true;
  try { return !!lap.pilotUid && await burst(db, "lap_" + lap.pilotUid, MAX_LAPS); } catch (_) { return false; }
}
module.exports = { refused, badLap, burst };
