"use strict";
const { assert, ok, read } = (() => { const h = require("./_helpers.js"), fs = require("fs"), path = require("path"); return { assert: require("assert"), ok: h.ok, read: (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8") }; })();
ok("entraînement : un fichier par jeu, la bataille a sa page", () => {
  const h = read("index.src.html"); ["train", "quiz", "devine", "plusmoins", "duel", "card-battle"].forEach((f) => assert(h.includes(`js/game/${f}.js`), f)); assert(!/minigames/.test(h));
  assert(/name: "battle", re: /.test(read("js/router.js")) && /id="page-battle"/.test(read("pages/battle.html"))); assert(/"#\/bataille"/.test(read("js/social/spotlight.js")) && /"battle":/.test(read("js/guides.js")));
});
ok("profil : niveau, badges et vitrine dans la même fenêtre, plus de jauge ni de rangée de boutons", () => {
  const h = read("pages/pilot.html"), g = read("js/garage-extra.js"); assert(!/data-fv-go/.test(h) && !/Voiture actuelle/.test(h)); const c = read("js/social/carac.js"); ["niveau", "badges", "vitrine", "chronos", "ecurie"].forEach((x) => assert(c.includes(`["${x}", "`), x)); assert(/data-carac="niveau"/.test(h) && !/stats-modal|show-stats/.test(read("index.src.html") + h)); assert(!/Sa jauge|pub-gauge/.test(g));
});
ok("profil : la voiture actuelle et la même voiture publiée ne font qu'une fiche, en premier", () => {
  global.window = { MA: {}, addEventListener() {} }; global.document = { addEventListener() {} }; require("../js/social/profile-garage.js"); const m = window.MA.pgarage.merge, safe = (u) => (/^https:/.test(u || "") ? u : "");
  const l = m({ currentCar: "M3 E46", mods: "Ligne\nVolant", carPhoto: "https://a/x.jpg" }, [{ id: "1", name: "Clio 2" }, { id: "2", name: "BMW M3 E46", mods: "Ligne", photos: [] }], safe);
  assert.strictEqual(l.length, 2); assert(l[0].id === "2" && l[0].now && l[0].photos.length === 1); assert.deepStrictEqual(l[0].mods, ["Ligne", "Volant"]);
  const o = m({ currentCar: "Golf 7 GTI" }, [{ id: "1", name: "Clio 2" }], safe); assert(o.length === 2 && o[0].now && !o[0].id); assert.strictEqual(m({ currentCar: "Projet Principal" }, [], safe).length, 0);
  delete global.window; delete global.document;
});
ok("chat : une couleur d'accent par conversation, posée sur la conversation seulement", () => { const b = read("js/chat/tk-bg.js"); assert(/accent\(el, key\)/.test(b) && /data-pal=/.test(b) && !/documentElement\.style\.setProperty/.test(b)); });
ok("catalogue : voitures et moteurs en couverture, étoile partout, Comparer sur l'accueil du catalogue et plus sur les fiches", () => {
  const a = read("js/app.js"), c = read("js/catalogue/cathub.js"); assert(/MA\.magCard\(\{ href: "#\/voiture\/"/.test(a) && /MA\.magCard\(\{ href: "#\/moteur\/"/.test(c) && /tile\("#\/comparer"/.test(c));
  assert(!/toggle-compare|compare-tray|compareIds/.test(a + read("index.src.html") + read("js/pages-off.js"))); assert(/carsById\.has\(id\)/.test(a.slice(a.indexOf("const carFavs"), a.indexOf("const carFavs") + 90)), "les moteurs favoris ne comptent pas comme voitures");
});
ok("couleur de page : enregistrée dans profile_extra, règles et site d'accord, le reste du profil n'est pas effacé", () => {
  const e = read("js/social/profile-extra.js"), f = read("firestore.rules"); ["c1", "c2", "cd", "cb"].forEach((k) => assert(new RegExp("get\\('" + k + "'").test(f) && new RegExp("\\b" + k + ": .*o").test(e), k)); assert((e.match(/\{ merge: true \}/g) || []).length === 2);
});
ok("bannière de profil : la photo n'apparaît qu'une fois décodée, en fondu ; animations réduites respectées", () => {
  const p = read("js/social/pilot-profile.js"), c = read("css/components/pages-profil.css"); assert(/im\.decode\(\)\.then\(put/.test(p) && /window\.MA\.cover\(cv, cu, userId\)/.test(read("js/app.js")) && /@keyframes pflIn/.test(c) && /if \(!calm\(\)\)/.test(p));
});
