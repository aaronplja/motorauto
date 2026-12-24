"use strict";
/** Fiches proposées par les abonnés PRO, thèmes néon, logo et photos des notifications */
const { assert, read, ok } = require("./_helpers");
const a = read("js/pro-admin.js"), p = read("js/pro.js"), r = read("firestore.rules"), b = read("scripts/build.js"), c = read("js/common.js");
ok("PRO : l'abonné propose, seul un administrateur accepte ; rien n'est publié tout seul", () => {
  const z = r.slice(r.indexOf("match /pro_proposals/{pid}"), r.indexOf("match /pro_subs/{uid}"));
  assert(/proActive\(\) && validProposal\(\)/.test(z) && /isAdmin\(\) && request\.resource\.data\.diff/.test(z) && /status in \['accepted', 'refused'\]/.test(z)); assert(/d\.status == 'pending'/.test(r) && /return isAdmin\(\)[\s\S]{0,400}proFiche\(d\)/.test(r.slice(r.indexOf("function validProMod()"))));
  assert(/member\(\) \? "pro_proposals" : "pro_mods"/.test(a) && /data-mp-propose/.test(p) && /data-mp-props/.test(p));
});
ok("PRO : champs envoyés = champs acceptés par les règles", () => {
  const list = r.slice(r.indexOf("function validProposal()")).match(/hasOnly\(\[([^\]]+)\]/)[1].match(/'(\w+)'/g).map((x) => x.slice(1, -1));
  ["carId", "cat", "sub", "title", "description", "gain", "difficulty", "cost", "compat", "risks", "homolog", "engineKey", "status", "uid", "name", "note", "createdAt", "updatedAt"].forEach((k) => assert(list.includes(k), k));
  ["order", "author", "reviewedByName"].forEach((k) => assert(!list.includes(k), k));
});
ok("PRO : l'éditeur ne charge plus toute l'administration", () => assert(/proed: \["js\/pro-admin\.js"\]/.test(b) && /load\("proed"\)/.test(p) && /load\("proed"\)/.test(read("js/lazy.js"))));
ok("néon : deux fonds, quatre couleurs, trois lumières, posés avant le premier affichage", () => {
  const t = read("pages/modals/theme.html"), h = read("index.src.html"); ["neon-noir", "neon-blanc"].forEach((x) => assert(t.includes('data-set-theme="' + x + '"') && h.includes(x) && c.includes(x))); assert.strictEqual((t.match(/data-set-neon=/g) || []).length, 4); assert.strictEqual((t.match(/data-set-halo=/g) || []).length, 3); assert(/data-neon/.test(h));
});
ok("notifications : photo ronde quelle que soit l'image, logo MOTORAUTO", () => { assert(/img\.notif-pic \{ position: absolute; inset: 0; width: 42px; height: 42px/.test(read("css/components/outing.css"))); assert(/n\.from === "MOTORAUTO"/.test(c) && /MA\.LOGO/.test(read("js/news.js")) && /MA\.LOGO/.test(read("js/notif-banner.js"))); });
