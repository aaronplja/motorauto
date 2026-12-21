# MOTORAUTO — Inventaire complet de l'existant (Phase 0)

> Document de la **phase 0** de `REFONTE-MOTORAUTO.md`. Aucun code n'a été modifié.
> Relevé fait en lisant le dépôt (branche `refonte`) le 21/12/2026. Les chiffres viennent de scripts lancés sur le code, pas d'estimations.
> **À relire et compléter par Aaron avant le « validé » de la phase 0.** Ce qui est marqué `[À CONFIRMER]` est une question ouverte.

---

## 1. Vue d'ensemble technique de l'ancien site

| Sujet | Existant |
|---|---|
| Type | Site mono-page HTML/CSS/JS sans framework. Routeur à base de hash (`#/catalogue`, `#/jouer`…) dans `js/router.js` |
| Assemblage | `index.src.html` + `pages/*.html` assemblés par `node scripts/build.js` en `index.html` + `js/bundle1/2/3.min.js` + `css/bundle.min.css` + bundles chargés à la demande (`lazy-admin`, `lazy-quiz`, `lazy-quizbank`) |
| Poids au chargement | bundle1 2169 Ko, bundle3 1207 Ko, bundle2 86 Ko, CSS 674 Ko, index.html 148 Ko (hors lazy) : **≈ 4,2 Mo de JS+CSS avant la première interaction** |
| Firebase | SDK « compat » 10.8.0 (app, app-check, auth, firestore, storage, functions, messaging) chargé depuis gstatic. Projet `motorautoireyv`. Exposé via `window.MAFB` (`js/firebase-init.js`) |
| Cloud Functions | Dossier `functions/`, Node 22, firebase-functions ^5, firebase-admin ^12, région `europe-west1`, nodemailer (SMTP Brevo), stripe ^17.7 |
| Hébergement | Vercel (`vercel.json` : CSP, cache) ; `firebase.json` contient aussi une config hosting |
| Applications | `app-ios/` et `apk/` (Capacitor 8, package `fr.motorauto.app`) |
| Tests | 35 fichiers `tests/*.test.js`, 203 vérifications passent (`npm test`), baseline XSS |
| Langues | Français (source) + en/es/de/it (dictionnaire de 2381 clés, `js/i18n.js`, la clé = le texte français) |
| Thèmes | 18 thèmes (`data-theme`) + thème perso (`js/themes.js`) + ambiances saisonnières (Halloween, Noël, Nouvel an, hiver, été) |
| Navigation | Barre basse (dock) : Accueil · Catalogue · Jouer · Chat · Communauté ; barre haute en pastilles + menu « Mon compte » |
| Scripts | `scripts/` : add-cars, audit-indices, brand-logos, build, build-seo, fetch-images, review-images, set-admin, ship.sh, sync-functions, include… |
| Documentation | README.md, docs/{ADMIN-CLAIM, CHANGELOG, FEATURES, NAVIGATION, PRO-STRIPE, SECURITE, STRUCTURE}.md. `docs/FEATURES.md` est périmé (audit du 10/11 proposant Vite+React, 621 voitures) |

Modules JS : 156 fichiers (liste complète générée par script, non recopiée ici).

---

## 2. Catalogue (données voitures)

### 2.1 Forme d'une fiche
Fichiers : 66 fichiers dans `js/data/` (2,1 Mo) — `data.js`, `data2.js`, `data-<marque>-N.js`, `data-enrich-*.js`, outils `data-kit.js` (`E()` moteur, `P()` phase, `C()` fiche).

Champs d'une fiche : `id`, `brand`, `model`, `category`, `years`, `description`, `image`, `phases[]` (`phaseName`, `details`, `engines[]` {`name`, `power`, `torque`, `speed`, `zeroToHundred`, `transmission`, `code`, `info`}, `notableEditions`), `records`, `userRecords`, `history`, `anecdotes`, `related`, `approx`, `specs`, `draft`, `ip`, `ic`, `drives`, `track`.
Catégories actuelles : Berline, Coupé, Break, Supercar, Le Mans.

### 2.2 Chiffres mesurés
- **2888 fiches** : 1764 visibles + 1124 « brouillons » (`draft`) sans image.
- 218 marques (Ford 141, Porsche 132, Ferrari 130, BMW 108, Mercedes-Benz 108…).
- Berline 840 · Coupé 1084 · Break 321 · Supercar 452 · Le Mans 191.
- 4040 moteurs ; 347 fiches ont plus d'un moteur (max 17) ; 61 ont plusieurs phases (max 4).
- 683 fiches avec anecdotes, 1517 avec records ; toutes ont `history` et `related`.
- Aucun id en double.
- Images : seulement 187 fichiers `img/<id>.jpg` correspondent à des fiches (le dossier `img/` pèse 42 Mo, `share/` 29 Mo).

