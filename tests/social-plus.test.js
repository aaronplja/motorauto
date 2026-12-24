"use strict";
/** Posts et commentaires (compteurs, réponses, mentions, vue), chat (écriture, pack), bannière, e-mail de bon retour, cloche */
const { assert, read, ok } = require("./_helpers");
const p = read("js/social/posts.js"), r = read("firestore.rules"), st = read("js/chat/tk-store.js");
ok("fil : 10 posts, puis « Plus », en longueur ou en grille", () => { assert(/PAGE = 10/.test(p) && /#posts-end/.test(p) && !/rootMargin: "900px"/.test(p)); const h = read("pages/home.html"); assert(/data-fv="list"/.test(h) && /data-fv="grid"/.test(h) && /id="posts-end" hidden>Plus</.test(h)); });
ok("posts : les quatre compteurs sont affichés", () => ["p.nLikes | 0", "p.nShares | 0", "p.nSaves | 0", '"com", "Commenter", c'].forEach((x) => assert(p.includes(x), x)));
ok("règles : enregistrements et partages comptés d'une unité, avec leur document", () => { assert(/hasOnly\(\['nSaves'\]\)/.test(r) && /hasOnly\(\['nShares'\]\)/.test(r) && /match \/post_shares\/\{sid\}/.test(r)); assert(/request\.resource\.data\.n == true && resource == null/.test(r)); });
ok("règles : j'aime d'un commentaire et réponse au même post", () => assert(/match \/comment_likes\/\{lid\}/.test(r) && /get\(comDoc\(request\.resource\.data\.parent\)\)\.data\.post == request\.resource\.data\.post/.test(r)));
ok("règles : « en train d'écrire » autorisé partout où le « vu » l'est", () => assert.strictEqual((r.match(/get\('w', false\) is bool/g) || []).length, 4));
ok("chat : l'écriture est limitée et respecte la présence masquée", () => assert(/BEAT = 4000/.test(st) && /isHidden\(\)\) return/.test(st)));
ok("pack : envoi dans un chat, accepté par les règles", () => { assert(/tcg-chat/.test(read("js/game/cards.js")) && /'post', 'story', 'pack'/.test(r) && /data-tk="pack"/.test(read("js/chat/tk-view.js"))); });
ok("message privé répété : prévient à chaque fois", () => assert(/ch\.type === "modified" && !x\.read/.test(read("js/common.js"))));
ok("e-mail de bon retour désactivé par défaut", () => { assert(/back: pd\.emailBack === true/.test(read("functions/mail-functions.js")) && /!who\.back/.test(read("functions/mail-functions.js")) && /emailBack === true/.test(read("js/app.js"))); });
ok("cloche : pas d'animation d'ouverture rejouée à la fermeture", () => assert(/\.adv-panel\)\[hidden\] \{ animation: none;/.test(read("css/components/harmony.css"))));
