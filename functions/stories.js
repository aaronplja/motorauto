"use strict";
/**
 * MOTORAUTO — ménage des stories expirées (12 h, 24 h ou 2 jours) : document, vues et fichiers. Lancé toutes les 10 minutes (voir index.js).
 * Les dépendances arrivent en paramètres pour rester testable.
 */
async function cleanStories({ db, bucket, now, log }) {
  const snap = await db.collection("stories").where("expiresAt", "<", new Date(now || Date.now())).limit(200).get();
  let n = 0;
  for (const d of snap.docs) {
    try {
      const uid = d.data().uid;
      if (bucket && uid && /^[0-9]{13}_[a-z0-9]{8}$/.test(d.id)) await bucket.deleteFiles({ prefix: `stories_media/${uid}/${d.id}_` });
      if (typeof db.recursiveDelete === "function") await db.recursiveDelete(d.ref); else await d.ref.delete();
      n++;
    } catch (e) { if (log) log(d.id, e); }
  }
  return n;
}
module.exports = { cleanStories };