### 2.3 Règles de visibilité (comportement actuel)
- Catalogue visible = `all.filter(c => !(c.draft && !c.image))` : une fiche brouillon **sans image** n'apparaît pas ; elle va dans `PENDING` (onglet admin « Voitures sans image »).
- `window.MA_IMG` (`js/data/img-index.js`, généré au build) liste les `img/<id>.jpg` existants : une carte retombe sur une image générique sans erreur 404.
- Les galeries multi-images viennent de Firestore (`motorauto_catalog`, modifs admin) et des `picKeys`, pas des fichiers statiques.
- `scripts/fetch-images.js` cherche les photos (Wikipédia / Wikimedia Commons, images libres), `scripts/review-images.js` produit une page de contrôle. **Doivent rester compatibles en v2.**

### 2.4 IP / IC (calcul automatique, `js/game-core.js`)
- **IP** (performance, I à X) : coupures de puissance `[95,131,176,231,301,401,521,681,901]` ch ; correction 0-100 quand l'écart dépasse 3 niveaux ; l'admin peut forcer `ip`.
- **IC** (collection, F E D C B A Z) : rang de prestige en percentile (p<0,03→5, <0,10→4, <0,22→3, <0,42→2, <0,70→1, sinon 0) ; relevé par les listes épinglées SHINY / PIN_LEGENDARY / PIN_EPIC, par `IC_FIX`, ou par `ic` forcé par l'admin.
- **Échelon** (Série, Sport, Élite, Prestige, Apex) = 65 % IC + 35 % IP par paliers de 20 %.
- **Raretés (Série/Sport/Élite/Prestige/Apex/Héritage/Édition limitée)** : calculées **relativement à tout le catalogue** (`computeRarities`), publiées dans `config/rarityAuto` ; surcharge admin dans `config/rarities`.

### 2.5 Points qui entrent en conflit avec le cahier des charges v2
1. **Fiches groupées** : 221 fiches regroupent plusieurs modèles (séparateurs ` / `, ` & `, ` et `, `+`, `,`). Exemples : « Peugeot 205 GTI (1.6 & 1.9) », « Mazda MX-5 (NB & NBFL) », « Renault Clio 2 R.S. (172 / 182 / Ragnotti) », « Série 5 E12 / M535i ». Par marque : BMW 52, Mercedes-Benz 54, Renault 37, Nissan 14…
   `scripts/sync-functions.js` les éclate déjà en 981 variantes (`functions/catalog-variants.json`, `js/catalogue/car-variants.js`) pour le jeu « plus ou moins ». La règle v2 « une carte par voiture, jamais de regroupement » exige donc une **migration du catalogue**. `[À CONFIRMER]` : éclater ces 221 fiches en ~981 fiches ?
2. **Marque répétée dans le modèle** : 54 cas (« Citroën Citroën Saxo », « Mazda Mazda MX-5 », « Nissan Nissan GT-R »).
3. **Raretés relatives** : ajouter des voitures change la rareté de voitures déjà possédées. À figer ou à recalculer par lot validé en v2.
4. **Catalogue embarqué dans le JS** (≈ 2 Mo) : à sortir du bundle en v2.
5. **Images** : seulement 187 fichiers pour 1764 fiches visibles ; règle v2 « invisible tant qu'il n'y a pas de lien d'image » à appliquer partout, y compris au jeu et aux comptages.
6. Cartes à plusieurs images « qui se débloquent une par une, sans compter les doublons, avec courbe de progression » : le **comportement exact actuel n'est pas dans les données statiques** ; à décrire par Aaron `[À CONFIRMER]`.

### 2.6 Pages liées au catalogue
Catalogue (recherche, filtres marque / catégorie / pays / année, tri), page fiche (phases, moteurs, historique, anecdotes, records, voitures liées), comparateur (`MAX_COMPARE` = 3), pages marques (`marque/*.html`) et fiches de partage `voiture/<id>.html` générées par `scripts/build-seo.js` (aperçus Discord/WhatsApp, contenu lisible par Google), index de recherche pour les `#mentions` (`js/catalogue/car-index.js`, 1764 entrées), logos de marques SVG (`scripts/brand-logos.js`, paquet simple-icons CC0), signalement d'erreur (`car_reports`), recherches sans résultat (`search_misses`).

---

## 3. Fonctionnalités et écrans (hors catalogue)

