/** Pages désactivées par l'administrateur : adresse bloquée, boutons masqués, droits d'écriture. */
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm"), rd = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
let closed = null, css = ""; const el = { set textContent(v) { css = v; } }, store = {};
const win = { MA: {}, Router: { setClosed: (f) => { closed = f; }, register() {}, current: () => null, refresh() {} } };
vm.runInNewContext(rd("js/pages-off.js"), { window: win, document: { getElementById: () => null, createElement: () => el, head: { appendChild() {} } }, localStorage: { getItem: (k) => store[k] || null, setItem(k, v) { store[k] = v; } } });
assert(closed({ path: "/catalogue/circuits" }) === "Circuits" && closed({ path: "/catalogue/circuits/" }), "circuits désactivés par défaut");
["/", "/catalogue", "/clubs", "/circuit/spa", "/admin/pages"].forEach((p) => assert(!closed({ path: p }), p));
assert(css.includes('a[href="#/catalogue/circuits"]') && /display: none/.test(css), "bouton masqué");
win.MA.pages.list.forEach((x) => x[3].forEach((p) => assert(!["/", "/admin", "/reglages", "/catalogue", "/jouer", "/chat"].includes(p), "page essentielle : " + p)));
assert(/match \/site_settings\/pages \{\s+allow read: if true;\s+allow write: if isAdmin\(\)/.test(rd("firestore.rules")), "écriture réservée aux administrateurs");
console.log("pages-off OK");
