# Audit complet de MOTORAUTO

Phase 1 faite le 30 décembre 2026. État audité : branche `refonte` (7f01c06) + `niveau-banniere.patch`.

- **T** = constaté en testant. **L** = supposé en lisant le code (pas reproduit).
- Le statut de chaque point est dans la partie 0.

## 0. Avancement (phase 2, 30 décembre 2026)

| Lot | Points | État |
|---|---|---|
| 1. Sécurité, bugs, doublons | 1, 2, 3, 6, 15, 16, 24, 25, 26, 27, 35, 37 | **Fait**, testé avec de fausses données. Les règles n'ont pas pu être essayées dans l'émulateur |
| 1 bis. Conversations privées | 28 | **Fait en partie** : un pilote bloqué ne peut plus écrire. L'aperçu du dernier message reste falsifiable par l'un des deux participants (risque faible) |
| 2. Fenêtres et homogénéité | 39, 40, 41, 42, 43, 44, 46, 47 | **Fait** |
| 3. Petits écarts d'affichage et accessibilité | 8, 9, 10, 11, 13, 17, 18, 19, 20 | **Fait**. Le point 20 s'appliquera aux pages Google à la prochaine génération (`scripts/build-seo.js`) |
| 4. Nettoyage | 38, section 7 | **Fait** : fichiers supprimés, 465 classes CSS sans usage retirées (85 Ko). Les règles des barres ne sont pas touchées |
| 5. Vitesse et coûts | 21, 32, 33 | **Fait**, mesures ci-dessous. L'objectif de 90 n'est pas atteint |
| 5 bis. Images et CSS | 22, 23 | **Fait** : CSS réduit de 905 à 816 Ko ; 186 photos allégées (28,6 → 20,2 Mo), même nom et même aspect, à copier dans `img/` |
| 6. Administration | 45 | **Fait** : carte de tête, chiffres en tuiles, onglets en pilules. L'écran PRO a aussi sa carte de tête |
| 6 bis. Petits restes | 48, 49, 50 | **Fait** : messages vides identiques partout, noms de pilotes longs sur deux lignes au podium. Sans objet : les émojis de l'interface sont déjà remplacés par des icônes dessinées, et les réglages ont déjà leur carte de tête |
| 8. Jeu (demande du 30/12) | hors audit | **Fait** : une seule fonction serveur `play` pour tout le jeu, réveillée d'avance ; catalogue de jeu gardé prêt dans `server_cache/pool` ; « Tout récupérer » en un seul appel ; ouvertures de pack et roue raccourcies ; titre de l'ouverture de pack lisible en thème clair. Les anciennes fonctions restent en secours |
| 7. Animations | section 6 | **Fait** : deux durées partout (160 et 250 ms), arrivée des pages en 250 ms au lieu de 520. Barres et ouverture de cartes inchangées. Les animations sans fin s'arrêtent hors de l'écran (barres exclues) |

### Mesures avant et après (téléphone moyen, 4G lente simulée, fausses données)

| Contenu principal affiché | Avant | Après |
|---|---|---|
| Accueil visiteur | 11,3 s | 3,8 s |
| Fiche voiture | 11,4 s | 7,8 s |
| Véhicules | 11,6 s | 7,8 s |

Note Lighthouse dans ces conditions, avant puis après : accueil 36 → 56, fiche 33 → 34, véhicules 31 → 35. Ordinateur, après : accueil 98, fiche 94. L'attente reste dominée par la quantité de code à exécuter ; aller plus loin demande de préparer les fiches côté serveur.

| Au démarrage | Avant | Après |
|---|---|---|
| JavaScript compressé | environ 1,1 Mo | 306 Ko, plus 182 Ko de fiches quand la page en a besoin |
| Lectures de la base pour les j'aime, notes, commentaires, réactions | tout, à chaque arrivée | seulement les nouveautés, relecture entière toutes les 12 h |
| Lectures pour le catalogue | toutes les fiches de la base, à chaque arrivée | 1, plus les fiches modifiées |