### 3.1 Comptes et connexion
- Connexion **Google** (`signInWithPopup`) et **e-mail + mot de passe** (`pages/modals/auth.html`).
- Bouton Apple présent mais caché (`hidden`, réservé à l'app native) : la v2 n'en met pas pour l'instant.
- Réglages compte : changement de mot de passe / e-mail avec ré-authentification, export des données (RGPD), **suppression de compte** (callable `deleteAccount`, il faut taper « SUPPRIMER » ; efface les données de ~tous les jeux de collections et les dossiers Storage `avatars`, `car_photos`, `chat_media`, `suggestions` ; refuse le compte admin@motorauto.fr).
- Pseudo : modifiable **une fois tous les 30 jours** (règle Firestore).

### 3.2 Profils pilotes
- Profil : pseudo, bio, voiture actuelle, photo d'avatar (envoi Storage, < 5 Mo), photo de voiture, mods, réseaux (Instagram, Snapchat, TikTok), garage public ou privé, listes abonnés/abonnements masquables.
- Garage : voitures du pilote, entretien (`maintenance`), coûts (`costs`, limite de lecture 500), journal (`journal`, 300) avec annulation de suppression pendant 7 s.
- Bannière de profil choisie parmi ses propres voitures `[À CONFIRMER le comportement exact]`.
- Carte des pilotes (`pilot_locations`), présence en ligne (`presence`), suivi / abonnés (`follows`, `users/{uid}/following|followers`), « Mon année » (`js/my-year.js`, lit jusqu'à 1000 chronos).

### 3.3 Voitures de la communauté
- Collection `community_cars` (+ historique) : voitures ajoutées par les pilotes, validées par `validCommunityCar` dans les règles, suivies par le trigger `followPilotCar`.
- Modales d'import (« import tout-en-un »), éditeur visuel, partage de voiture (`sharecar`), signalement (`car_reports`, `reports`).

### 3.4 Chronos / classement
- Collection `global_laps` : lecture publique ; création par le pilote connecté seulement, champs limités (`pilot, pilotUid, carName, carId, track, trackKey, chrono, chronoMs, note, createdAt`), **chrono entre 10 s et 1 h**, format `m:ss.mmm`, circuit 2–60 caractères, note ≤ 80 caractères.
- Classement calculé côté client en lisant jusqu'à **1000 chronos** d'un coup (`js/app.js` ligne ~1101) : ne tiendra pas la montée en charge.
- Suppression de son propre chrono possible ; infos circuits `circuit_info`, photos `circuitPhotos` (serveur).

### 3.5 Chat
- Page indépendante `chat.html`, intégrée dans `#/chat` par `js/chat/chat-embed.js`.
- Types de salons : global (`global_chat`), salons personnalisés (`custom_channels` + `messages` + `seen`), messages privés (`private_chats`), chats de clubs (`clubs/*/chat`). Lu / non lu : `global_seen`, `seen`.
- Émojis ; **photos** envoyées dans Storage `chat_media/{uid}` (limite 20 Mo côté règles, contrôle client sur le blob) ; **messages vocaux** (MediaRecorder → `chat_voice`, < 5 Mo) ; réponses toutes prêtes (`canned_replies`).
- Sourdine (`mutes`), blocage (`blocks`), signalement (`reports`), limite de débit (`rateOkS`, `feed_rate`). Messages privés quotidiens plafonnés (`PM_DAILY_CAP` = 100).
- Mentions `#voiture` (index `car-index.js`).
- Lectures lourdes : 400 messages d'un coup (chat.js:791), 600 pour la recherche profonde, 300 utilisateurs pour l'annuaire.
- Règle du cahier : « photo > 1 Mo acceptée et compressée côté client ». Aujourd'hui la limite est 20 Mo **sans compression garantie** `[À CONFIRMER]`.

### 3.6 Fil d'actualité et social
- `feed`, `likes`, `votes`, `reactions`, `comments` (ids de la forme `type_cible_uid`), cooldown 9 s / 5 par minute / 2 liens max, stats (`stats`, `car_views`, `site_stats`, `gstats`).
- Lectures lourdes : `likes`, `votes`, `reactions` jusqu'à **5000 documents chacun** à chaque chargement du module social (`js/social/social.js` 62-65).
- Clubs (`clubs`, `club_members`, `club_posts`, `club_events`, `club_event_rsvp`), mentorat (`mentors`, `mentor_requests`, niveau mini 4), annonces (`listings`, `listing_reports`), spotlight, albums d'événements (`event_photos`, 12 photos max par pilote).

### 3.7 Événements, notifications, e-mails
- **Événements** : `events`, `rsvps`, albums photo. Création / gestion par admin.
- **Notifications** : sous-collection `users/{uid}/notifications`, trigger `pushOnNotification` → FCM via `push_tokens`, préférences par catégorie + « ne pas déranger » (`notif_prefs`). Service worker `firebase-messaging-sw.js` (cache hors ligne `ma-offline-1252162f5e`), clé VAPID dans `js/push-config.js`.
  **Bug connu : l'utilisateur ne reçoit aucune notification push.** Le code client et serveur est cohérent à la lecture ; la cause n'a pas été trouvée (journaux serveur inaccessibles). À diagnostiquer en phase 7 avec la console Firebase.
- **E-mails (Brevo, SMTP via nodemailer)** : `onLoginMail` (à la connexion, `login_events/{uid}`) et `onNotificationMail` (uniquement type `event`, 6 mails/heure/utilisateur max, état dans `mail_state`). **Jamais pour les messages.** Fonctions déployées seulement si `MAIL_ENABLED=true`.
- **Nouveautés** : `js/news-seed.js` (liste datée, FR/EN, `kind` fix/site/car/card) + collection `news` ; trigger `newsPublished`.
- **Contact** : formulaire (`js/app.js` ~2470), types vehicle / bug / data / idea / other, pseudo obligatoire, message ≤ 2000 caractères ; enregistré dans `contact_messages` **et** envoyé en message privé à l'admin ; bouton de repli `mailto:motorautofr@gmail.com`. **Il n'y a pas d'envoi d'e-mail côté serveur** pour le contact.
- **Pied de page** : `index.src.html:288` contient déjà « 2026 MOTORAUTOFR - by aaronplja / Tous droits réservés ».

### 3.8 Jeu de cartes (Jouer)
Écran d'accueil en 5 tuiles : **Cartes, Boutique, Jeux, Échanges, Défis**. Règles partagées navigateur/serveur dans `js/game-core.js` (1985 lignes).
- **Cartes** : 25 par page (`PAGE`), albums, raretés, vitrine (`showcases`), verrouillage d'une carte (`lockCard`), recyclage (60 max, `RECYCLE_MAX`), fusion de 5 cartes (`FUSE_COUNT`), amélioration, craft (poussière 4/10/25/50/90, craft 40/100/250/500/1100).
- **Boutique** : packs de 3 cartes tirées par poids IC puis IP (`DROP_IC [38,26,17,10,6,2.6,0.4]`, `DROP_IP [14,17,19,18,14,9,5,2.5,1,0.5]`), **pitié** (rare 10, épique 15, légendaire 30, apex 150), packs pays (fr 250, de 200, it 250, gb 350, jp 250, us 300, se 350, xx 350 cristaux), packs thématiques temporaires, carte du jour offerte (`claimDayCard`), roue (`spinWheel`), calendrier de l'Avent (`openAdvent`), pass de saison (30 paliers × 50 points, saison de 31 jours), gel de série (150 cristaux, 2 max).
- **Jeux** : quiz (10 questions, 3 cristaux par bonne réponse, banque `js/quiz-bank.js`, propositions `quiz_proposals`), chrono, survie, « plus ou moins » (`pmPlay`), batailles de cartes (invitation 120 s, tour 90 s, file `battle_queue`, quotidien `bt_daily`), duel de clubs (`clubClash`, prix 60).
- **Campagne** : globe interactif, chapitres par pays, la France = 6 épreuves, 4 difficultés (`campaign`).
- **Échanges** : échanges entre pilotes (5 ouverts max), **marché** de cartes (frais 10 %, 8 annonces max).
- **Défis** : défis quotidiens / hebdo, défis de cartes, concours photo mensuel (`contests`, `contest_entries`, `contest_votes`), défis communautaires (`cc_*`), parrainage (30 max), cartes spéciales (`special_cards`, `special_grants`).
- **Progression** : 30 niveaux (Débutant 0 xp → Panthéon 750 000 xp), 30 badges (icônes en emoji dans le code), formule d'XP (tours×15 + records×50 + podiums×20 + commentaires×4 + likes + voitures×25 + événements×20 + rsvps×4 + meilleure série×3 + cartes×2 + échanges×8 + défis×6 + concours×10 + victoires×150 + spéciales×30 + mentorés×40 + quiz×3 + 10/badge).
- Calendrier de jeu en **heure de Paris**.
- **Logique serveur** : `functions/game.js`. **Dupliquée** côté client (`js/game-engine.js`, copie générée par `sync-functions.js`) comme moteur de secours si les fonctions ne répondent pas.

### 3.9 PRO (abonnement)
- Page PRO : modifications techniques de chaque voiture (freinage, châssis, moteur, swap…) rédigées par l'équipe.
- Stripe (clé en mode test/live avec **double verrou**), essai **90 jours** par défaut puis **5 €/mois**, gratuit pour les admins, 3 jours de grâce si paiement échoué.
- Fonctions `proCheckout`, `proPortal`, `proCancel`, `proWebhook` (signature Stripe vérifiée, relecture de l'abonnement), `proAccountDeleted` (supprime l'abonnement et le client Stripe). Déployées seulement si `PRO_ENABLED=true`.
- Collections : `pro_mods`, `pro_subs`, `pro_grants`, `pro_config`. Onglet PRO dans l'admin (`js/pro-admin.js`, éditeur de fiche avec schéma de voiture cliquable).

### 3.10 Administration
- Rôles : claims `admin`, `delegatedAdmin`, `moderator` (`functions/roles.js`), documents `admins/{uid}`, `moderators/{uid}`, callables `syncMyClaims`, `setUserRole`, `listStaff`, journal `audit_log`.
- Panneau admin (bundle `lazy-admin`) : tableau de bord, modération, catalogue, jeu, PRO, journal, erreurs ; messages signalés, propositions, messages de contact, pilotes en sourdine, raccourcis, réponses prêtes, voitures ajoutées, voitures sans image, outils de jeu (`adminGameTool`, `adminGrantCard`, `adminBroadcast`, `adminContest`).
- Admin délégué = admin à droits limités par claim `[À CONFIRMER la liste exacte des droits]`.

### 3.11 Autres
Accessibilité (`js/a11y.js`), i18n 5 langues, mode hors ligne (bandeau), PWA, thèmes saisonniers, `ui_layout` (éditeur visuel + versions), `site_settings` (saisons, voiture du jour, mises en avant), `cosmetics`, `titles`, `guides`.

---

## 4. Collections Firestore (97 collections utilisées dans le code)

Règle de la refonte : **aucune collection renommée, aucune forme de document changée sans script de migration réversible validé.**
`R` = qui lit, `W` = qui écrit (d'après `firestore.rules`). « serveur » = Cloud Function (Admin SDK) uniquement.

### 4.1 Comptes et profils
| Collection | Contenu | R | W |
|---|---|---|---|
| `users/{uid}` | `username, usernameAt, currentCar, avatar, bio, isPublicGarage, hideFollowing, hideFollowers, carPhoto, mods, emailNotifs, instagram, snapchat, tiktok` | public | le propriétaire, **liste de champs fixe** ; pseudo 1 fois/30 j |
| `users/{uid}/private` `garage` `following` `followers` `maintenance` `costs` `journal` `notifications` | données personnelles | propriétaire (certaines publiques selon `isPublicGarage`) | propriétaire ; `notifications` : serveur + règle `validNotif` |
| `admins/{uid}` | droit admin | admin | admin |
| `moderators/{uid}` | droit modérateur | serveur | serveur |
| `profile_extra`, `cosmetics`, `titles` | extras de profil | variable | variable |
| `presence`, `pilot_locations` | présence / carte | connecté | propriétaire |
| `push_tokens`, `notif_prefs` | jetons FCM, préférences | propriétaire | propriétaire |
| `login_events/{uid}` | déclenche le mail de connexion | admin | propriétaire |

### 4.2 Catalogue et voitures
| Collection | Contenu | R | W |
|---|---|---|---|
| `motorauto_catalog` | surcharges / galeries / fiches éditées | public | admin |
| `community_cars` (+ `history`) | voitures des pilotes | connecté/public | propriétaire (`validCommunityCar`), admin |
| `car_views`, `car_reports`, `search_misses` | stats, signalements, recherches ratées | admin | connecté (création) |
| `config/{maintenance, brand_logos, rarities, admin}`, `config/rarityAuto`, `config/cardStats` | réglages | public ou admin | admin ; `rarityAuto` et `cardStats` : serveur |
| `site_settings/{seasons, featured, carOfDay}` | saisons, mises en avant | public | admin |

### 4.3 Classement et social
`global_laps` (R public, W propriétaire, voir 3.4) · `feed`, `feed_rate`, `likes`, `votes`, `comments`, `reactions` (ids `type_cible_uid`) · `follows` · `stats`, `gstats`, `site_stats` · `reports` · `guides` · `showcases` · `news` (R public, W admin) · `contact_messages` (création publique, type dans vehicle/bug/data/idea/other ; lecture admin) · `suggestions` · `client_errors` · `admin_log`.

### 4.4 Chat
`global_chat` · `global_seen` · `custom_channels` (+ `messages`, `seen`) · `private_chats` (+ `messages`, `seen`) · `mutes` · `blocks` · `canned_replies`. Validation de message par `validMessage`, limite de débit `rateOkS`, `notMuted`.

### 4.5 Jeu
| Collection | Contenu | R | W |
|---|---|---|---|
| `collections/{uid}` | `{ owned:{carId:n}, count, specials, dust, lastPack, bonus, claimed, opened, trades, chal }` | propriétaire / admin | **serveur uniquement** |
| `collections_public` | copie publique lisible | public | serveur |
| `streaks`, `wishlists`, `weekly`, `campaign`, `set_claims`, `referrals`, `special_cards`, `special_grants` | progression | propriétaire / admin | serveur |
| `card_listings` (marché), `trades` | échanges | connecté | serveur |
| `card_battles` (+ `hands`), `battle_queue`, `bt_daily` | batailles | participants | serveur |
| `contests`, `contest_entries`, `contest_votes`, `contest_reports` | concours photo | public | connecté (inscription / vote) puis serveur |
| `cc_challenges`, `cc_entries`, `cc_votes`, `card_chals` | défis communautaires | public | idem |
| `clubs` (+ `chat`, `seen`), `club_members`, `club_posts`, `club_events`, `club_event_rsvp`, `club_clash` | clubs | connecté | membres / serveur |
| `mentors`, `mentor_requests` | mentorat | participants | participants |
| `quiz_proposals` | questions proposées | admin | connecté |
| `events`, `event_photos`, `rsvps` | événements | public | admin / connecté |
| `listings`, `listing_reports` | annonces | public | propriétaire |

### 4.6 PRO
`pro_mods` · `pro_subs/{uid}` · `pro_grants` · `pro_config` · règles `validProMod`, `proActive`.

### 4.7 Collections 100 % serveur (aucune règle client)
`moderators`, `audit_log`, `mail_state`, `follow_notify`, `bt_daily`, `battle_queue`, `card_chals`, `club_clash`, `config/cardStats`, `config/rarityAuto`, `circuitPhotos`.

### 4.8 Éléments hors Firestore
- Storage (`storage.rules`, 88 lignes, **aucune mise à jour autorisée**, seulement création) : `catalog_images/{uid}` (admin, image) · `ui_images/{uid}` (admin, < 8 Mo) · `chat_media/{uid}` (lecture connecté, création propriétaire < 20 Mo, image) · `chat_voice/{uid}` (< 5 Mo, audio) · `avatars/{uid}` (< 5 Mo) · `car_photos/{uid}` (< 5 Mo) · `suggestions/{uid}` (< 5 Mo).
- Sauvegarde : export Firestore hebdomadaire vers `gs://<projet>-backups` (dimanche 03:30).

---

## 5. Cloud Functions

### 5.1 Appelables (`callable`, connexion obligatoire, App Check seulement si `ENFORCE_APPCHECK=true`)
**Jeu** : battleReport, battleQueue, battleInvite / Respond / Cancel / Play / Claim / Emote, battleDailyStart / Play, claimBadgeReward, syncCollection, openPack, craftCard, upgradeCard, fuseCards, lockCard, recycleCards, touchStreak, buyFreeze, seasonClaim, claimWelcome, claimDayCard, clubClash, clubGoal, clubGoalClaim, logAction, weeklyStatus, claimChallenge, cardChallenges, claimCardChallenge, proposeTrade, respondTrade, cancelTrade, claimSpecial, claimReferral, claimSets, pmPlay, quizSubmit, spinWheel, openAdvent, chronoStart, chronoSubmit, survivalStart, survivalSubmit, marketList, marketBuy, marketCancel.
**Admin** : adminGameTool, adminBroadcast, adminGrantCard, adminContest, syncMyClaims, setUserRole, listStaff.
**Compte** : deleteAccount.
**PRO** (si `PRO_ENABLED`) : proCheckout, proPortal, proCancel, proWebhook (HTTP).

### 5.2 Déclencheurs Firestore
| Fonction | Déclencheur | Rôle |
|---|---|---|
| followCatalog | `motorauto_catalog` | notifie les abonnés d'une marque/voiture |
| followPilotCar | `community_cars` | idem pour les voitures de pilotes |
| followSpecialCard | `special_cards` | idem cartes spéciales |
| newsPublished | `news` | notifie une nouveauté |
| pushOnNotification | `users/{uid}/notifications/{nid}` | envoi FCM selon préférences + ne pas déranger |
| onLoginMail | `login_events/{uid}` | e-mail de connexion (si `MAIL_ENABLED`) |
| onNotificationMail | notifications de type `event` | e-mail, 6/heure/utilisateur max |
| proAccountDeleted | suppression `pro_subs/{uid}` | annule l'abonnement et le client Stripe |

### 5.3 Planifiées (fuseau Europe/Paris)
closeDueContests 00:20 · monthlyContest le 1er à 00:10 · cardStatsNightly 03:50 · wishOffers 08:05 · wishDigest 09:40 · dailyReminder 18:00 · weeklyBackup dimanche 03:30.

### 5.4 Particularités
- `functions/` embarque des copies de `game-core.js` et `quiz-bank.js` (générées) et `catalog-static.json` (id, puissance, vitesse, 0-100, nom, marque, catégorie, année, images, brouillon) ; `catalog-variants.json` (981 variantes).
- `loadPool` lit **tout** `motorauto_catalog` (limite 5000).
- Plusieurs tâches planifiées lisent **toute** la collection `collections` ou `users` (limit 5000) : coûteux et plafonné à 5000.

---

## 6. Règles de sécurité actuelles

### 6.1 Firestore (`firestore.rules`, 1438 lignes, 104 blocs `match`)
- Fonctions : `signedIn()`, `isSuper()` = claim `admin` ; `isAdmin()` = `isSuper()` **ou** document `admins/{uid}` ; `isModerator()` = claim ; validations `validMessage`, `validCommunityCar`, `validProMod`, `proActive`, `validNotif`, `notMuted`, `rateOkS`.
- Principe : lecture publique pour le contenu de la vitrine, écriture limitée par liste de champs (`hasOnly`) et par propriétaire ; **toute économie du jeu est écrite uniquement par le serveur**.
- Repli de transition : le compte `admin@motorauto.fr` (e-mail vérifié) reste admin dans `roles.js`, `pro.js` et `deleteAccount`.
- Le détail des 104 blocs se régénère par script (`/tmp/inv/rules2.js`) ; **le fichier de règles complet sera livré en entier en phase 2** (règle de la refonte).

### 6.2 Storage (`storage.rules`) : voir 4.8.
`isAdmin()` = claim ou `firestore.exists(admins/{uid})` (une lecture Firestore par accès).

---

## 7. Bugs, failles, lenteurs et dettes repérés (à ne PAS copier en v2)

### 7.1 Fonctionnement
1. **Notifications push : aucune ne arrive** (signalé par Aaron). Chaîne client/serveur cohérente à la lecture, cause non trouvée. À tester de bout en bout (jeton dans `push_tokens`, API FCM V1 activée, journaux de `pushOnNotification`).
2. **Contact** : pas d'e-mail serveur ; repose sur un message privé à l'admin ou un `mailto:`.
3. **Raretés relatives** qui bougent quand le catalogue grandit (voir 2.5).
4. **Fiches groupées** contraires à la règle « une carte = une voiture » (221 fiches).
5. **Marque répétée dans 54 noms de modèles.**
6. **Images** : 187 fichiers pour 1764 fiches visibles ; images lourdes, non optimisées (`img/` 42 Mo, `share/` 29 Mo).
7. Chat : limite 20 Mo sans compression garantie (la v2 doit compresser côté client).

### 7.2 Sécurité
1. **~1009 usages de `innerHTML`** (+ 38 `insertAdjacentHTML`) protégés seulement par une fonction `esc()` : risque XSS permanent. La v2 passe par React (échappement natif).
2. **Droits admin en 3 mécanismes** (claim, document `admins/{uid}`, repli e-mail `admin@motorauto.fr` codé en dur à plusieurs endroits). À unifier sur les seuls custom claims.
3. **App Check non activé** (la constante `APPCHECK_SITE_KEY` n'est pas renseignée ; voir `docs/SECURITE.md`).
4. Aucune règle de mise à jour sur Storage : correct, mais pas de nettoyage des anciens fichiers.
5. Logique de jeu **copiée à 3 endroits** (`game-core.js` en 3 exemplaires, `game-engine.js` côté client = copie de `functions/game.js`) : risque de divergence et de triche si le moteur client est utilisé en secours.
6. Clés et paramètres : `MAIL_ENABLED` / `PRO_ENABLED` décident si des fonctions existent ; facile d'oublier de les activer.

### 7.3 Performance
1. **≈ 4,2 Mo de JS+CSS** avant la première interaction (bundle1 2,17 Mo, bundle3 1,2 Mo, CSS 674 Ko), dont ≈ 2 Mo de données catalogue.
2. **Lectures Firestore massives** à chaque ouverture de module : likes/votes/réactions 5000 chacun, utilisateurs 300–1000, collections 500, chronos 1000, messages 400–600, et côté serveur `collections`/`users` jusqu'à 5000. Coût et lenteur proportionnels à la croissance.
3. 20 `onSnapshot` pour ~10 désabonnements repérés : fuites d'écouteurs probables.
4. Routage par hash (`#/…`) : mauvais pour le référencement, contourné par des pages générées `voiture/<id>.html`.
5. Firebase « compat » chargé depuis gstatic : pas d'arbre de dépendances allégé (le SDK modulaire v10+ le permet).
6. Polices et logos de marques chargés en plusieurs fois.

### 7.4 Dépôt et hygiène
1. **941 fichiers « copies Finder »** (`… 2.html`, copies dans `node_modules`) encore sur le disque (git n'en suit plus aucune ; `.gitignore` les bloque).
2. **Pas de dossier `.github/workflows`** : le workflow « Build APK » cité dans le cahier des charges n'existe pas ; seul un brouillon `docs/ci/tests.yml` existe.
3. `docs/FEATURES.md` périmé.
4. Fichier vide `data/pro_patch.py` à supprimer.
5. Dépôt : 3322 fichiers suivis par git.
6. Emojis dans les icônes de badges et dans plusieurs textes de l'interface (la v2 interdit l'emoji dans la structure).
7. Branche actuelle `refonte`, la v2 doit partir sur une branche `v2` : ne pas confondre.

---

## 8. Checklist : fonctions citées dans le cahier des charges

| Fonction demandée | Trouvée dans l'ancien site | Remarque |
|---|---|---|
| Catalogue, une carte par voiture | Oui, **mais 221 fiches groupées** | migration nécessaire |
| IP / IC automatiques | Oui (`game-core.js`) | formules reprises en section 2.4 |
| Voiture invisible sans image | Oui (`draft` sans image) | à étendre au jeu et aux compteurs |
| Cartes multi-images qui se débloquent une à une | Partiel `[À CONFIRMER]` | comportement détaillé à décrire |
| Milliers de voitures | 2888 fiches | catalogue à sortir du bundle |
| `scripts/fetch-images.js` compatible | Oui | à conserver |
| Voitures de la communauté | Oui (`community_cars`) | |
| Chronos et classement | Oui (`global_laps`) | lecture 1000 à revoir |
| Chat indépendant, émojis, photos, compression > 1 Mo | Chat oui ; compression non garantie | |
| Profils, photo, bannière depuis ses voitures | Photo oui ; bannière `[À CONFIRMER]` | |
| Jeu de cartes : 25/page, cristaux, Campagne, Boutique, Jeux, Échanges, Défis | Oui | logique serveur à reprendre telle quelle |
| PRO Stripe, 3 mois offerts puis ~5 €, gratuit pour admins, onglet admin | Oui (essai 90 j, 5 €) | |
| Admin complet + admin délégué (custom claims) | Oui | droits de l'admin délégué à lister |
| Événements | Oui | |
| Notifications | Oui, **push en panne** | |
| E-mails Brevo (connexion + événements, jamais messages) | Oui | conforme |
| Nouveautés | Oui (`news-seed.js` + `news`) | |
| Contact → motorautofr@gmail.com | Oui (mailto + message privé) | pas d'envoi serveur |
| Connexion Google + e-mail, sans Apple | Oui (Apple caché) | |
| Pied de page | Oui, texte identique | |

---

## 9. Fonctions de l'ancien site ABSENTES du cahier des charges

À décider une par une (**je ne supprime rien sans votre accord**) : batailles de cartes en direct et duel, fusion, marché de cartes, pass de saison, succès/badges, roue, calendrier de l'Avent, clubs et duel de clubs, mentorat, parrainage, annonces, comparateur, import tout-en-un, concours photo mensuel, albums d'événements, carte des pilotes, éditeur visuel (`ui_layout`), 5 langues, mode « Mon année », messages vocaux, canaux personnalisés, ambiances saisonnières, 18 thèmes (la v2 n'en garde que 2 + 1 personnalisé), sauvegarde hebdomadaire, application Android/iOS (Capacitor).

---

## 10. Questions ouvertes pour Aaron

1. **Fiches groupées** : éclater les 221 fiches en une fiche par modèle (≈ 981 nouvelles fiches) ? Qui fournit les données manquantes (la règle dit « jamais de donnée inventée ») ?
2. **Fonctions de la section 9** : garder, mettre en pause ou supprimer, chacune.
3. **Cartes multi-images** : décrire la règle exacte de déblocage et la courbe de progression.
4. **Bannière de profil** et **admin délégué** : comportement et droits exacts.
5. **Raretés** : figer par lot ou recalculer à l'ajout de voitures ?
6. **Région Firestore** : le cahier dit `eur3`, les fonctions sont en `europe-west1` : on garde l'existant ?
7. **Branche** : créer `v2` depuis `refonte` ou depuis `main` ?
8. **Workflow « Build APK »** : inexistant dans le dépôt ; à créer en phase 9 ?
9. **Push** : on le répare dès la phase 7 (ou avant sur l'ancien site) ?
10. Langues : la v2 garde-t-elle les 5 langues ?

---

## 11. Ce qui manque encore à cet inventaire (honnêteté)
- Détail ligne à ligne des **104 blocs de règles Firestore** : résumé ici, version complète à produire en phase 2.
- Les écrans de l'**admin** et des **réglages** sont listés par onglet, pas décrits champ par champ.
- Les formes exactes de documents de certaines collections secondaires (clubs, annonces, concours) sont à compléter en lisant leur module.
- Aucune mesure Lighthouse faite sur l'ancien site (pas de navigateur ici).

---

## 12. Décisions d'Aaron (21/12/2026, 11:47)
1. **Fiches groupées** : chaque modèle et chaque version devient sa propre carte, avec ses propres caractéristiques, son histoire, etc. Migration du catalogue prévue en phase 3 (script réversible, validé avant application). Les données propres à chaque version seront reprises de l'existant ; ce qui manque sera sourcé, jamais inventé.
2. **Fonctions de la section 9** : on les garde toutes.
3. Cartes multi-images : confirmé — chaque doublon obtenu débloque une nouvelle image de la carte, sans jamais compter deux fois la même image (courbe de progression à fixer en phase 5, validée sur maquette).
4. Bannière de profil, droits de l'admin délégué, compression des photos du chat : comportements décrits en section 3 confirmés.
5. **Push** : à réparer, au moment choisi par l'assistant (phase 7 au plus tard, avant si une cause simple est trouvée).
6. Région Firestore : on garde l'existante (`europe-west1` pour les fonctions, base inchangée). Branche `v2` créée depuis `refonte` (garde tout le travail récent comme référence, `main` n'est jamais touchée). Workflow « Build APK » : à créer en phase 9.
