"use strict";
/** Clavier : Android redimensionne la page, ailleurs la hauteur est mesurée */
const { assert, read, ok } = require("./_helpers");
ok("clavier Android : la page demande à être redimensionnée", () => assert(/Android[^<]*interactive-widget=resizes-content[^<]*kb-resize/.test(read("index.src.html"))));
ok("clavier Android : le chat ne devine plus la hauteur et retire la marge basse", () => { const m = read("js/chat/tk-main.js"); assert(/if \(kb \|\| !vv \|\| fit\) return/.test(m) && /toggle\("chat-kb", on && peak - innerHeight > 120/.test(m)); });