**Pas un problème, après vérification** : 4 et 5 (un message court prévient déjà).
**Décisions d'Aaron** : les six thèmes restent ; les administrateurs délégués gardent leurs droits (30) ; doublons réunis sur `audi-rs3-8y` et `aston-martin-dbx707`.
**En attente** : 34 (nombre de voitures sans image dans la base), 36 (valeurs techniques manquantes), 29 (App Check), 7, 12, 14 et 31 (adresses extérieures des photos de profil ; les SVG sont déjà refusés).

### Jeu : ce que le serveur lit à son réveil (fausse base de 2 000 fiches)

| | Avant | Après |
|---|---|---|
| Documents lus avant le premier pack | environ 2 000 | 5 |
| Appels pour récupérer 3 défis | 3, l'un après l'autre | 1 |
| Du toucher à l'apparition des cartes (sans compter le geste) | 0,56 s | 0,40 s |

Le temps réel de réveil du serveur n'a pas pu être mesuré ici : il se verra une fois la fonction déployée.

### Contrôle final (avant l'ajout sur les packs)

- 97 pages en clair à 320, 390, 768, 844 et 1440 px ; en sombre, néon, neutre sombre, visiteur et anglais à 390 px : aucun débordement, aucun texte coupé, aucune erreur JavaScript relevée.
- Les ouvertures de pack ont été recontrôlées après la modification, sur six packs.

### Fichiers supprimés

36 fichiers suivis par Git, 4,9 Mo : 3 icônes en double dans `assets`, 13 listes de travail dans `data`, 5 maquettes dans `docs/maquettes`, 3 anciens `js/bundle1-3.min.js`, 12 anciens scripts. Tous restent récupérables avec l'étiquette `avant-audit`.

## 1. Ce qui a été testé

