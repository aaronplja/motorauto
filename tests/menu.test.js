"use strict";
/** Menu en haut à droite : préparé d'avance, croix à la hauteur des boutons du haut */
const { assert, read, ok } = require("./_helpers");
const n = read("js/nav.js"), c = read("css/pages/campaign.css");
ok("menu : contenu préparé avant l'ouverture et jamais refait pour rien", () => assert(/if \(h !== made\)/.test(n) && /requestIdleCallback/.test(n)));
ok("menu : la croix reprend la hauteur et la taille du bouton du haut, aussi après une rotation", () => { assert(/--mx-t", Math\.max\(4, r\.top\)/.test(n) && /addEventListener\("resize", \(\) => \{ if \(isOpen\(\)\) line\(\); \}\)/.test(n)); assert(/\.me-close \{ top: var\(--mx-t/.test(c)); });
ok("menu : ouvrir ne bloque plus le défilement par un recalcul de toute la page", () => assert(!/body\.me-open \{ overflow/.test(read("css/themes/refonte.css"))));
