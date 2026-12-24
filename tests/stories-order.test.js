"use strict";
/** Ordre des stories, stories MOTORAUTO, pastilles des défis et des succès, mode en ligne du jeu */
const { assert, read, ok } = require("./_helpers");
const h = read("js/home-stories.js"), p = read("js/social/pilot-stories.js"), m = read("js/social/story-maker.js"), r = read("firestore.rules"), c = read("css/components/motion.css");
ok("stories : les non vues devant, les vues à la fin, MOTORAUTO comprises", () => { assert(/all\.filter\(\(s\) => !s\.seen\)\.concat\(all\.filter\(\(s\) => s\.seen\)\)/.test(h)); assert(/const L = ordered\(\), i =/.test(h), "même ordre à la lecture"); });
ok("story MOTORAUTO : réservée aux administrateurs, de 1 à 31 jours, lisible sans compte", () => { assert(/aud == 'moto' && isAdmin\(\)/.test(r) && /hours <= 744/.test(r) && /allow read: if resource\.data\.aud == 'moto'/.test(r)); assert(/length: 31/.test(m) && /C\.isAdmin \? \[\["moto"/.test(m)); assert(/official/.test(p)); });
ok("pastilles : un succès n'allume plus « Défis personnels »", () => assert(!/data-badge-ready\][^,{]*\[href="#\/jouer\/defis"\]/.test(c) && /data-badge-ready\], \[data-chal-ready\]\) \.hub-tile\[href="#\/jouer\/communaute"\]/.test(c)));
ok("jeu : en ligne, une panne passagère ne fait plus basculer en mode local", () => assert(/if \(!LOCAL_OK\)/.test(read("js/game/game-api.js"))));
