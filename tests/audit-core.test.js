"use strict";
/** Régressions de l'audit « perfection PC + mobile » : marque, contrastes, défis, traductions */
const { fs, path, assert, jsFiles, read, ok } = require("./_helpers");
let n = 0;


// 1. marque jamais écrite deux fois (« Nissan Nissan Silvia S15 »)
const nameOfSrc = (f) => { const m = read(f).match(/const nameOf = (\(c\) => \{[^\n]*\});/); assert(m, f + " : nameOf introuvable"); return eval("(" + m[1] + ")"); };
["js/catalogue/car-of-day.js", "js/catalogue/fiche-plus.js"].forEach((f) => ok("nameOf sans doublon : " + f, () => {
  const nameOf = nameOfSrc(f);
  assert.strictEqual(nameOf({ brand: "Nissan", model: "Nissan Silvia S15" }), "Nissan Silvia S15");
  assert.strictEqual(nameOf({ brand: "Mazda", model: "Mazda MX-5 Miata (NA)" }), "Mazda MX-5 Miata");
  assert.strictEqual(nameOf({ brand: "Peugeot", model: "205 GTI (1.9)" }), "Peugeot 205 GTI");
  assert.strictEqual(nameOf({ brand: "Seat", model: "Seatrick" }), "Seat Seatrick");   // pas de faux positif : il faut brand + espace
}));
ok("cartes : la marque n'est pas répétée dans le nom", () => assert(/model\.toLowerCase\(\)\.startsWith\(bl \+ " "\)\) model = model\.slice/.test(read("js/game/cards.js"))));

