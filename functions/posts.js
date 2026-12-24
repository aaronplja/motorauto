"use strict";
/**
 * MOTORAUTO — ménage des posts arrivés à échéance (sorties) : post, commentaires et j'aime. Lancé toutes les 10 minutes avec celui des stories (voir index.js).
 */
async function cleanPosts({ db, now, log }) {
  const snap = await db.collection("posts").where("expiresAt", "<", new Date(now || Date.now())).limit(100).get();
  let n = 0;
  for (const d of snap.docs) {
    try {
      for (const c of ["post_comments", "comment_likes", "post_likes", "post_shares"]) {
        const s = await db.collection(c).where("post", "==", d.id).limit(400).get();
        if (s.docs.length) { const w = db.batch(); s.docs.forEach((x) => w.delete(x.ref)); await w.commit(); }
      }
      await d.ref.delete(); n++;
    } catch (e) { if (log) log(d.id, e); }
  }
  return n;
}
module.exports = { cleanPosts };
