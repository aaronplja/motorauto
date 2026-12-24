"use strict";
/** Série 2 lot 1 : sécurité et dette technique (TECH-1xx) */
const { fs, path, assert, jsFiles, read, ok } = require("./_helpers");

// TECH-108 : toute minuterie rapide passe par timers.js (pause en arrière-plan) ; les 3 sondages globaux sont espacés
ok("minuteries : timers.js chargé avant les autres scripts, sondages globaux espacés", () => {
  const src = read("index.src.html");
  assert(src.indexOf("js/timers.js") > -1 && src.indexOf("js/timers.js") < src.indexOf("js/common.js"), "timers.js doit précéder common.js");
  assert(/setInterval\(\(\) => \{ if \(!document\.hidden\) tick\(\); \}, 4000\)/.test(read("js/game/fab-pack.js")) && !/setInterval/.test(read("js/chat/tk-room.js") + read("js/chat/tk-main.js")), "sondages espacés");
});

// ---- Série 2, lot 1 : sécurité et dette technique
ok("sécurité (TECH-205) : l'admin principal = claim { admin: true } ; l'adresse e-mail seule ne donne plus de droits (règles, Storage, fonctions, interface)", () => {
  assert(!/admin@motorauto\.fr/.test(read("firestore.rules").replace(/\/\/.*$/gm, "")), "firestore.rules");
  assert(!/admin@motorauto\.fr/.test(read("storage.rules").replace(/\/\/.*$/gm, "")), "storage.rules");
  assert(/function isSuper\(\)\s*\{ return signedIn\(\) && request\.auth\.token\.admin == true; \}/.test(read("firestore.rules")));
  assert(!/ADMIN_MAIL && caller\.token\.email_verified/.test(read("functions/index.js")) && !/adminMail && t\.email === adminMail/.test(read("functions/pro.js")), "fonctions");
  assert(!/emailVerified === true\) return true/.test(read("js/common.js")), "interface");
});
ok("vie privée : emailNotifs vit dans users/{uid}/private/prefs (règles, site, e-mails)", () => {
  const r = read("firestore.rules"); assert(/match \/private\/\{docId\}/.test(r) && /allow read, delete: if isOwner\(uid\)/.test(r), "règle private");
  const a = read("js/app.js"); assert(/collection\("private"\)\.doc\("prefs"\)\.set\(\{ emailNotifs/.test(a), "écriture privée");
  assert(!/mods: profile\.mods \|\| "", emailNotifs/.test(a), "le profil public ne porte plus emailNotifs");
  assert(/collection\("private"\)\.doc\("prefs"\)/.test(read("functions/mail-functions.js")), "lecture côté e-mails");
});
ok("CSP : directives sûres appliquées (object, base, frame-ancestors, form-action) + politique complète en observation", () => {
  const v = JSON.parse(read("vercel.json")), all = v.headers.flatMap((h) => h.headers), enf = all.find((x) => x.key === "Content-Security-Policy");
  assert(enf && /object-src 'none'/.test(enf.value) && /frame-ancestors 'self'/.test(enf.value) && /base-uri 'self'/.test(enf.value), "CSP bloquante");
  assert(all.some((x) => x.key === "Content-Security-Policy" && /script-src/.test(x.value)), "CSP complète appliquée (TECH-206)");
});
ok("App Check : prêt côté site (clé vide = désactivé) et côté fonctions (ENFORCE_APPCHECK)", () => {
  assert(/APPCHECK_SITE_KEY = ""/.test(read("js/firebase-init.js")) && /firebase-app-check-compat\.js/.test(read("index.src.html")));
  assert(/enforceAppCheck: APPCHECK_ENFORCED/.test(read("functions/index.js")));
});
ok("build : esbuild épinglé (exact) et vérification ignorée si la version diffère", () => {
  assert(/"esbuild": "\d+\.\d+\.\d+"/.test(read("package.json")), "version exacte");
  assert(/SAME_ESBUILD/.test(read("scripts/build.js")));
});
ok("emojis du HTML statique remplacés par des SVG au build", () => {
  const h = read("index.html"); assert((h.match(/class="mi-w"/g) || []).length >= 10, "icônes à la source");
});
ok("CI : un job de parcours navigateur (journeys)", () => { const w = read("docs/ci/tests.yml"); assert(/journeys:/.test(w) && /test:journeys/.test(w) && /playwright install/.test(w)); });

// CSP : plus de « unsafe-inline » pour les scripts ; chaque script en ligne est autorisé par son empreinte (réécrite par scripts/build.js)
ok("CSP : script-src sans unsafe-inline, une empreinte SHA-256 par script en ligne (index.html, chat.html)", () => {
  const crypto = require("crypto"), vj = read("vercel.json"), m = /script-src ([^;]*)/.exec(vj);
  assert(m, "script-src absent"); assert(!/unsafe-inline/.test(m[1]), "unsafe-inline encore présent dans script-src");
  const re = /<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi;
  ["index.html", "chat.html"].forEach((f) => {
    const s = read(f); let x;
    while ((x = re.exec(s))) {
      if (/type\s*=\s*["']?application\/(ld\+)?json/i.test(x[1]) || !x[2].trim()) continue;
      const h = "'sha256-" + crypto.createHash("sha256").update(x[2], "utf8").digest("base64") + "'";
      assert(m[1].indexOf(h) >= 0, f + " : empreinte manquante (lance node scripts/build.js) : " + x[2].slice(0, 50));
    }
  });
  assert(!/ on(click|error|load)=/.test(read("js/garage-tools.js")), "gestionnaire en ligne dans garage-tools.js");
});
