"use strict";
/**
 * Test des règles Firestore avec l'émulateur (aucun pilote ne doit lire/modifier les données d'un autre).
 * Lancement (depuis le dossier du projet, Java nécessaire) :
 *   cd functions && npm i --no-save @firebase/rules-unit-testing firebase && cd ..
 *   firebase emulators:exec --only firestore --project demo-motorauto "node tests/rules.test.js"
 */
const fs = require("fs");
const path = require("path");
const { initializeTestEnvironment, assertFails, assertSucceeds } = require(path.join(__dirname, "../functions/node_modules/@firebase/rules-unit-testing"));
const { doc, setDoc, getDoc, getDocs, collection, query, where, updateDoc, deleteDoc, serverTimestamp, Timestamp, writeBatch } = require(path.join(__dirname, "../functions/node_modules/firebase/firestore"));
let fails = 0, n = 0;
const check = async (label, p, expectOk) => { n++; try { await (expectOk ? assertSucceeds(p) : assertFails(p)); console.log("  ok - " + label); } catch (e) { fails++; console.log("  ÉCHEC - " + label + " : " + String(e.message).slice(0, 120)); } };
(async () => {
  const env = await initializeTestEnvironment({ projectId: "demo-motorauto", firestore: { rules: fs.readFileSync(path.join(__dirname, "../firestore.rules"), "utf8") } });
  await env.withSecurityRulesDisabled(async (c) => {
    const d = c.firestore();
    await setDoc(doc(d, "users/alice"), { username: "Alice" }); await setDoc(doc(d, "users/bob"), { username: "Bob" });
    await setDoc(doc(d, "users/alice/notifications/n1"), { read: false, text: "x" });
    await setDoc(doc(d, "collections/alice"), { owned: {}, opened: 0, count: 0, dust: 0, bonus: 0 });
    await setDoc(doc(d, "special_cards/sp-x"), { name: "Spéciale", granted: 0, supply: 0 });
    // MOTORAUTO PRO : un abonné actif, un abonnement expiré, une fiche publiée et un brouillon
    await setDoc(doc(d, "pro_subs/carol"), { status: "active", accessUntil: Timestamp.fromMillis(Date.now() + 30 * 864e5) });
    await setDoc(doc(d, "pro_subs/dave"), { status: "active", accessUntil: Timestamp.fromMillis(Date.now() - 864e5) });
    await setDoc(doc(d, "pro_subs/erin"), { status: "canceled", accessUntil: Timestamp.fromMillis(Date.now() + 30 * 864e5) });
    await setDoc(doc(d, "pro_grants/gina"), { until: Timestamp.fromMillis(Date.now() + 30 * 864e5), note: "cadeau", count: 1 });
    await setDoc(doc(d, "pro_grants/hank"), { until: Timestamp.fromMillis(Date.now() - 864e5), note: "ancien cadeau", count: 1 });
    await setDoc(doc(d, "pro_mods/m1"), { carId: "x", cat: "freinages", title: "Fiche publiée", status: "published" });
    await setDoc(doc(d, "pro_mods/m2"), { carId: "x", cat: "freinages", title: "Brouillon", status: "draft" });
  });
  const alice = env.authenticatedContext("alice").firestore(), bob = env.authenticatedContext("bob").firestore(), anon = env.unauthenticatedContext().firestore();
  await check("profil : lecture publique", getDoc(doc(anon, "users/alice")), true);
  await check("profil : bob ne modifie pas alice", updateDoc(doc(bob, "users/alice"), { username: "Hack" }), false);
  await check("profil : alice modifie le sien", updateDoc(doc(alice, "users/alice"), { username: "Alice2", instagram: "alice_cars" }), true);
  await check("profil : champ inconnu refusé", updateDoc(doc(alice, "users/alice"), { isAdmin: true }), false);
  await check("profil : pseudo trop long refusé", updateDoc(doc(alice, "users/alice"), { instagram: "x".repeat(40) }), false);
  await check("notifications : bob ne lit pas celles d'alice", getDoc(doc(bob, "users/alice/notifications/n1")), false);
  await check("notifications : alice lit les siennes", getDoc(doc(alice, "users/alice/notifications/n1")), true);
  await check("notifications : bob ne supprime pas celles d'alice", deleteDoc(doc(bob, "users/alice/notifications/n1")), false);
  await check("notifications : alice supprime les siennes", deleteDoc(doc(alice, "users/alice/notifications/n1")), true);
  await check("collection : bob ne modifie pas celle d'alice", updateDoc(doc(bob, "collections/alice"), { dust: 2000 }), false);
  await check("collection : personne ne supprime", deleteDoc(doc(alice, "collections/alice")), false);
  await check("cartes spéciales : un pilote ne crée pas", setDoc(doc(alice, "special_cards/sp-hack"), { name: "Hack", granted: 0 }), false);
  await check("cartes spéciales : un pilote ne modifie pas", updateDoc(doc(alice, "special_cards/sp-x"), { claimable: true }), false);
  await check("wishlist : bob n'écrit pas chez alice", setDoc(doc(bob, "wishlists/alice"), { ids: [], updatedAt: serverTimestamp() }), false);
  await check("wishlist : alice écrit la sienne", setDoc(doc(alice, "wishlists/alice"), { ids: ["a"], updatedAt: serverTimestamp() }), true);
  // questions de quiz proposées
  const adm = env.authenticatedContext("admin1", { admin: true }).firestore();
  const prop = (over) => Object.assign({ uid: "alice", username: "Alice", cat: "brands", q: "Quelle marque produit la 911 ?", o: ["Porsche", "Ferrari", "BMW", "Audi"], a: 0, note: "", status: "pending", createdAt: serverTimestamp() }, over || {});
  await check("proposition : alice propose une question", setDoc(doc(alice, "quiz_proposals/p1"), prop()), true);
  await check("proposition : pas au nom d'un autre", setDoc(doc(bob, "quiz_proposals/p2"), prop()), false);
  await check("proposition : pas déjà approuvée", setDoc(doc(alice, "quiz_proposals/p3"), prop({ status: "approved" })), false);
  await check("proposition : 4 réponses exactement", setDoc(doc(alice, "quiz_proposals/p4"), prop({ o: ["a", "b", "c"] })), false);
  await check("proposition : bob ne lit pas une question en attente d'alice", getDoc(doc(bob, "quiz_proposals/p1")), false);
  await check("proposition : alice lit la sienne", getDoc(doc(alice, "quiz_proposals/p1")), true);
  await check("proposition : alice ne l'approuve pas elle-même", updateDoc(doc(alice, "quiz_proposals/p1"), { status: "approved" }), false);
  await check("proposition : l'admin l'approuve avec traductions", updateDoc(doc(adm, "quiz_proposals/p1"), { status: "approved", tr: { en: { q: "Which brand makes the 911?", o: ["Porsche", "Ferrari", "BMW", "Audi"] } }, by: "admin1", reviewedAt: serverTimestamp() }), true);
  await check("proposition : une question approuvée est lisible par tous", getDoc(doc(anon, "quiz_proposals/p1")), true);
  // ---- MOTORAUTO PRO : lecture réservée aux abonnés actifs (fiches publiées) et aux administrateurs ; écriture réservée aux administrateurs
  const carol = env.authenticatedContext("carol").firestore(), dave = env.authenticatedContext("dave").firestore(), erin = env.authenticatedContext("erin").firestore();
  const pubQ = (db) => getDocs(query(collection(db, "pro_mods"), where("carId", "==", "x"), where("status", "==", "published")));
  const mod = (over) => Object.assign({ carId: "x", cat: "freinages", sub: "", title: "Disques", description: "", status: "draft", order: 0, author: "admin1", authorName: "Admin" }, over || {});
  await check("PRO : un abonné actif lit les fiches publiées", pubQ(carol), true);
  await check("PRO : un abonné actif ne lit pas un brouillon", getDoc(doc(carol, "pro_mods/m2")), false);
  await check("PRO : un abonné actif lit une fiche publiée", getDoc(doc(carol, "pro_mods/m1")), true);
  await check("PRO : un abonnement expiré ne lit rien", pubQ(dave), false);
  await check("PRO : un abonnement résilié ne lit rien", pubQ(erin), false);
  await check("PRO : un pilote sans abonnement ne lit rien", pubQ(alice), false);
  await check("PRO : un visiteur déconnecté ne lit rien", pubQ(anon), false);
  await check("PRO : un abonné ne demande pas les brouillons", getDocs(query(collection(carol, "pro_mods"), where("carId", "==", "x"))), false);
  await check("PRO : l'admin lit tout, brouillons compris", getDoc(doc(adm, "pro_mods/m2")), true);
  await check("PRO : un abonné n'écrit pas de fiche", setDoc(doc(carol, "pro_mods/hack"), mod({ status: "published" })), false);
  await check("PRO : un abonné ne modifie pas une fiche", updateDoc(doc(carol, "pro_mods/m1"), { title: "Hack" }), false);
  await check("PRO : l'admin crée une fiche valide", setDoc(doc(adm, "pro_mods/new1"), mod()), true);
  await check("PRO : l'admin ne met pas un statut inconnu", setDoc(doc(adm, "pro_mods/new2"), mod({ status: "secret" })), false);
  await check("PRO : l'admin ne met pas de champ inconnu", setDoc(doc(adm, "pro_mods/new3"), mod({ free: true })), false);
  await check("PRO : titre obligatoire", setDoc(doc(adm, "pro_mods/new4"), mod({ title: "" })), false);
  await check("PRO : l'admin publie une fiche", updateDoc(doc(adm, "pro_mods/new1"), { status: "published" }), true);
  await check("PRO : personne n'écrit son abonnement (pas même l'admin)", setDoc(doc(adm, "pro_subs/alice"), { status: "active", accessUntil: Timestamp.fromMillis(Date.now() + 864e5) }), false);
  await check("PRO : un pilote ne s'octroie pas un abonnement", setDoc(doc(alice, "pro_subs/alice"), { status: "active", accessUntil: Timestamp.fromMillis(Date.now() + 864e5) }), false);
  await check("PRO : un pilote lit son abonnement", getDoc(doc(carol, "pro_subs/carol")), true);
  await check("PRO : un pilote ne lit pas l'abonnement d'un autre", getDoc(doc(alice, "pro_subs/carol")), false);
  const gina = env.authenticatedContext("gina").firestore(), hank = env.authenticatedContext("hank").firestore();
  await check("PRO cadeau : un pilote à qui l'accès est offert lit les fiches publiées", pubQ(gina), true);
  await check("PRO cadeau : … mais pas les brouillons", getDoc(doc(gina, "pro_mods/m2")), false);
  await check("PRO cadeau : un cadeau expiré ne donne plus rien", pubQ(hank), false);
  await check("PRO cadeau : un pilote lit son cadeau", getDoc(doc(gina, "pro_grants/gina")), true);
  await check("PRO cadeau : un pilote ne lit pas le cadeau d'un autre", getDoc(doc(alice, "pro_grants/gina")), false);
  await check("PRO cadeau : un pilote ne s'offre pas l'accès", setDoc(doc(alice, "pro_grants/alice"), { until: Timestamp.fromMillis(Date.now() + 864e5) }), false);
  await check("PRO cadeau : un pilote ne prolonge pas son cadeau", updateDoc(doc(gina, "pro_grants/gina"), { until: Timestamp.fromMillis(Date.now() + 999 * 864e5) }), false);
  await check("PRO cadeau : l'admin offre l'accès", setDoc(doc(adm, "pro_grants/alice"), { until: Timestamp.fromMillis(Date.now() + 30 * 864e5), note: "merci", by: "admin1", byName: "Admin", count: 1, history: [] }), true);
  await check("PRO cadeau : l'admin le prolonge (autant de fois qu'il veut)", updateDoc(doc(adm, "pro_grants/alice"), { until: Timestamp.fromMillis(Date.now() + 60 * 864e5), count: 2 }), true);
  await check("PRO cadeau : l'accès offert ouvre la lecture", pubQ(alice), true);
  await check("PRO cadeau : l'admin retire l'accès", deleteDoc(doc(adm, "pro_grants/alice")), true);
  await check("PRO cadeau : plus d'accès une fois retiré", pubQ(alice), false);
  await check("PRO cadeau : date de fin obligatoire", setDoc(doc(adm, "pro_grants/bob"), { note: "x" }), false);
  await check("PRO cadeau : champ inconnu refusé", setDoc(doc(adm, "pro_grants/bob"), { until: Timestamp.fromMillis(Date.now() + 864e5), free: true }), false);
  await check("PRO : la structure est lisible par tous", getDoc(doc(anon, "pro_config/cats")), true);
  await check("PRO : un pilote ne modifie pas la structure", setDoc(doc(alice, "pro_config/cats"), { cats: [{ id: "a", label: "A", subs: [] }] }), false);
  await check("PRO : l'admin modifie la structure", setDoc(doc(adm, "pro_config/cats"), { cats: [{ id: "a", label: "A", subs: [] }], updatedAt: serverTimestamp() }), true);
  await check("PRO : un pilote ne touche pas aux interrupteurs", setDoc(doc(alice, "pro_config/settings"), { signups: true }), false);
  await check("PRO : l'admin règle les interrupteurs", setDoc(doc(adm, "pro_config/settings"), { signups: false, live: false, priceEur: 5, trialDays: 90 }), true);
  // Anti-triche : séries, compteurs de jeu et défis de la semaine ne s'écrivent que depuis le serveur
  await check("TRICHE : un pilote ne crée pas sa série", setDoc(doc(alice, "streaks/alice"), { days: 1, best: 1, last: "2026-11-17", updatedAt: serverTimestamp() }), false);
  await check("TRICHE : un pilote n'écrit pas ses compteurs de jeu", setDoc(doc(alice, "gstats/alice"), { quizPts: 100, quizDone: 1, updatedAt: serverTimestamp() }), false);
  await check("TRICHE : un pilote ne vide pas ses récompenses de la semaine", setDoc(doc(alice, "weekly/alice"), { week: "2026-W47", claimed: [], updatedAt: serverTimestamp() }), false);
  await check("TRICHE : l'admin peut corriger les compteurs", setDoc(doc(adm, "gstats/alice"), { quizPts: 10, updatedAt: serverTimestamp() }), true);
  await check("CONFIDENTIALITÉ : un visiteur ne lit pas la carte des pilotes", getDoc(doc(anon, "pilot_locations/alice")), false);
  await check("CONFIDENTIALITÉ : un pilote connecté la lit", getDoc(doc(alice, "pilot_locations/alice")), true);
  // Stories des pilotes
  const sid = (n) => "82018926844" + String(n).padStart(2, "0") + "_kbrzw970", story = (uid, h, x) => Object.assign({ uid, name: "Alice", avatar: "", kind: "img", u: "https://firebasestorage.googleapis.com/v0/b/x/o/i.jpg", p: "", o: "", fit: {}, bg: ["#111111", "#222222"], dur: 6, alt: "", hours: h, aud: "all", to: [], createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + h * 36e5) }, x || {});
  const post = (d, uid, id, s) => { const b = writeBatch(d); b.set(doc(d, "stories/" + id), s); b.set(doc(d, "feed_rate/" + uid), { at: serverTimestamp() }); return b.commit(); };
  await check("STORY : une durée inventée est refusée", post(alice, "alice", sid(1), story("alice", 24, { hours: 72, expiresAt: Timestamp.fromMillis(Date.now() + 72 * 36e5) })), false);
  await check("STORY : une fin plus tardive que la durée choisie est refusée", post(alice, "alice", sid(2), story("alice", 12, { expiresAt: Timestamp.fromMillis(Date.now() + 48 * 36e5) })), false);
  await check("STORY : au nom d'un autre, refusé", post(alice, "alice", sid(3), story("bob", 24)), false);
  await check("STORY : un pilote publie sa story", post(alice, "alice", sid(4), story("alice", 24)), true);
  await check("STORY : un visiteur non connecté ne la lit pas", getDoc(doc(anon, "stories/" + sid(4))), false);
  await check("STORY : un autre pilote la lit", getDoc(doc(bob, "stories/" + sid(4))), true);
  await check("STORY : il enregistre sa vue", setDoc(doc(bob, "stories/" + sid(4) + "/views/bob"), { uid: "bob", name: "Bob", avatar: "", at: serverTimestamp() }), true);
  await check("STORY : il ne voit pas la liste des vues", getDocs(collection(bob, "stories/" + sid(4) + "/views")), false);
  await check("STORY : l'auteur la voit", getDocs(collection(alice, "stories/" + sid(4) + "/views")), true);
  await check("STORY : un autre pilote ne la supprime pas", deleteDoc(doc(bob, "stories/" + sid(4))), false);
  await check("STORY : l'auteur la supprime", deleteDoc(doc(alice, "stories/" + sid(4))), true);
  await post(alice, "alice", sid(5), story("alice", 24, { aud: "fol", to: ["bob"] })).catch(() => {});
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "stories/" + sid(6)), Object.assign(story("alice", 24, { aud: "fol", to: ["bob"] }))));
  const zoe = env.authenticatedContext("zoe").firestore();
  await check("STORY : réservée aux abonnés, un abonné la lit", getDoc(doc(bob, "stories/" + sid(6))), true);
  await check("STORY : réservée aux abonnés, un autre pilote non", getDoc(doc(zoe, "stories/" + sid(6))), false);
  await check("STORY : liste publique", getDocs(query(collection(zoe, "stories"), where("aud", "==", "all"))), true);
  await check("STORY : liste réservée dont je fais partie", getDocs(query(collection(bob, "stories"), where("to", "array-contains", "bob"))), true);
  await check("STORY : toute la liste, refusé", getDocs(collection(zoe, "stories")), false);
  await env.cleanup();
  console.log(fails ? "\n" + fails + " ÉCHEC(S) sur " + n : "\nTOUT OK (" + n + " vérifications)");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
