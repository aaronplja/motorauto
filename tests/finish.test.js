/** Finitions : fenêtres au centre, menu, page À propos, comparateur. */
const { assert, read, ok } = require("./_helpers");
const f = read("css/components/finish.css"), h = read("index.src.html");
ok("menu : MOTORAUTO PRO est la première ligne, pour tout le monde", () => assert(/const rows = \[\s*row\("#\/pro"/.test(read("js/nav.js"))));
ok("fenêtres : au centre sur téléphone, volets du bas compris", () => assert(/html \.modal-layer \{ align-items: center;/.test(f) && /:is\(\.pe-layer, \.duel-sheet, #report-sheet\) \{ align-items: center;/.test(f)));
ok("les finitions passent après les autres styles, avant harmony", () => { const a = h.indexOf("finish.css"); assert(a > h.indexOf("css/pages/admin.css") && a < h.indexOf("harmony.css")); });
ok("à propos : les chiffres viennent du catalogue, plus d'éléments disparus", () => assert(!/stat-cars/.test(read("js/about.js") + read("js/app.js")) && /C\.cars/.test(read("js/about.js"))));
ok("comparateur : fermé quand on change de page", () => assert(/leave: \(\) => \{[^}]*compare-modal/.test(read("js/catalogue/compare-share.js"))));
