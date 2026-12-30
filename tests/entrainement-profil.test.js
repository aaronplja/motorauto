"use strict";
const { assert, ok, read } = (() => { const h = require("./_helpers.js"), fs = require("fs"), path = require("path"); return { assert: require("assert"), ok: h.ok, read: (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8") }; })();
ok("entraînement : un fichier par jeu, la bataille a sa page", () => {
  const h = read("index.src.html"); ["train", "quiz", "devine", "plusmoins", "duel", "card-battle"].forEach((f) => assert(h.includes(`js/game/${f}.js`), f)); assert(!/minigames/.test(h));
  assert(/name: "battle", re: /.test(read("js/router.js")) && /id="page-battle"/.test(read("pages/battle.html"))); assert(/"#\/bataille"/.test(read("js/social/spotlight.js")) && /"battle":/.test(read("js/guides.js")));
});
ok("profil : niveau, badges et vitrine dans la même fenêtre, plus de jauge ni de rangée de boutons", () => {
  const h = read("pages/pilot.html"), g = read("js/garage-extra.js"); assert(!/data-fv-go/.test(h) && !/Voiture actuelle/.test(h)); ["niveau", "badges", "vitrine", "chronos", "ecurie"].forEach((x) => assert(h.includes(`data-cp="${x}"`), x)); assert(!/Sa jauge|pub-gauge/.test(g));
});
ok("profil : la voiture actuelle et la même voiture publiée ne font qu'une fiche, en premier", () => {
  global.window = { MA: {}, addEventListener() {} }; global.document = { addEventListener() {} }; require("../js/social/profile-garage.js"); const m = window.MA.pgarage.merge, safe = (u) => (/^https:/.test(u || "") ? u : "");
  const l = m({ currentCar: "M3 E46", mods: "Ligne\nVolant", carPhoto: "https://a/x.jpg" }, [{ id: "1", name: "Clio 2" }, { id: "2", name: "BMW M3 E46", mods: "Ligne", photos: [] }], safe);
  assert.strictEqual(l.length, 2); assert(l[0].id === "2" && l[0].now && l[0].photos.length === 1); assert.deepStrictEqual(l[0].mods, ["Ligne", "Volant"]);
  const o = m({ currentCar: "Golf 7 GTI" }, [{ id: "1", name: "Clio 2" }], safe); assert(o.length === 2 && o[0].now && !o[0].id); assert.strictEqual(m({ currentCar: "Projet Principal" }, [], safe).length, 0);
  delete global.window; delete global.document;
});
ok("chat : une couleur d'accent par conversation, posée sur la conversation seulement", () => { const b = read("js/chat/tk-bg.js"); assert(/accent\(el, key\)/.test(b) && /data-pal=/.test(b) && !/documentElement\.style\.setProperty/.test(b)); });
