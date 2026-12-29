/** Finitions : fenêtres au centre, menu, page À propos, comparateur. */
const { assert, read, ok } = require("./_helpers");
const f = read("css/components/finish.css"), h = read("index.src.html");
ok("menu : MOTORAUTO PRO est la première ligne, pour tout le monde", () => { const v = read("js/nav.js"); assert(v.indexOf('href="#/pro"') > 0 && v.indexOf('href="#/pro"') < v.indexOf('class="me-tiles"')); });
ok("fenêtres : au centre sur téléphone, volets du bas compris", () => assert(/html \.modal-layer \{ align-items: center;/.test(f) && /:is\(\.pe-layer, #report-sheet\) \{ align-items: center;/.test(f)));
ok("les finitions passent après les autres styles, avant harmony", () => { const a = h.indexOf("finish.css"); assert(a > h.indexOf("css/pages/admin.css") && a < h.indexOf("harmony.css")); });
ok("à propos : les chiffres viennent du catalogue, plus d'éléments disparus", () => assert(!/stat-cars/.test(read("js/about.js") + read("js/app.js")) && /C\.cars/.test(read("js/about.js"))));
ok("comparateur : une vraie page, vidée quand on la quitte", () => assert(/id="page-compare"/.test(read("pages/compare.html")) && /leave: \(\) => \{[^}]*compare-root/.test(read("js/catalogue/compare-page.js"))));
