/** Campagne : données des chapitres cohérentes, étoiles, déblocage : node tests/campaign.test.js */
"use strict";
const D = require("../js/game/campaign-data.js");
let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log("FAIL:", m); } };
const ids = new Set(), isos = new Set();
D.CHAPTERS.forEach((ch) => {
  ok(!ids.has(ch.id), ch.id + " : identifiant de chapitre unique"); ids.add(ch.id);
  ok(!isos.has(ch.iso), ch.iso + " : un seul chapitre par pays"); isos.add(ch.iso);
  ok(/^[A-Z]{3}$/.test(ch.iso) && Math.abs(ch.lat) <= 90 && Math.abs(ch.lon) <= 180 && /^#[0-9a-f]{6}$/i.test(ch.color), ch.id + " : coordonnées, pays et couleur valides");
  ok(ch.name && ch.blurb, ch.id + " : nom et texte");
  const tid = new Set();
  ch.trials.forEach((t) => {
    ok(!tid.has(t.id) && t.id.indexOf(ch.id + "-") === 0, t.id + " : identifiant d'épreuve unique et préfixé");
    tid.add(t.id);
    ok(t.title && t.sub, t.id + " : titre et sous-titre");
    if (t.type === "quiz") {
      ok(t.qs.length >= 3, t.id + " : au moins 3 questions");
      t.qs.forEach((q, i) => ok(q.q.length > 10 && q.a.length === 4 && new Set(q.a).size === 4 && q.a.every((x) => x && x.length < 60), t.id + " q" + (i + 1) + " : 4 réponses distinctes"));
    } else if (t.type === "vf") {
      ok(t.items.length >= 3 && t.items.every((x) => x.q.length > 10 && typeof x.ok === "boolean"), t.id + " : affirmations vrai ou faux valides");
    } else if (["guess", "pm", "old"].includes(t.type)) ok(t.country === ch.id, t.id + " : jeu tiré du catalogue du pays");
    else if (t.type === "battle") ok(["easy", "normal", "hard"].includes(t.level), t.id + " : niveau de bataille connu");
    else ok(false, t.id + " : type d'épreuve inconnu (" + t.type + ")");
  });
});
D.CHAPTERS.forEach((c) => ok(c.trials.length >= 20, c.id + " : au moins 20 épreuves (" + c.trials.length + ")"));
D.CHAPTERS.forEach((c) => ok(c.trials.filter((t) => t.type === "battle").length >= 4 && new Set(c.trials.map((t) => t.type)).size >= 5, c.id + " : variété des jeux"));
// étoiles
ok(D.quizStars(5, 5) === 3 && D.quizStars(4, 5) === 2 && D.quizStars(3, 5) === 1 && D.quizStars(2, 5) === 0, "étoiles de quiz (5 questions)");
ok(D.quizStars(4, 4) === 3 && D.quizStars(3, 4) === 2 && D.quizStars(2, 4) === 0, "étoiles de quiz (4 questions)");
ok(D.battleStars(3, 0) === 3 && D.battleStars(2, 0) === 2 && D.battleStars(2, 1) === 1 && D.battleStars(3, 2) === 1 && D.battleStars(2, 2) === 0 && D.battleStars(1, 3) === 0, "étoiles de bataille");
// déblocage dans l'ordre
const fr = D.byId("fr");
ok(D.unlocked(fr, 0, {}) && !D.unlocked(fr, 1, {}) && D.unlocked(fr, 1, { "fr-1": 1 }) && !D.unlocked(fr, 2, { "fr-1": 3 }), "épreuves débloquées dans l'ordre");
ok(!D.chapterDone(fr, { "fr-1": 3 }) && D.chapterDone(fr, Object.fromEntries(fr.trials.map((t) => [t.id, 1]))), "chapitre terminé quand toutes les épreuves sont validées");
ok(D.chapterStars(fr, { "fr-1": 3, "fr-2": 2, "zz": 3 }) === 5, "étoiles d'un chapitre");
const bsA = D.battleSetup(fr, fr.trials.find((t) => t.type === "battle")), bsB = D.battleSetup(fr, fr.trials[fr.trials.length - 1]), bsC = D.battleSetup(D.byId("se"), D.byId("se").trials[19]);
ok(bsA.skill < bsB.skill && bsA.bias < bsB.bias && bsB.skill < bsC.skill && bsC.skill <= 0.75, "l'IA se durcit au fil de l'histoire");
const it = D.byId("it");
ok(D.canPlay(fr, {}) && D.canPlay(it, {}), "rien en cours : tous les chapitres sont ouverts");
ok(D.current({ "fr-1": 2 }).id === "fr" && D.canPlay(fr, { "fr-1": 2 }) && !D.canPlay(it, { "fr-1": 2 }), "un chapitre commencé verrouille les autres");
ok(D.current(Object.fromEntries(fr.trials.map((t) => [t.id, 1]))) === null && D.canPlay(it, Object.fromEntries(fr.trials.map((t) => [t.id, 1]))), "chapitre terminé : les autres se rouvrent");
// difficultés : 4 niveaux, identifiants distincts, déblocage par niveau, histoires
const S = require("../js/game/campaign-story.js");
ok(D.LEVELS.map((l) => l.id).join() === "easy,medium,hard,expert", "4 difficultés");
D.CHAPTERS.forEach((ch) => {
  const all = new Set();
  D.LEVELS.forEach((L) => {
    const ts = D.trialsOf(ch, L.id); ok(ts.length === ch.trials.length && ts.every((x) => x.diff === L.id && x.chId === ch.id), ch.id + "/" + L.id + " : épreuves marquées");
    ts.forEach((x) => { ok(!all.has(x.id), x.id + " : identifiant unique entre difficultés"); all.add(x.id); });
    const s = S.of(ch.id, L.id); ok(s && s.t && s.i && s.o && s.a.length === 3 && s.a.every((a) => a[0] && a[1]), ch.id + "/" + L.id + " : histoire complète");
  });
  ok(new Set(D.LEVELS.map((L) => S.of(ch.id, L.id).i)).size === 4, ch.id + " : une histoire différente par difficulté");
  ok(ch.trials[0].id === ch.id + "-1", ch.id + " : Facile garde les anciens identifiants");
});
ok(D.levelUnlocked("easy", {}) && !D.levelUnlocked("medium", {}) && !D.levelUnlocked("expert", {}), "seule Facile est ouverte au départ");
const allEasy = Object.fromEntries(D.CHAPTERS.flatMap((c) => D.trialsOf(c, "easy").map((x) => [x.id, 1])));
ok(D.levelUnlocked("medium", allEasy) && !D.levelUnlocked("hard", allEasy), "Moyen s'ouvre quand tous les pays sont finis en Facile");
const almost = Object.assign({}, allEasy); delete almost["se-20"];
ok(!D.levelUnlocked("medium", almost), "un seul pays non terminé garde Moyen fermé");
ok(!D.canPlay(fr, {}, "medium") && D.canPlay(fr, allEasy, "medium"), "on ne joue pas une difficulté fermée");
ok(D.canPlay(fr, { "fr-1~m": 1 }, "medium") === false, "difficulté fermée : jouer impossible même si une étoile traîne");
const startedM = Object.assign({}, allEasy, { "fr-1~m": 2 });
ok(D.current(startedM).lv === "medium" && D.canPlay(fr, startedM, "medium") && !D.canPlay(it, startedM, "medium") && !D.canPlay(fr, startedM, "easy"), "une histoire commencée verrouille les autres pays et difficultés");
const sk = (lv) => D.battleSetup(fr, D.trialsOf(fr, lv).find((x) => x.type === "battle")).skill;
ok(sk("easy") < sk("medium") && sk("medium") < sk("hard") && sk("hard") < sk("expert") && sk("expert") <= 0.9, "l'IA se durcit avec la difficulté");
ok(D.quizStars(3, 5, 0.5) === 1 && D.quizStars(3, 5, 0.8) === 0 && D.quizStars(4, 5, 0.8) === 1 && D.quizStars(5, 5, 0.8) === 3, "seuils d'étoiles par difficulté");
console.log(fails ? fails + " ÉCHEC(S) sur " + n : "OK " + n + " vérifications (campagne)");
process.exit(fails ? 1 : 0);