- 97 adresses (pages, sous-pages, 20 pages d'administration), dans Chrome, avec de fausses données. Aucune donnée réelle n'a été lue ni écrite.
- Clair : 320, 375, 390, 430, 768, 844 (paysage), 1024, 1440 et 1920 px. Aux largeurs autres que 390 et 1440, contrôle allégé (débordements et textes coupés). Sombre et visiteur : 390 et 1440 px.
- 54 ouvertures de fenêtres, environ 40 fenêtres différentes, capturées à 390 px en clair.
- Rôles : visiteur et administrateur principal sur toutes les pages ; membre, PRO et administrateur délégué sur 11 pages.
- Adresses cassées, rechargement direct, bouton retour, textes très longs, hors connexion, fuites de mémoire, défilement du catalogue, Lighthouse, axe (accessibilité, 21 pages).

### Pas testé

| Quoi | Pourquoi |
|---|---|
| Safari / WebKit et vrais téléphones | Navigateur impossible à installer ici |
| Règles Firebase avec l'émulateur | Contrôlées par lecture seulement |
| Inscription, connexion Google, e-mails, paiement Stripe, notifications sur téléphone | Demandent de vrais services |
| Échange entre deux comptes, bataille en direct, publication réelle de story | Demandent deux comptes connectés au vrai serveur |
| Clavier du téléphone qui masque un champ, encoche | Demandent un vrai téléphone |
| Anglais et autres langues, page par page | Seule la présence des traductions est contrôlée |
| Les 6 thèmes | Seuls Clair et Sombre (bleu pétrole) ont été parcourus |

## 2. Mesures de départ

Serveur local compressé, visiteur, fausses données : la vraie connexion Firebase ralentit encore un peu.

| Lighthouse | Performance | Accessibilité | Bonnes pratiques | SEO | Affichage principal | Blocage |
|---|---|---|---|---|---|---|
| Accueil, mobile | **48** | 92 | 100 | 100 | 10,9 s | 1 010 ms |
| Véhicules, mobile | **49** | 95 | 96 | 100 | 11,3 s | 810 ms |
| Fiche voiture, mobile | **46** | 93 | 96 | 100 | 11,7 s | 980 ms |
| Accueil, ordinateur | 90 | 92 | 100 | 100 | 2,0 s | 80 ms |

| Élément | Mesure |
|---|---|
| JavaScript au démarrage | 3,7 Mo (environ 1,1 Mo compressés), dont 380 Ko compressés inutiles à l'accueil |
| CSS | 905 Ko (171 Ko compressés), dont 155 Ko compressés inutiles à l'accueil |
| Images `img/` | 42 Mo, 302 fichiers, la plus lourde 493 Ko |
| `!important` dans le CSS | 792 |
| Tailles de texte / ombres / couleurs différentes dans le CSS | 222 / 212 / 513 |
| Débordement horizontal | **0** sur les 97 adresses et les 9 largeurs |
| Erreurs JavaScript | **1** (point 1) |
| Mémoire après 6 tours de 10 pages | stable (26 Mo, aucun élément en trop) |
| Défilement du catalogue | aucune image lente sur 150 (ordinateur) |

## 3. Problèmes constatés en testant

### Bugs

| N° | Gravité | Page | Fichier | Reproduire | Correction prévue |
|---|---|---|---|---|---|
| 1 | **Critique** | Administration › Concours photo | `js/admin/bo-game.js:70` | Ouvrir la page : elle reste grise. Erreur « ph is not defined » | Lire les photos de circuits avant de s'en servir. Tu ne peux pas gérer le concours tant que ce n'est pas corrigé |
| 2 | Important | Profil introuvable | `js/social/pilot-profile.js` | `#/pilote/nexistepas` : « Message » et « Posts » restent affichés | Page « introuvable » sans ces boutons |
| 3 | Important | Moteur, marque, club introuvables | `js/catalogue/engines.js`, `brand-page.js`, `js/social/clubs.js:94` | `#/moteur/nexistepas` : pas de titre, le bouton retour recouvre le message | Titre, retour et message comme les autres pages |
| 4 | Mineur | Voiture introuvable | `js/router.js` | `#/voiture/nexistepas` renvoie au catalogue sans explication | Page « Cette voiture n'existe pas » |
| 5 | Mineur | Discussion introuvable | `js/chat/tk-main.js` | `#/chat/nexistepas` affiche la liste sans rien dire | Petit message |
| 6 | Mineur | Partage | `js/social/share-sheet.js`, `js/catalogue/share.js` | Sur un appareil sans menu de partage, la bulle affiche l'adresse brute | « Lien copié », ou une fenêtre avec le lien si la copie échoue |
| 7 | Mineur | Accueil | `js/router.js` | L'onglet du navigateur garde le long titre général | Titre court « Accueil » |

### Affichage

| N° | Gravité | Page | Reproduire | Correction prévue |
|---|---|---|---|---|
| 8 | Mineur | Défis communautaires, Jeux | À 320, 375 et 430 px, le lien de parrainage est coupé | Champ sur toute la largeur, bouton dessous |
| 9 | Mineur | Chat | Zone d'écriture haute de 24 px seulement | 44 px |
| 10 | Mineur | Fiche voiture, avis | Étoiles de 32 px, trop petites au doigt | 44 px |
| 11 | Mineur | Fil, club, administration | Petits liens (« Voir les commentaires », « Tout voir », nom du fondateur) de 19 à 32 px de haut | Zone tactile agrandie, même aspect |
| 12 | Mineur | Garages | Un pseudo long est coupé sur la carte | Deux lignes |
| 13 | Mineur | Fiches et jeux, téléphone en paysage | Les en-têtes prennent presque toute la hauteur en paysage | En-tête plus court en paysage |
| 14 | À surveiller | Accueil, Boutique | Le contrôle signale un contraste faible sur la bulle « 2026 », la flamme et le nom du pack : le fond est une image, la mesure n'est pas fiable. Lisibles sur les captures | Ombre légère derrière le texte si tu es d'accord |

**Barres (je n'y touche pas sans ton accord)** : textes de la barre du bas à 11,2 px et pastille « 9+ » à 10,6 px, petits ; contraste du lien actif de la barre haute sur ordinateur 4,28 au lieu de 4,5.

### Accessibilité et référencement

| N° | Gravité | Où | Fichier | Correction prévue |
|---|---|---|---|---|
| 15 | Important | Tout le site : impossible de zoomer | `index.src.html:6` (`maximum-scale=1`) | Retirer. Vérifier que les champs font 16 px pour que l'iPhone ne zoome pas seul |
| 16 | Important | Adresse `motorautoireyv.web.app` au lieu de `motorauto.fr` | `index.src.html:25`, `functions/mail-functions.js:26` | Remplacer. **Redéploiement de fonctions nécessaire** pour la seconde |
| 17 | Mineur | Aucune zone principale déclarée, deux en-têtes | Page commune | Balises `main` et en-têtes corrigées |
| 18 | Mineur | Fiche voiture : pas de titre de premier niveau. Quiz, Duel, Bataille, Plus ou moins, Devine, Suivi : deux | `js/catalogue/`, `js/game/` | Un seul par page |
| 19 | Mineur | Des icônes décoratives annoncées comme images sans nom (fiche, Collection, Nouveautés), une barre de progression sans nom (Cartes) | `js/icons.js`, `js/game/cards.js` | Les cacher ou les nommer |
| 20 | Mineur | Pages Google des voitures : « 5.6 s » avec un point ; description d'accueil générale | `scripts/build-seo.js`, `index.src.html` | Virgule française, description plus précise |

### Performances

| N° | Gravité | Constat | Correction prévue |
|---|---|---|---|
| 21 | **Critique pour l'objectif** | Mobile entre 46 et 49, objectif 90. Tout le JavaScript est chargé avant le premier affichage utile | Charger les jeux, le profil, les réglages, le chat et les données de voitures à l'ouverture de leur page. Premier affichage sans attendre le reste |
| 22 | Important | CSS chargé en entier et bloquant | Styles anciens supprimés après conversion, puis CSS par famille de pages |
| 23 | Mineur | Images jusqu'à 493 Ko | WebP et tailles adaptées |

**Honnêtement** : 90 sur mobile n'est pas garanti sans changer de structure. C'est la partie la plus longue et la plus risquée ; je te donnerai le score atteint, sans le masquer.

## 4. Problèmes supposés en lisant le code

### Sécurité

| N° | Gravité | Problème | Fichier | Correction prévue |
|---|---|---|---|---|
| 24 | **Critique** | Un pilote peut fabriquer une notification qui envoie un autre pilote vers un faux site quand il la touche. Le site bloque l'exécution de code, mais les applis n'ont pas cette protection | `js/common.js:436`, `functions/push.js`, `firebase-messaging-sw.js` | N'accepter que les liens internes, partout |
| 25 | **Critique** | N'importe quel membre peut envoyer des notifications illimitées, texte libre, avec l'apparence d'une notification du jeu | `firestore.rules:1047` | Types réservés au serveur, limite d'envoi |
| 26 | Important | Un membre peut effacer ou falsifier les réactions des autres | `firestore.rules:1753` | Chacun ne modifie que la sienne |
| 27 | Important | Faux chronos possibles : records, XP et badges en dépendent | `firestore.rules` (`global_laps`) | Minimum plausible par circuit, limite d'envoi, sourdine respectée, signalement |
| 28 | Important | Un pilote bloqué peut encore écrire ; l'aperçu du dernier message peut être falsifié | `firestore.rules` (`private_chats`) | Vérifier le blocage et l'auteur |
| 29 | Important | Messages de contact, erreurs et statistiques : écriture sans compte et sans limite | `firestore.rules` | Tailles limitées, puis protection App Check (**ta décision**, réglage dans la console) |
| 30 | **Ta décision** | Un administrateur délégué peut changer le prix du PRO, couper les paiements et offrir le PRO | `firestore.rules`, `js/admin/` | Réserver à l'administrateur principal |
| 31 | Mineur | Photos de profil : n'importe quelle adresse extérieure ; SVG acceptés ; pas de quota | `firestore.rules`, `storage.rules` | Limiter aux adresses du site et à JPG, PNG, WebP |

**Correct** : signature des paiements Stripe, abonnements, cartes et cristaux écrits seulement par le serveur, droits administrateur vérifiés, aucun champ utilisateur non échappé (85 cas contrôlés), aucune clé secrète trouvée. Visiteur, membre et PRO sont renvoyés à l'accueil s'ils ouvrent l'administration (**testé**).

### Coûts, données, code

| N° | Gravité | Problème | Fichier | Correction prévue |
|---|---|---|---|---|
| 32 | Important (argent) | À chaque arrivée : jusqu'à 18 000 lectures de j'aime, notes, commentaires et réactions | `js/social/social.js:56` | Totaux calculés par le serveur, chargés à la demande |
| 33 | Important (argent) | Jusqu'à 400 profils et cinq listes de 500 lus d'un coup | `js/game/gamify.js` | Classement préparé par le serveur |
| 34 | Important | Une voiture sans image, non marquée brouillon, reste visible. 1 476 voitures sur 1 765 n'ont pas d'image dans les fichiers ; leur image vient peut-être de la base, que je ne peux pas compter d'ici | `js/app.js:184` | Cacher toute voiture sans image, sauf dans l'administration, et la retirer du plan du site |
| 35 | **Ta décision** | Deux voitures en double : Audi RS3 8Y, Aston Martin DBX707 | données | Quelle fiche garder ? |
| 36 | **Ta décision** | 46 anomalies techniques, surtout des puissances vides (Koenigsegg CC Prototype et Quant, Jaguar Type 00, Ford Supervan…) | données | Je liste, tu fournis les valeurs |
| 37 | Mineur | Fenêtre grise du navigateur pour ajouter une photo par adresse | `js/app.js:2172` | Fenêtre du site |
| 38 | Mineur | 716 classes CSS et 15 animations sans usage apparent, 24 fonctions jamais appelées, 4 actions sans bouton | tout le site | Suppression, une vérification par élément |

## 5. Homogénéité

### Pages modèles

Fiche voiture, moteur et marque, Profil, Garages, Comparateur, Entraînement et ses jeux, Boutique, Communauté. Leurs points communs : grande image avec arrondi en bas, titre Unbounded, trois chiffres en tuiles bleu clair, boutons en pilule, cartes blanches arrondies, petits dessins bleu pétrole.

### Ce qui reste dans un ancien style

| N° | Élément | Ce qui détonne |
|---|---|---|
| 39 | **Fenêtres** | Dix systèmes différents : bordure de 18, 26 ou 28 px, titre de 14 à 23 px, titre à gauche ou au centre, croix beige ou blanche, fond flou ou assombri, parfois croix **et** bouton « Fermer » |
| 40 | **Fonds beiges** | Les niveaux, ajouter un moteur, questions d'Histoire, offrir un cadeau (administration), choix en haut de Chiffres, Erreurs, Voitures, aperçu d'une annonce |
| 41 | **Petits titres en majuscules** | « MES VOITURES », « MODÉRATION », « ADMINISTRATION », « NIVEAU 2 · APPRENTI » |
| 42 | **Listes déroulantes du téléphone** | Une vingtaine : contact, entretien, sourdine, ajouter une voiture, éditeur de véhicule, Nouveautés, club, marché, comparaison de versions, outils de garage |
| 43 | **Champs** | Gris dans les réglages, l'administration et les modifications de profil ; blancs ailleurs |
| 44 | **Boutons pas en pilule** | Fiche voiture : ajouter une photo, marque suivie, signaler. Fil : réponses de sondage. Administration PRO : onglets |
| 45 | **Administration** | Phrase d'explication sous le titre au lieu de la carte de tête, onglets de trois styles, page PRO à part, éditeur de véhicule ancien |
| 46 | **Recherche** | Loupe absente et texte centré dans « Choisir un circuit » |
| 47 | **Titres sans Unbounded** | « Aller à » (recherche), Comparateur et Duel (Transmission, Sur circuit), Défi de clubs, pages légales, menu de l'administration |
| 48 | **Listes de réglages et de chat** | Correctes mais sans la carte de tête des autres pages |
| 49 | **Émojis dans la structure** | Corriger une info, ajouter une photo, brouillon retrouvé, liste privée, marché, échange, valeur de collection, complet |
| 50 | **Listes et messages vides** | Quatre styles : avec icône, sans icône, encadré pointillé, encadré plein |

Sous-pages à convertir : Connexion et inscription (non ouvertes pendant ce parcours, à recontrôler), PRO, Dons, Contact, pages légales, Réglages, Suivi, Échanges, Défis, toute l'administration.

## 6. Animations

| Élément | Aujourd'hui | Problème | Correction |
|---|---|---|---|
| Pages | Glissement de 10 px, puis blocs en cascade de 420 à 520 ms | Trop long, deux effets l'un sur l'autre | Un seul fondu avec léger glissement, 250 ms |
| Fenêtres | Entrées et sorties différentes selon le système | Selon la fenêtre : monte, grossit, ou apparaît seulement | Une entrée et une sortie, 250 et 180 ms |
| Menus, notifications, recherche | Trois effets | Différents sans raison | Même effet, 180 ms |
| Boutons | 150, 160, 180, 200 ou 300 ms | Cinq durées | 150 ms |
| Cartes et tuiles | 200 à 450 ms, ombre animée | Ombre coûteuse sur mobile | Déplacement seul, 200 ms |
| Onglets et filtres | 200 à 300 ms | Certains sans transition | 180 ms partout |
| Listes | Cascade à l'arrivée seulement | Rien quand un filtre change | Fondu court, 180 ms |
| J'aime | Rebond | Garder | Même courbe |
| Récompenses | 450 à 900 ms | Garder, moment fort | Couper en mouvement réduit |
| Ouverture de cartes | 360 à 900 ms, plusieurs effets | Garder | Ne pas bloquer le toucher |
| Barres de progression | Largeur animée, 450 à 700 ms | Saccade possible | Étirement par `transform` |
| Animations sans fin | Une cinquantaine de règles | Batterie | Arrêtées hors écran |

Plus de 30 courbes différentes ; il en restera trois. Les sursauts éventuels ne sont pas mesurables ici : à juger sur ton téléphone.

## 7. Fichiers à supprimer

**Non suivis par git, copiés d'abord dans un dossier de sauvegarde hors du projet :**

- 1 929 copies « … 2 » et « … 3 » créées par le Mac ou iCloud (1 764 dans `voiture`, 92 dans `marque`, 34 dans `js`, 21 dans `css`, 8 dans `tests`, etc.), environ 20 Mo.
- `outils/captures/` (19 Mo), `firestore-debug.log`.

**Suivis par git, sans usage trouvé :**

- `docs/maquettes/` (460 Ko), trois des quatre fichiers de `scripts/rotor/` (`rotor-d.txt` sert aux pages Google).
- Anciens outils à usage unique : `scripts/patch-batch3.py`, `patch-collection-plus.py`, `patch-logos.py`, `patch-more.py`, `patch-noimg.py`, `patch-order.py`, `patch-perf.py`.
- `assets/icon-180.png`, `icon-192.png`, `icon-maskable-512.png` (remplacées par les versions « petrole »).

**Je garde** : `js/jump.js` (utilisé par les pages Google des marques, moteurs et voitures), `assets/avatars/` (utilisé à l'inscription), `js/game/world-geo.js` (utilisé par Histoire), `chat.html` (anciens liens de notification), `apk/`, `app-ios/`.

**Doute, ta décision** :

- `data/` (624 Ko, listes de voitures déjà importées).
- `img/auto/` (13 photos, 2,4 Mo) : non citée dans le code, mais peut-être utilisée par des fiches de la base.
- `scripts/add-cars.js`, `audit-indices.js`, `review-images.js`.

**Historique git** : le dossier `.git` pèse 877 Mo, dont 670 Mo d'objets non rangés. Un `git gc` devrait en récupérer une grande partie, sans perte d'historique.

## 8. Décisions attendues

1. **Thèmes** : six existent aujourd'hui, la demande dit « un seul thème, bleu pétrole, clair et sombre ». Retirer Neutre et Néon ? Les pilotes qui les utilisent passeraient en Clair ou Sombre.
2. **Fenêtres** : modèle unique proposé, celui de la fenêtre Niveau : 28 px d'arrondi, titre Unbounded, croix ronde blanche, fond assombri sans flou, pas de bouton « Fermer » en double.
3. **Administrateurs délégués** : leur retirer le prix du PRO, les paiements et les accès PRO offerts ?
4. **Doublons** : quelle fiche garder pour la RS3 8Y et la DBX707 ?
5. **Fichiers en doute** : `data/`, `img/auto/` et les trois scripts.
