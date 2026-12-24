"use strict";
/** Stories : réponse et réaction, rangée bord à bord, icône d'installation, règles de fluidité */
const { assert, read, ok } = require("./_helpers");
const ps = read("js/social/pilot-stories.js"), st = read("js/stories.js"), sw = read("firebase-messaging-sw.js");
ok("story : répondre et réagir envoient un message privé à l'auteur", () => assert(/type: "private", id: s\.uid/.test(ps) && /data-ps-emo/.test(ps) && /data-ps-say/.test(ps)));
ok("story : la lecture attend pendant l'écriture", () => assert(/paused \|\| held \|\| typing/.test(st)));
ok("accueil : la rangée de stories va d'un bord à l'autre", () => assert(/> \.home-stories \{[^}]*width: 100%[^}]*padding-inline: var\(--hs-pad\) !important/.test(read("css/components/stories.css"))));
ok("installation : le manifeste et les icônes ne sortent jamais du cache", () => assert(/manifest/.test(sw) && /icon-petrole-192/.test(sw) && !/icon-192\.png/.test(sw)));
ok("fluidité : pas de body:has(…) ni de [class*=\"dock\"] (tout le site était recalculé à chaque changement)", () => ["css/components/nudge.css", "css/components/float.css", "css/system.css", "css/base/ui-kit.css"].forEach((f) => assert(!/body:has\(|\[class\*="dock"\]/.test(read(f)), f)));
