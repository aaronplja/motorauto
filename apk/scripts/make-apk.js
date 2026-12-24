#!/usr/bin/env node
/**
 * MOTORAUTO — fabrique « motorauto.apk » (icône MOTORAUTO, nom propre) en une commande.
 *   node scripts/make-apk.js            APK de test installable tout de suite (debug)
 *   node scripts/make-apk.js release    APK signé si keystore.properties existe, + bundle .aab pour le Play Store
 * Étapes : site -> www, cap sync, icônes (assets/), correctif du projet Android (nom du fichier, nom affiché, barre de navigation transparente), Gradle, copie dans apk/.
 */
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const root = path.join(__dirname, ".."), android = path.join(root, "android");
const release = process.argv[2] === "release";
const run = (cmd, cwd) => { console.log("\n> " + cmd); cp.execSync(cmd, { cwd: cwd || root, stdio: "inherit" }); };

if (!fs.existsSync(android)) run("npx cap add android");
run("node scripts/build-web.js");
run("npx cap sync android");
run("npx capacitor-assets generate --android --iconBackgroundColor #0b0d12 --iconBackgroundColorDark #0b0d12 --splashBackgroundColor #0b0d12 --splashBackgroundColorDark #0b0d12");

// 1) nom du fichier : motorauto.apk / motorauto.aab (au lieu de app-debug.apk)
const gradle = path.join(android, "app", "build.gradle");
let g = fs.readFileSync(gradle, "utf8");
if (g.indexOf("MOTORAUTO-NOM-FICHIER") < 0) {
  g += `
// MOTORAUTO-NOM-FICHIER : le fichier produit s'appelle toujours motorauto.apk
android.applicationVariants.all { variant ->
    variant.outputs.all { output ->
        outputFileName = "motorauto.apk"
    }
}
`;
  fs.writeFileSync(gradle, g);
  console.log("build.gradle : nom de fichier motorauto.apk");
}
// 2) nom affiché sous l'icône
const strings = path.join(android, "app", "src", "main", "res", "values", "strings.xml");
if (fs.existsSync(strings)) {
  let s = fs.readFileSync(strings, "utf8");
  s = s.replace(/(<string name="app_name">)[^<]*(<\/string>)/, "$1MOTORAUTO$2").replace(/(<string name="title_activity_main">)[^<]*(<\/string>)/, "$1MOTORAUTO$2");
  fs.writeFileSync(strings, s);
}

// 3) barre de navigation Android vraiment transparente : le site passe dessous, avec les gestes comme avec les trois boutons
const styles = path.join(android, "app", "src", "main", "res", "values", "styles.xml");
if (fs.existsSync(styles)) {
  const s = fs.readFileSync(styles, "utf8"), add = ["navigationBarColor\">@android:color/transparent", "enforceNavigationBarContrast\">false"].filter((x) => s.indexOf(x.split("\"")[0]) < 0).map((x) => `        <item name="android:${x}</item>\n`).join("");
  if (add) { fs.writeFileSync(styles, s.replace(/(<style name="AppTheme\.NoActionBar"[^>]*>\s*?\n)/, "$1" + add)); console.log("styles.xml : barre de navigation transparente"); }
}

const gw = process.platform === "win32" ? "gradlew.bat" : "./gradlew";
run(gw + (release ? " assembleRelease bundleRelease" : " assembleDebug"), android);

const outDir = path.join(android, "app", "build", "outputs");
const find = (dir, re, acc) => { acc = acc || []; if (!fs.existsSync(dir)) return acc; for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f); if (fs.statSync(p).isDirectory()) find(p, re, acc); else if (re.test(f)) acc.push(p); } return acc; };
const apks = find(path.join(outDir, "apk"), /\.apk$/).filter((p) => release ? /release/.test(p) : /debug/.test(p));
if (!apks.length) { console.error("APK introuvable dans " + outDir); process.exit(1); }
fs.copyFileSync(apks[0], path.join(root, "motorauto.apk"));
console.log("\nOK  apk/motorauto.apk");
if (release) { const b = find(path.join(outDir, "bundle"), /\.aab$/)[0]; if (b) { fs.copyFileSync(b, path.join(root, "motorauto.aab")); console.log("OK  apk/motorauto.aab (à envoyer au Play Store)"); } }
