"use strict";
/**
 * MOTORAUTO — notifications push : à chaque nouvelle notification d'un pilote (users/{uid}/notifications/{id}),
 * on envoie un message FCM à tous ses appareils enregistrés (push_tokens), sauf si le pilote a désactivé cette catégorie
 * (notif_prefs/{uid}). Les jetons invalides sont supprimés au passage.
 */
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const logger = require("firebase-functions/logger");
const admin = require("firebase-admin");

const { refused } = require("./guard");

const SITE = "https://motorauto.fr";
const CATEGORY = { reply: "reply", mention: "mention", dm: "dm", follow: "follow", like: "like", comment: "comment", event: "event", maint: "maint", game: "game", trade: "trade", contest: "contest", season: "season", daily: "daily" };
/** Heure de Paris en minutes depuis minuit. */
function parisMinutes(date) {
  const p = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date || new Date());
  return (+p.find((x) => x.type === "hour").value) * 60 + (+p.find((x) => x.type === "minute").value);
}
/** La plage peut passer minuit (22:00 → 08:00). Plage vide (from = to) = jamais. */
function inQuietHours(from, to, date) {
  const re = /^(\d\d):(\d\d)$/, a = re.exec(from || ""), b = re.exec(to || "");
  if (!a || !b) return false;
  const f = +a[1] * 60 + +a[2], t = +b[1] * 60 + +b[2], now = parisMinutes(date);
  if (f === t) return false;
  return f < t ? now >= f && now < t : now >= f || now < t;
}
const ALWAYS = ["role", "mute"];          // modération : toujours envoyée