// 2. lisibilité : puces de la carte et paliers de succès
ok("puces de la carte : texte foncé sur fond translucide", () => assert(/\.mm-bar \.chip\.on \{[^}]*color: var\(--color-ink\)/.test(read("css/themes/refonte.css"))));
ok("paliers argent/or lisibles en clair et en sombre", () => { const c = read("css/components/plus.css"); assert(/\.ac-t\.silver b \{ color: #55657a; \}/.test(c) && /data-tone="dark"\] \.ac-t\.gold b/.test(c)); });

// 3. bouton « ? » : place réservée en haut à droite de l'en-tête
ok("bouton ? : marge réservée dans l'en-tête de page", () => assert(/\.page-head:has\(> \.guide-help\) > :not\(\.page-head-actions\):not\(\.guide-help\) \{ padding-right: 50px; \}/.test(read("css/components/guides.css"))));

// 4. défis : une réponse serveur vide ne fait plus planter la route
ok("défis : réponse sans « items » → message d'erreur, pas d'exception", () => assert(/Array\.isArray\(weekly\.items\)\) throw new Error/.test(read("js/game/play.js"))));

// 5. traductions : mêmes {0}/{1} dans les 4 langues, aucune valeur vide
const dict = (l) => { const m = []; new Function("window", read("js/i18n/" + l + ".js"))({ __MA_DICT: m }); const o = {}; m.forEach((e) => Object.assign(o, e[1])); return o; };
const en = dict("en");
["es", "de", "it"].forEach((l) => ok("traductions " + l + " : gabarits {0} cohérents avec l'anglais", () => {
  const d = dict(l), ph = (s) => (String(s).match(/\{n?\d\}/g) || []).sort().join();
  Object.keys(en).forEach((k) => { if (d[k] === undefined) return; assert(String(d[k]).trim(), l + " : vide : " + k); assert.strictEqual(ph(d[k]), ph(en[k]), l + " : gabarit différent : " + k); });
}));

// 6. anti-spam du fil : règle Firestore présente
ok("règles : réponses du fil limitées par feed_rate", () => { const r = read("firestore.rules"); assert(/function feedRateOk\(\)/.test(r) && /kind != 'feed' \|\| feedRateOk\(\)/.test(r) && /match \/feed_rate\/\{uid\}/.test(r)); });

// 7. économie : packs -40 %, doublons x2 (option C)
const gc = require("../js/game-core.js");
ok("économie : packs -40 %, doublons plafonnés à 90, équilibre des raretés conservé", () => {
  assert.strictEqual(gc.PACKS.world.cost, 120);
  assert(Object.keys(gc.PACKS).every((k) => gc.PACKS[k].cost >= 10 && gc.PACKS[k].cost <= 450));
  assert.deepStrictEqual(["common", "rare", "epic", "legendary", "shiny"].map((r) => gc.RAR[r].dust), [4, 10, 25, 50, 90]);
  assert(gc.RAR.common.dust < gc.RAR.rare.dust && gc.RAR.rare.dust < gc.RAR.epic.dust && gc.RAR.epic.dust < gc.RAR.legendary.dust);
});

// 8. MOTORAUTO PRO : structure de départ, règles d'accès, aucun secret ni contenu technique dans le code
ok("PRO : catégories de départ complètes, ids uniques, aucun contenu technique", () => {
  const w = {}; new Function("window", read("js/pro-cats.js"))(w);
  const c = w.MA_PRO_DEFAULT_CATS, ids = c.map((x) => x.id);
  ["freinages", "chassis", "suspensions", "liaison-au-sol", "aerodynamisme", "refroidissement", "moteur", "echappement", "boite-de-vitesses", "allegement"].forEach((k) => assert(ids.includes(k), "catégorie absente : " + k));
  assert.strictEqual(new Set(ids).size, ids.length);
  c.forEach((x) => { const s = x.subs.map((y) => y.id); assert.strictEqual(new Set(s).size, s.length, "sous-catégories en double : " + x.id); assert(x.subs.length >= 3); });
  assert(c.find((x) => x.id === "moteur").subs.some((y) => y.id === "swap-moteur"));
  assert(/professionnel/.test(w.MA_PRO_WARNING) && /homologation/.test(w.MA_PRO_WARNING));
});
ok("PRO : règles Firestore — abonnement écrit par le serveur seul, fiches publiées pour les abonnés actifs, écriture admin", () => {
  const r = read("firestore.rules");
  assert(/match \/pro_subs\/\{uid\}[\s\S]*?allow write: if false;/.test(r));
  assert(/match \/pro_mods\/\{mid\}[\s\S]*?resource\.data\.status == 'published' && proActive\(\)/.test(r));
  assert(/allow create, update: if validProMod\(\);/.test(r) && /function validProMod\(\) \{[\s\S]*?isAdmin\(\)/.test(r));
  assert(/accessUntil > request\.time/.test(r));
});
ok("PRO : accès offert par un admin — règles, lecture client et écriture réservée aux admins", () => {
  const r = read("firestore.rules"), pro = read("js/pro.js"), adm = read("js/pro-admin.js");
  assert(/function proGiftOk\(uid\)[\s\S]*?pro_grants\/\$\(uid\)[\s\S]*?\.until > request\.time/.test(r));
  assert(/function proActive\(\) \{\s*return signedIn\(\) && \(proSubOk\(request\.auth\.uid\) \|\| proGiftOk\(request\.auth\.uid\)\);/.test(r));
  const g = r.match(/match \/pro_grants\/\{uid\} \{[\s\S]*?\n    \}/)[0];
  assert(/allow read: if isOwner\(uid\) \|\| isAdmin\(\);/.test(g) && /allow create, update: if isAdmin\(\)/.test(g) && /allow delete: if isAdmin\(\);/.test(g));
  assert(/pro_grants/.test(pro) && /kind: "gift"/.test(pro) && /pro_grants/.test(adm));
  assert(/pro_grants/.test(read("functions/delete-account.js")));
});
ok("accueil : déconnexion pendant le chargement du garage sans erreur (n.user.uid sur null)", () => {
  const g = read("js/garage-home.js");
  assert(!/C\.user\.uid/.test(g.replace(/const me = C\.user\.uid;/g, "")), "C.user.uid ne doit être lu qu'une fois, juste après un contrôle");
  assert(/if \(!C\.user\) return;\s*\/\/ déconnexion/.test(g));
});
ok("PRO : aucune clé secrète dans le code du site", () => {
  ["js/pro.js", "js/pro-admin.js", "js/pro-cats.js", "index.src.html"].forEach((f) => assert(!/sk_(live|test)_|whsec_|rk_(live|test)_/.test(read(f)), f));
});
ok("PRO : entrée unique dans la barre du haut + route + onglet admin", () => {
  const h = read("index.src.html"), rt = read("js/router.js");
  assert.strictEqual((h.match(/id="pro-btn"/g) || []).length, 1);
  assert(/name: "pro", re:/.test(rt) && /"jeu", "pro", "journal"/.test(rt) && /data-tab="pro"/.test(h));
});
ok("navigation : Chat remplace Communauté, « Moi » devient Pilotes (profil · garage · communauté · classement)", () => {
  const h = read("index.src.html"), rt = read("js/router.js"), nv = read("js/nav.js");
  assert(/data-touch="chat"/.test(h) && /data-touch="pilotes"/.test(h) && /data-nav="chat"/.test(h) && /data-nav="pilotes"/.test(h));
  assert(!/data-touch="community"|data-touch="me"|id="touch-me-btn"|id="nav-me-btn"|id="open-chat-btn"/.test(h), "anciens boutons supprimés");
  assert.strictEqual((h.match(/class="touch-bar-item/g) || []).length, 5, "5 entrées dans le dock");
  assert(/name: "pilotes", re:/.test(rt) && /const HEADS = /.test(rt) && !/PILOT_GROUPS|renderPilotBar|renderPlayBar|renderSectionTabs/.test(rt), "titre + retour, plus de barres d'accès rapide");
  ["community", "leaderboard", "pilot", "clubs"].forEach((r) => assert(new RegExp(r + ': "pilotes"').test(rt.match(/const NAV_OF = \{[^\n]*/)[0]), r + " → Pilotes"));
  ["hub-pilotes", "hub-clubs", "hub-classements"].forEach((x) => assert(rt.indexOf('"/communaute/' + x + '"') >= 0, "ancienne adresse " + x + " redirigée"));
  assert(/id="pub-settings-btn"[^>]*href="#\/reglages"/.test(h) && /pub-settings-btn/.test(read("js/social/profile-edit.js")), "engrenage Réglages dans le profil");
  assert(!/nav-me-btn|touch-me-btn/.test(nv));
  assert(/"data-s"/.test(read("js/i18n.js")), "libellés courts des onglets traduits");
});
ok("Jouer : écran d'entrée à 5 tuiles (Cartes · Boutique · Jeux · Échanges · Défis) ; Échanges est un seul onglet (lot 3)", () => {
  const rt = read("js/router.js"), h = read("index.src.html"), pl = read("js/game/play.js");
  assert(/id="play-hub-apercu"/.test(read("pages/play.html")) && ["cartes", "boutique", "minijeux", "echanges", "defis"].every((k) => pl.indexOf("#/jouer/" + k) >= 0), "écran d'entrée : 5 tuiles Cartes, Boutique, Jeux, Échanges, Défis");
  assert(/data-tab="minijeux"[^>]*><div id="play-hub-minijeux"/.test(read("pages/play.html")) && /group === "minijeux"/.test(pl));
});
ok("PRO : une seule page adaptative (offre sans accès, bandeau + explorateur avec accès), anciennes adresses redirigées", () => {
  const rt = read("js/router.js"), h = read("index.src.html"), pro = read("js/pro.js");
  assert(/name: "pro", re: \/\^\\\/pro\\\/\?\$\/, keys: \[\]/.test(rt), "plus d'onglets sur /pro");
  ["offre", "explorer", "abonnement"].forEach((x) => assert(rt.indexOf('"/pro/' + x + '": "/pro"') >= 0, "/pro/" + x + " redirigé"));
  assert(!/data-section="pro"/.test(h) && /id="pro-offer"/.test(h) && /id="pro-account"/.test(h) && /id="pro-explorer"/.test(h));
  assert(!/#\/pro\/(offre|explorer|abonnement)/.test(pro), "plus de lien vers les anciens onglets");
  assert(/function paintAll\(\)[\s\S]*?access\(\)\.ok/.test(pro));
});
ok("barre du haut : plus de bouton Nouveautés (elles sont dans les notifications), compte = roue crantée avec Administration · Réglages · Contact", () => {
  const h = read("index.src.html"), nw = read("js/news.js"), nv = read("js/nav.js"), cm = read("js/common.js"), rt = read("js/router.js");
  assert(!/id="news-btn"/.test(h), "bouton Nouveautés supprimé");
  assert(/MA\.notif\.setExtra/.test(nw) && /function setExtra/.test(cm) && /notif-news/.test(cm + nw), "nouveautés injectées dans le panneau");
  assert(/chip-gear/.test(h) && /is-gear/.test(nv), "roue crantée sur le bouton du compte");
  ["#/admin", "#/reglages", "#/contact"].forEach((x) => assert(nv.indexOf(x) >= 0, "entrée " + x));
  assert(nv.includes("#/garage/suivi"), "Suivi de ma voiture dans le menu");
  assert(/row\("#\/communaute", "people", "Communauté"\)/.test(nv) , "Communauté dans le menu, plus dans le chat");
  assert(!/row\("#\/pilotes"/.test(nv), "plus de « Pilote » dans le menu (il est dans la barre du bas)");
  assert(/pub-cadres-btn/.test(read("js/social/profile-menu.js")) && /id="pub-cadres-btn"/.test(h) && !/artTile\("cadres"/.test(read("js/game/play.js")), "Cadres et titres : dans la roue crantée du profil");
  assert(["maint", "costs", "journal"].every((k) => new RegExp('data-ft="' + k + '"').test(h)), "suivi en trois onglets");
  assert(/profile-reveal\.js/.test(h), "apparition du profil bloc par bloc");
  assert(!/#\/pilote\/|#\/garage(?!\/suivi)|#\/classement/.test(nv.slice(nv.indexOf("function build"), nv.indexOf("function build") + 1800)), "le reste du menu est ailleurs");
  assert(nv.indexOf("#/pilotes") >= 0 && /chip-avatar/.test(nv), "photo et nom en tête du menu = lien vers son profil, photo de profil sur le bouton du compte");
  assert(/function renderHead|renderHead = /.test(rt), "pages internes de Jouer : retour au lieu de la barre des univers");
});
ok("chat : partie du site (plus de page dans la page), chargé à la demande, ancienne adresse redirigée", () => {
  const ix = read("index.src.html"), rt = read("js/router.js"), h = read("chat.html"), bd = read("scripts/build.js"), m = read("js/chat/tk-main.js"), c = read("css/pages/talk.css");
  assert(/name: "chat", re:/.test(rt) && /chat: "page-chat"/.test(rt) && /id="page-chat"/.test(ix) && /data-nav="chat"/.test(ix) && !/href="chat\.html"/.test(ix), "route #/chat");
  assert(!/<iframe/.test(read("pages/chat.html")) && !/createElement\("iframe"\)/.test(read("js/chat/chat-boot.js") + m), "aucun cadre intégré");
  assert(/chat: \["store", "view", "list", "room", "write", "main"\]/.test(bd) && /js\/chat\/chat-boot\.js/.test(ix), "chargement à la demande");
  assert(/location\.replace\("index\.html#\/chat"/.test(h) && !/<script defer/.test(h), "chat.html ne fait que rediriger");
  assert(/flex-direction: column-reverse/.test(c) && /@media \(min-width: 1000px\)/.test(c) && /visualViewport/.test(m), "fil ancré en bas, deux colonnes sur ordinateur, clavier du téléphone");
  assert(/id="chat-input-message"/.test(read("js/chat/tk-write.js")) && /\.tk-txt/.test(read("js/chat/mentions.js")) && /\.tk-txt/.test(read("js/chat/pilot-mentions.js")), "mentions de voitures et de pilotes");
  ["K.link = (c) => \"chat.html#\"", "\"dm_\" + K.me()"].forEach((x) => assert(read("js/chat/tk-store.js").includes(x), "notifications inchangées : " + x));
});
ok("croix et boutons : croix dessinées automatiquement, barre du haut à hauteur unique, plus de double croix dans la recherche", () => {
  assert(/x-drawn/.test(read("js/a11y.js")) && /\.x-drawn::before/.test(read("css/base/base.css")));
  assert(/--hb: 40px/.test(read("css/themes/refonte.css")) && /spot-field input::-webkit-search-cancel-button/.test(read("css/themes/refonte.css")));
});
ok("style flottant : verre de la barre du bas sur tout le site (en-tête en pastilles, boutons, retours, onglets), serif moins étiré", () => {
  const f = read("css/components/float.css"), h = read("index.src.html");
  assert(/css\/components\/float\.css/.test(h) && h.indexOf("css/components/float.css") > h.indexOf("css/themes/themes-studio.css"), "float.css chargé en dernier");
  assert(/\.brand-link[^}]*backdrop-filter/.test(f) && /\.desktop-navigation[^}]*backdrop-filter/.test(f) && /\.page-tabs/.test(f) && /\.seg-btn/.test(f), "pastilles, retours et onglets en verre");
  assert(/prefers-reduced-transparency/.test(f) && /@supports not/.test(f), "repli sans transparence");
  assert(!/\.toolbar-cluster\s*\{[^}]*border-radius: 999px/.test(f), "le panneau de filtres n'est pas une bulle");
  assert(/letter-spacing: \.004em/.test(f) && /line-height: 1\.1/.test(f), "serif : crénage et interligne détendus");
});
ok("barre du haut : mêmes dimensions que le chat (50 px), pas de rectangle au repli, onglet actif = pilule qui épouse la barre", () => {
  const f = read("css/components/float.css");
  assert(/html \{ --hb: 50px; \}/.test(f), "pastilles de 50 px comme dans le chat");
  assert(/html\[data-anim\] \.app-header\.is-scrolling[^{]*\{[^}]*background: none !important/.test(f), "plus de fond plein pendant le défilement");
  assert(/\.app-header\.hide-up \.brand-link/.test(f) && /transform: none !important;/.test(f), "repli pastille par pastille, sans parent animé");
  assert(/\.page-tabs\.fit \.page-tab \{ border-radius: 999px !important/.test(f) && /align-self: stretch/.test(f), "onglet actif : pilule pleine hauteur de la barre");
});
ok("bouton PRO en verre, navigation compacte en dock, menu roue en verre, filtres du catalogue compacts sur mobile", () => {
  const f = read("css/components/float.css");
  assert(/\.mp-chip \{ color: var\(--color-ink\) !important/.test(f) && /\.mp-chip:active \{ transform: scale\(\.92\)/.test(f), "PRO = même verre et mêmes animations");
  assert(/max-width: 1279px\)/.test(f) && /\.nav-link \{ flex-direction: column/.test(f), "nav compacte : icône au-dessus du libellé");
  assert(/html \.me-sheet \{ background: color-mix\(in srgb, var\(--bg-surface\) 58%/.test(f), "menu de la roue crantée translucide");
  assert(/max-width: 700px\)[\s\S]*grid-template-columns: minmax\(0,1fr\) minmax\(0,1fr\) auto/.test(f) && /\.side-label \{ display: none/.test(f), "filtres du catalogue : 2 rangées défilantes + marque / tri / filtres");
});
console.log(n + " vérifications audit OK");
ok("homogénéité et animations : feuille finale, sorties animées, nouveautés structurées", () => {
  const h = read("index.src.html"), n = read("js/news.js"), a = read("js/anim-out.js"), last = [...h.matchAll(/href="(css\/[^"]+\.css)"/g)].pop()[1];
  assert.strictEqual(last, "css/components/harmony.css", "dernière feuille chargée"); assert(/js\/anim-out\.js/.test(h) && /ma-ghost/.test(a) && /prefers-reduced-motion/.test(a));
  assert(/nw-old/.test(n) && /id: "s-2026-12-23"/.test(read("js/news-seed.js")) && /tx = t \+ \(n \? ","/.test(read("js/home-stories.js")));
});
ok("accueil : salutation selon l'heure ; défis et succès : tout récupérer ; mini-jeux renommés Entraînement", () => {
  const h = read("js/home-stories.js"), p = read("js/game/play.js"), m = read("js/game/minigames.js"), r = read("js/router.js");
  assert(["Bonjour", "Bon après-midi", "Bonsoir", "Bonne nuit"].every((x) => h.includes('"' + x + '"')) && /id="home-hello"/.test(read("pages/home.html")) && /home: back\(null\)/.test(r));
  assert(/data-chal-all/.test(p) && /claimAll\(\)/.test(p) && /data-ac-all/.test(m) && /acAll\(\)/.test(m) && /minijeux: back\("Entraînement"/.test(r));
});
ok("visiteurs : page de connexion plein écran, inscription en 6 étapes, catalogue et liens partagés ouverts", () => {
  const h = read("index.src.html"), o = read("js/onboarding.js"), a = read("js/app.js"), rt = read("js/router.js"), home = read("pages/home.html"), seo = read("scripts/build-seo.js");
  assert(!/visitor-landing|hero-stage/.test(home) && !/id="auth-modal"/.test(h) && /id="page-welcome"/.test(h), "ancien accueil visiteur retiré");
  const open = /const OPEN = new Set\(\[([^\]]*)\]/.exec(o)[1]; for (const k of ["catalog", "car", "engine", "magazines", "brand", "post", "pilot", "legal", "contact"]) assert(open.includes('"' + k + '"'), "ouvert : " + k);
  for (const k of ["home", "play", "chat", "community", "settings", "admin", "garage"]) assert(!open.includes('"' + k + '"'), "réservé : " + k);
  for (const k of ["auth", "name", "photo", "car", "theme", "done"]) assert(h.includes('data-s="' + k + '"') && o.includes('"' + k + '"'), "étape " + k);
  assert(/setGate/.test(rt) && /name: "welcome"/.test(rt) && /needsSetup/.test(a) && /createProfile/.test(a) && /isUsernameTaken\(name, currentUser\.uid\)/.test(a));
  assert(/ob-consent/.test(h) && /15 ans ou plus/.test(h) && /needConsent/.test(o), "conditions acceptées aussi avec Google");
  assert(/moteur\//.test(seo) && !/#ef4444/.test(seo), "pages Google : moteurs, couleurs du site");
});
ok("invitations e-mail et notifications : même carte au style du site", () => {
  const y = read("js/my-year.js"), p = read("js/push.js"), c = read("css/components/nudge.css");
  assert(/className = "nudge"/.test(y) && /data-verify-done/.test(y) && /className = "nudge"/.test(p) && /data-push-yes/.test(p) && /\.nudge \{/.test(c) && /css\/components\/nudge\.css/.test(read("index.src.html")));
});
ok("cartes : Fusion et Échanges côte à côte, bouton Plus (Albums, Raretés, Ma vitrine, Comprendre les cartes)", () => {
  const c = read("js/game/cards.js"), r = read("js/router.js"), more = c.slice(c.indexOf("cg-hubbtns cg-more"), c.indexOf("cg-hubbtns cg-duo")), duo = c.slice(c.indexOf("cg-hubbtns cg-duo"), c.indexOf("cg-hubbtns cg-duo") + 1500);
  for (const k of ["#/jouer/albums", "#/jouer/raretes", "#/jouer/vitrine", "data-card-guide"]) assert(more.includes(k) && !duo.includes(k), k);
  assert(duo.indexOf("#/jouer/boutique") < duo.indexOf("#/fusion") && duo.indexOf("#/fusion") < duo.indexOf("#/jouer/echanges") && duo.indexOf("#/jouer/echanges") < duo.indexOf("#/jouer/plus"));
  assert(/plus: "more"/.test(c) && /plus: back\("Plus", CARTES\)/.test(r) && /albums: back\("Albums", PLUS\)/.test(r) && /data-tab="cartes plus albums/.test(read("pages/play.html")));
});
ok("posts : fil de l'accueil, publication, règles, signalement et suppression de compte", () => {
  const h = read("index.src.html"), p = read("js/social/posts.js"), c = read("js/social/post-composer.js"), fr = read("firestore.rules"), sr = read("storage.rules"), hs = read("js/home-stories.js"), rt = read("js/router.js"), del = read("functions/delete-account.js");
  assert(/js\/social\/posts\.js/.test(h) && /js\/social\/post-composer\.js/.test(h) && /id="posts-feed"/.test(h) && /id="page-post"/.test(h) && /id="page-posts"/.test(h) && /id="pub-posts-btn"/.test(h));
  assert(/hs-add" data-add-new/.test(hs) && /data-post-new/.test(read("js/social/pilot-stories.js")) && !/hs-add"[^>]*data-story/.test(hs), "la bulle + est un bouton, pas une story");
  for (const k of ["photo", "video", "thought", "card", "pack", "lap", "car"]) assert(c.includes('["' + k + '"') && fr.includes("d.type == '" + k + "'") && p.includes('p.type === "' + k + '"'), "type " + k);
  assert(/match \/posts\/\{pid\}/.test(fr) && /match \/post_likes\/\{lid\}/.test(fr) && /match \/post_comments\/\{cid\}/.test(fr) && /match \/saved_posts\/\{pid\}/.test(fr) && /match \/posts_media\/\{uid\}/.test(sr));
  const id = String(9999999999999 - Date.now()).padStart(13, "0") + "_abcd1234"; assert(/^[0-9]{13}_[a-z0-9]{8}$/.test(id) && fr.includes("^[0-9]{13}_[a-z0-9]{8}$"));
  assert(/"posts", "post_likes", "post_comments"/.test(del) && /posts_media\//.test(del), "tout part avec le compte");
  assert(/name: "post", re:/.test(rt) && /name: "posts", re:/.test(rt) && /object-fit: contain/.test(read("css/components/posts.css")), "photos jamais coupées");
});
ok("profil : la date du changement de pseudo est relue au chargement (sinon Firestore refuse tout enregistrement) ; la bannière n'écrit que son champ", () => {
  const a = read("js/app.js");
  assert(/usernameAt: d\.usernameAt \|\| null/.test(a) && /if \(profile\.usernameAt\) data\.usernameAt = profile\.usernameAt/.test(a));
  assert(/\.update\(\{ carPhoto: url \}\)/.test(a));
});
ok("accueil : bulles « stories » (voiture du jour, série, concours photo) à la place des tuiles", () => {
  const h = read("index.src.html"), st = read("js/stories.js"), hs = read("js/home-stories.js"), ct = read("js/game/contest.js"), cd = read("js/catalogue/car-of-day.js");
  assert(/id="home-stories"/.test(h) && !/id="home-contest"/.test(h) && !/cod-home/.test(cd), "tuiles retirées");
  assert(/js\/stories\.js/.test(h) && /js\/home-stories\.js/.test(h) && /css\/components\/stories\.css/.test(h));
  assert(/aria-modal/.test(st) && /"Escape"/.test(st) && /ArrowRight/.test(st) && /prefers-reduced-motion/.test(st), "clavier, lecteur d'écran, mouvement réduit");
  assert(/G\.badgeReward/.test(hs) && /MAContest\.vote/.test(hs), "vraies récompenses, même vote que la page du concours");
  assert(/register\("Contest"/.test(ct) && /ma:contest/.test(ct));
});
ok("ordinateur : barre du haut avec Pilote et Communauté distincts, bulles en forme de rotor", () => {
  const h = read("index.src.html"), rt = read("js/router.js"), st = read("css/components/stories.css");
  assert(/href="#\/communaute" data-nav="communaute"/.test(h) && /href="#\/pilotes" data-nav="pilotes"/.test(h) && /const COMMU = /.test(rt));
  assert(/css\/components\/desktop\.css/.test(h) && /--rotor-ring/.test(st) && /rotate\(-6\)/.test(st) && /class="st-camera"/.test(read("js/home-stories.js")));
});
ok("ambiance : clair ou sombre, bulles rondes de base ou rotor, grand titre sur les pages principales", () => {
  const h = read("index.src.html"), t = read("pages/modals/theme.html"), st = read("css/components/stories.css");
  ["studio-creme", "studio-nuit", "neutre-clair", "neutre-sombre"].forEach((x) => assert(t.includes('data-set-theme="' + x + '"') && read("js/common.js").includes('"' + x + '"') && h.includes(x), x)); assert.strictEqual((t.match(/data-set-bulles=/g) || []).length, 2);
  assert(/ma_bulles/.test(h) && /=== "rotor" \? "rotor" : "rond"/.test(read("js/home-stories.js")) && /data-bulles="rotor"/.test(st));
  assert(/hd-main/.test(read("js/router.js")) && /\.hd-main \.page-title/.test(read("css/components/page-head.css")));
});
ok("écrans pleins au thème, cadres du profil visibles, fiches PRO listées", () => {
  const c = read("css/components/harmony.css"), p = read("js/pro.js");
  assert(/html \.tcg-overlay:not\(\.bat\)[^{]*\{[^}]*var\(--bg-core\)/.test(c) && !/\.sty\b[^{]*\{[^}]*--bg-core/.test(c));
  ["duo", "tri", "swap", "dash", "dot"].forEach((x) => assert(new RegExp("#public-profile-modal \\.pv3 \\.pro-avatar\\.cosm-f[^{]*\\.cfx-" + x).test(c), x));
  assert(/if \(!C\.isAdmin\) q = q\.where\("status", "==", "published"\);\s*const s = await q\.limit\(ALL_MAX\)/.test(p) && /data-mp-all/.test(p));
});
ok("PRO : éditeur simplifié — une fiche par écran, texte collé, plusieurs voitures, sans étape « relu »", () => {
  const a = read("js/pro-admin.js"), r = read("firestore.rules").match(/function validProMod\(\) \{[\s\S]*?hasOnly\(\[([^\]]+)\]/)[1];
  const doc = a.match(/return \{ carId: car,[\s\S]*?\};/)[0];
  ["carId", "cat", "sub", "title", "description", "gain", "difficulty", "cost", "compat", "risks", "homolog", "engineKey", "status", "order", "author", "authorName", "reviewedBy", "reviewedByName"].forEach((k) => assert(new RegExp("\\b" + k + "\\b").test(doc) && r.includes("'" + k + "'"), k));
  assert(/function parsePaste/.test(a) && /data-pa-xadd/.test(a) && /batch\.commit/.test(a) && !/Marquer relu/.test(a));
});
ok("modules à la demande lancés une seule fois ; histoire : un seul écouteur ; retour = page d'avant", () => {
  const z = read("js/lazy.js"), c = read("js/game/campaign.js"), r = read("js/router.js");
  assert(/ran\.has\(fn\)/.test(z) && !/mods\.slice\(before\)/.test(z), "chargements simultanés");
  assert(/root\.dataset\.on/.test(c) && /if \(starting \|\| document\.querySelector/.test(c), "épreuve ouverte une fois");
  assert(/maPos/.test(r) && /a\[data-back\]/.test(r) && /if \(pos > 0\)/.test(r) && !/internalMoves/.test(r), "retour par l'historique réel");
});
ok("statistiques : connectés et non connectés comptés à part, mêmes champs dans les règles", () => {
  const st = read("js/social/stats.js"), r = read("firestore.rules"), b = r.slice(r.indexOf("match /site_stats/"), r.indexOf("match /set_claims/"));
  ["vIn", "vOut", "uIn", "uOut", "pIn", "pOut"].forEach((k) => assert(b.split("'" + k + "'").length > 3 && st.includes('"' + k + '"'), k));
  assert(!/uid|email/.test(st.slice(st.indexOf("async function track"), st.indexOf("async function panel"))), "aucune donnée personnelle");
});
ok("chat, données : fenêtre des derniers messages, suppression, reprise sans trou", () => {
  let live = null; const ts = (n) => ({ toMillis: () => n });
  const doc = (n) => ({ id: "m" + n, data: () => ({ uid: "x", text: "t" + n, timestamp: ts(n) }), metadata: { hasPendingWrites: false } });
  const q = { orderBy: () => q, limit: () => q, onSnapshot: (o, f) => { if (typeof o === "object") live = f; return () => {}; }, doc: () => q, collection: () => q, set: () => Promise.resolve() };
  const win = { MA: { chatKey: (c) => c.type, safeUrl: (x) => x }, MAFB: {} };
  new Function("window", "document", "navigator", "location", read("js/chat/tk-store.js"))(win, { hidden: false }, { onLine: true }, {});
  const K = win.MATalkKit; K.C = { user: { uid: "me" }, db: q, FieldValue: { serverTimestamp: () => 0 } };
  const r = K.room({ type: "global", id: "global" }), snap = (a, b, ch) => ({ docs: Array.from({ length: b - a + 1 }, (_, i) => doc(b - i)), empty: false, metadata: {}, docChanges: () => ch || [] });
  r.start(); live(snap(61, 100)); assert.strictEqual(r.msgs.size, 40); assert(r.more);
  live(snap(62, 101, [{ type: "added", doc: doc(101) }, { type: "removed", doc: doc(61) }])); assert.strictEqual(r.msgs.size, 41, "sorti de la fenêtre : gardé");
  live(snap(61, 100, [{ type: "removed", doc: doc(101) }])); assert(!r.msgs.has("m101"), "message récent retiré = supprimé");
  r.stop(); r.start(); live(snap(63, 102)); assert(r.msgs.has("m61") && r.msgs.has("m102"), "reprise : anciens gardés");
  r.stop(); r.start(); live(snap(201, 240)); assert.strictEqual(r.msgs.size, 40, "trop de nouveaux : pas de trou"); assert(r.more);
  assert.deepStrictEqual(K.parse("dm/abc"), { type: "private", id: "abc" }); assert.strictEqual(K.parse("n/importe"), null); assert.strictEqual(K.href({ type: "club", id: "a b" }), "#/chat/club/a%20b");
});
ok("chat : la liste arrive avec la même animation que les autres pages, seulement en venant d'ailleurs", () => {
  const m = read("js/chat/tk-main.js"), l = read("js/chat/tk-list.js"), r = read("css/base/reveal.css");
  assert(/const come = !live; hide\(come\); live = true; if \(come\) K\.list\.arrive\(\)/.test(m) && /wave\(e, "rv1"/.test(l) && /\.tk-side > \.rv1 \{ animation: rvUp/.test(r) && /\.tk-side \.tk-row\.rv2 \{ animation: rvPop/.test(r));
});
ok("stories des pilotes : durée au choix, après les pointillés, couleur à part, règles et ménage", () => {
  const ps = read("js/social/pilot-stories.js"), mk = read("js/social/story-maker.js"), hs = read("js/home-stories.js"), css = read("css/components/story-maker.css"), fr = read("firestore.rules"), sr = read("storage.rules"), st = read("js/stories.js");
  assert(/LIFE = \[\[12, "12 h"\], \[24, "24 h"\], \[48, "2 jours"\]\]/.test(mk) && /hours in \[12, 24, 48\]/.test(fr) && /match \/stories\/\{sid\}/.test(fr) && /match \/views\/\{uid\}/.test(fr) && /match \/stories_media\/\{uid\}/.test(sr));
  assert(/L\.map\([^\n]*hs-sep[^\n]*P\.map/.test(hs) && /\.hs-sep \{[^}]*dotted/.test(css) && /\.hs-b\.pil \.hs-r \{ --conic:/.test(css), "MOTORAUTO devant, pointillés, autre contour");
  assert(/data-story-new/.test(ps) && /story: \["js\/social\/story-maker\.js"\]/.test(read("scripts/build.js")), "bouton +, éditeur chargé à la demande");
  assert(/getUserMedia/.test(mk) && /MediaRecorder/.test(mk) && /getTracks\(\)\.forEach\(\(t\) => t\.stop\(\)\)/.test(mk) && /const GRIDS/.test(mk), "photo et vidéo sur le moment, grille, caméra toujours relâchée");
  assert(/addEventListener\("ended"/.test(st) && /cleanStories/.test(read("functions/index.js")) && /stories_media\//.test(read("functions/delete-account.js")));
});
{
  const { cleanStories } = require("../functions/stories.js"), gone = [], files = [];
  const mkDoc = (id, uid) => ({ id, data: () => ({ uid }), ref: id }), db = { collection: () => ({ where: (f, o, v) => { assert(f === "expiresAt" && o === "<" && v instanceof Date); return { limit: () => ({ get: async () => ({ docs: [mkDoc("8201892684490_kbrzw970", "u1"), mkDoc("bizarre", "u2")] }) }) }; } }), recursiveDelete: async (r) => gone.push(r) };
  cleanStories({ db, bucket: { deleteFiles: async (o) => files.push(o.prefix) } }).then((n) => { assert.strictEqual(n, 2); assert.deepStrictEqual(files, ["stories_media/u1/8201892684490_kbrzw970_"]); console.log("  ok - ménage des stories : fichiers et vues"); }).catch((e) => { console.error(e); process.exit(1); });
}
ok("partage, public des stories, fenêtres de bataille, barre du bas stable, connexion sans défilement", () => {
  const sh = read("js/social/share-sheet.js"), fr = read("firestore.rules"), ps = read("js/social/pilot-stories.js"), mk = read("js/social/story-maker.js"), dk = read("css/components/dock.css");
  assert(/register\("ShareSheet"/.test(sh) && !/register\("Share"/.test(sh) && /window\.MAShare = \{/.test(read("js/catalogue/share.js")), "ne remplace pas le partage des images");
  assert(/function validShare\(s\)/.test(fr) && /'cardRarity', 'share'\]/.test(fr) && /share: \{|share, |text, share/.test(sh) && /data-ps-open/.test(read("js/chat/tk-view.js")), "carte dans le chat");
  assert(/resource\.data\.aud == 'all' \|\| resource\.data\.uid == request\.auth\.uid \|\| request\.auth\.uid in resource\.data\.to/.test(fr) && /"to", "array-contains", uid/.test(ps) && /data-aud=/.test(mk) && /type="range"/.test(mk));
  assert(/\.bat:not\(:has\(\.bgm, \.dk-grid, \.bts-sec\)\)/.test(read("css/components/battle.css")) && /id="pub-msg-btn"/.test(read("pages/pilot.html")));
  assert(!/\.moving/.test(dk) && !/dock\.is-scrolling/.test(read("css/components/glass.css")) && !/is-scrolling|"moving"/.test(read("js/glassbar.js")), "le verre ne change jamais");
  assert(/body\[data-page="welcome"\] \{ padding: 0 !important; \}/.test(read("css/components/onboarding.css")) && /b\.top >= a \+ 8/.test(read("js/polish.js")));
  assert(/icon-petrole-512/.test(read("manifest.webmanifest")) && /img\[data-fade\]/.test(read("css/components/posts.css")) && /\*\/10 \* \* \* \*/.test(read("functions/index.js")));
});