const liked = (n) => (/#\/post\/[^/]+\/c/.test(n.link || "") ? " aime ton commentaire" : /#\/post\//.test(n.link || "") ? " aime ton post" : " aime ta voiture");
function titleOf(n) {
  const who = n.from || "Un pilote";
  switch (n.type) {
    case "reply": return who + " t'a répondu";
    case "mention": return who + " t'a mentionné";
    case "dm": return "Message de " + who;
    case "follow": return who + " s'est abonné à toi";
    case "like": return who + liked(n);
    case "comment": return who + " a commenté";
    case "event": return who + " participe à ta sortie";
    case "maint": return "Rappel d'entretien";
    case "role": return "Grade d'administrateur";
    case "mute": return "Modération";
    case "game": return "Jeu MOTORAUTO";
    default: return n.from || "MOTORAUTO";
  }
}
/** Texte unique de la notification push : titre fixe « MOTORAUTO », tout le reste dans le corps. */
function bodyOf(n) {
  const who = n.from || "Un pilote", t = String(n.text || "").trim();
  switch (n.type) {
    case "dm": return who + " a envoyé : " + (t || "un message");
    case "reply": return who + " t'a répondu" + (t ? " : " + t : "");
    case "mention": return who + " t'a mentionné" + (t ? " : " + t : "");
    case "comment": return who + " a commenté" + (t ? " : " + t : "");
    case "follow": return who + " s'est abonné à toi";
    case "like": return who + liked(n);
    case "event": return who + " participe à ta sortie";
    default: return t ? titleOf(n) + " : " + t : titleOf(n);
  }
}
/** lien toujours interne pour une notification écrite par un pilote ; le jeu et l'administration peuvent ouvrir une autre adresse https */
const PILOT = ["reply", "mention", "dm", "follow", "like", "comment", "event"];
const absolute = (link, type) => { link = String(link || "").trim(); const own = /^https:\/\/(www\.)?motorauto\.fr([/?#]|$)/i.test(link); if (/^https:/i.test(link)) return own || PILOT.indexOf(type) < 0 ? link : SITE + "/"; if (!/^((index|chat)\.html)?([?#][^\s<>"]*)?$/.test(link)) return SITE + "/"; if (link.startsWith("#")) return SITE + "/" + link; return SITE + "/" + link.replace(/^\//, ""); };

function createPush({ db, messaging, region }) {
  // onDocumentWritten : les messages privés réécrivent la même notification (une ligne par expéditeur) — chaque réécriture doit aussi notifier
  return onDocumentWritten({ document: "users/{uid}/notifications/{nid}", region, maxInstances: 20 }, async (event) => {
    const after = event.data && event.data.after, before = event.data && event.data.before;
    if (!after || !after.exists) return;
    const n = after.data() || {}, uid = event.params.uid;
    if (n.read) return;
    if (before && before.exists) {
      const b = before.data() || {};
      const t = (x) => (x && x.toMillis ? x.toMillis() : 0);
      if (!b.read && t(b.createdAt) === t(n.createdAt) && b.text === n.text) return;   // simple mise à jour sans nouveau message
    }
    if (PILOT.indexOf(n.type) >= 0 && await refused(db, uid, n)) { await after.ref.delete().catch(() => {}); return; }   // pilote bloqué ou envois en rafale
    const cat = CATEGORY[n.type];
    if (ALWAYS.indexOf(n.type) < 0) {
      try {
        const p = await db.collection("notif_prefs").doc(uid).get();
        if (p.exists) {
          const x = p.data();
          if (cat && (cat === "daily" ? x[cat] !== true : x[cat] === false)) return;
          if (x.dnd === true && inQuietHours(x.dndFrom, x.dndTo)) return;     // « Ne pas déranger »
        }
      } catch (_) { /* pas de préférences : on envoie */ }
    }
    const toks = await db.collection("push_tokens").where("uid", "==", uid).limit(10).get();
    if (toks.empty) return;
    const docs = toks.docs.filter((d) => d.data().token);
    const data = { title: "MOTORAUTO", body: bodyOf(n).slice(0, 160), link: absolute(n.link, n.type), tag: String(n.type || "n") + ":" + String(n.fromUid || "") };
    const plat = (d) => d.data().platform, web = docs.filter((d) => plat(d) !== "ios" && plat(d) !== "android"), ios = docs.filter((d) => plat(d) === "ios"), droid = docs.filter((d) => plat(d) === "android");
    const jobs = [];
    if (web.length) jobs.push({ docs: web, msg: { tokens: web.map((d) => d.data().token), data, webpush: { headers: { Urgency: "high", TTL: "86400" } }, android: { priority: "high" } } });
    // application Android : message « notification » pour que le système l'affiche même application fermée ; le lien est lu au toucher
    if (droid.length) jobs.push({ docs: droid, msg: { tokens: droid.map((d) => d.data().token), notification: { title: data.title, body: data.body }, data: { link: data.link, tag: data.tag }, android: { priority: "high", notification: { tag: data.tag, channelId: "default" } } } });
    if (ios.length) jobs.push({ docs: ios, msg: { tokens: ios.map((d) => d.data().token), notification: { title: data.title, body: data.body }, data: { link: data.link, tag: data.tag }, apns: { headers: { "apns-priority": "10" }, payload: { aps: { sound: "default" } } } } });
    const results = await Promise.all(jobs.map((j) => messaging.sendEachForMulticast(j.msg).then((res) => ({ res, docs: j.docs }))));
    const res = { successCount: 0, failureCount: 0 };
    const bad = [];
    results.forEach((x) => {
      res.successCount += x.res.successCount; res.failureCount += x.res.failureCount;
      x.res.responses.forEach((r, i) => { if (!r.success && r.error && /registration-token-not-registered|invalid-registration-token/.test(r.error.code || "")) bad.push(x.docs[i].ref); });
    });
    await Promise.all(bad.map((ref) => ref.delete().catch(() => {})));
    if (res.failureCount) logger.info("Push : " + res.successCount + " envoyés, " + res.failureCount + " échecs (" + bad.length + " jetons supprimés)");
  });
}
module.exports = { createPush, titleOf, bodyOf, absolute, inQuietHours };
