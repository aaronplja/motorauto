# MOTORAUTO sur le Play Store : guide pas à pas

Ce dossier `apk/` transforme le site en application Android avec **Capacitor** (même principe que `app-ios/`).
L'application embarque une copie du site et ajoute du natif : connexion Google, notifications push.
Le site (motorauto.fr) ne change pas. Tout se fait sur ton Mac.

---------------------------------------------------------------------------------------------------

## 0. Ce qu'il te faut

| Quoi | Détail |
|---|---|
| **Android Studio** | gratuit, https://developer.android.com/studio (il embarque Java 21) |
| **Node.js** 22 (LTS) | déjà installé pour le site |
| **Compte Google Play Console** | 25 $ une seule fois, https://play.google.com/console/signup |
| Un téléphone Android (conseillé) | pour tester avant d'envoyer |
| **12 testeurs** | voir étape 7 : obligatoire pour un compte « particulier » |

Règles Google à connaître en 2026 :
- les nouvelles applications doivent viser **Android 16 (API 36)** : c'est le cas avec Capacitor 8 (`package.json` de ce dossier) ;
- un compte développeur **particulier** doit d'abord mener un **test fermé avec au moins 12 testeurs pendant 14 jours d'affilée** avant de demander l'accès à la production.
  Source : https://support.google.com/googleplay/android-developer/answer/14151465

## 1. Compte Google Play Console (particulier)

1. https://play.google.com/console/signup avec un compte Google dédié à MOTORAUTO (pas ton compte personnel de tous les jours).
2. Type de compte : **Personnel** (ton nom légal PELLEJA Aaron sera affiché comme éditeur). Paie les 25 $.
3. Vérification d'identité : pièce d'identité + justificatif d'adresse + téléphone. Prévoir quelques jours.
4. Déclaration « commerçant » (DSA, Europe) : pour une app gratuite faite à titre non professionnel, déclare **ne pas être commerçant**.
   Ton adresse n'est alors pas affichée publiquement, seulement l'e-mail de contact.

## 2. Préparer le projet (Terminal, dans ce dossier)

```bash
cd apk
npm install                 # installe Capacitor et les plugins
npm run web                 # copie le site dans www/
npm run add-android         # crée le projet Android (dossier android/), une seule fois
npm run assets              # génère l'icône et l'écran de démarrage depuis assets/
npm run sync                # copie le site dans l'app et installe les plugins natifs
npm run open                # ouvre Android Studio
```
> À chaque modification du site : `npm run sync`, puis relance depuis Android Studio.
> Si `npm install` affiche une erreur de version, copie-la-moi : on ajuste `package.json`.

## 3. Firebase (une seule fois)

1. Console Firebase › projet **motorautoireyv** › ⚙ Paramètres › « Vos applications » › **Ajouter une application Android**.
   - Nom du package : `fr.motorauto.app` (identique à `capacitor.config.json`).
   - Télécharge **google-services.json** et place-le dans `apk/android/app/`.
2. **Empreintes SHA** (sans elles, la connexion Google échoue) : Firebase › ⚙ › ton app Android › « Ajouter une empreinte ».
   - Empreinte de debug : `cd android && ./gradlew signingReport` (copie SHA-1 et SHA-256 de « debug »).
   - Empreinte **Play** : après le premier envoi, Play Console › ton app › Configuration › **Intégrité de l'application** › Signature d'application › copie les SHA-1 et SHA-256 de « Certificat de signature d'application » et ajoute-les aussi dans Firebase. Re-télécharge ensuite `google-services.json`.
3. Authentication › Méthode de connexion : **Google** doit être activé (déjà le cas pour le site).
4. Publie les **règles Firestore** et redéploie les fonctions (le serveur sait maintenant envoyer des notifications aux appareils Android) :
   ```bash
   firebase deploy --only firestore:rules,functions --project motorautoireyv
   ```
5. Photos dans l'app : `gsutil cors set app-ios/cors.json gs://motorautoireyv.firebasestorage.app` (déjà fait pour iOS : inutile de recommencer).

## 4. Réglages Android

Fichier `android/app/src/main/AndroidManifest.xml` : ajoute avant `<application` :
```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
```
(caméra : photos de voiture ; micro : messages vocaux du salon ; notifications : Android 13 et plus.)

Fichier `android/variables.gradle` : vérifie `targetSdkVersion = 36` et `compileSdkVersion = 36`.

Fichier `android/app/build.gradle` : `versionCode 1`, `versionName "1.0"`. **À chaque nouvel envoi, augmente `versionCode`** (2, 3, 4…).

## 5. Tester sur ton téléphone

1. Téléphone : Paramètres › À propos › touche 7 fois « Numéro de build » › Options pour les développeurs › **Débogage USB**.
2. Branche-le, choisis-le en haut d'Android Studio, ▶ Run.
3. Vérifie : ouverture, connexion e-mail, connexion **Google**, ajout de voiture avec photo, message vocal, notification (envoie-toi un message depuis un autre compte), suppression de compte.

## 6. Fabriquer le fichier à envoyer (AAB signé)

1. Crée ta **clé d'envoi** (une seule fois) :
   ```bash
   keytool -genkey -v -keystore ~/motorauto-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
   ```
   **Sauvegarde ce fichier et son mot de passe** (clé USB + gestionnaire de mots de passe) : il sert pour toutes les mises à jour.
   Ne le mets jamais dans git (`.gitignore` l'exclut déjà).
2. Android Studio › **Build › Generate Signed App Bundle / APK › Android App Bundle** › choisis `motorauto-upload.jks` › **release** › Create.
3. Le fichier `app-release.aab` est dans `android/app/release/`.

Google gère la clé finale (**Play App Signing**, activé par défaut) : si tu perds la clé d'envoi, on peut la réinitialiser. 

## 7. Play Console : créer l'app et passer le test fermé

1. **Créer une application** : nom `MOTORAUTO`, langue française, **Application**, **Gratuite**, coche les déclarations.
2. Tableau de bord › **Configurer votre application** : remplis chaque tâche avec `FICHE-PLAY-STORE.md` :
   - Politique de confidentialité : `https://motorauto.fr/#/legal/confidentialite`
   - **Accès à l'application** : fournis un **compte de démonstration** (e-mail + mot de passe d'un compte test créé dans l'app) : l'inscription est obligatoire pour la plupart des fonctions.
   - Annonces : **non** (aucune publicité).
   - **Classification du contenu** (questionnaire IARC) : contenus créés par les utilisateurs = oui, messagerie = oui, pas de violence, pas de jeux d'argent (packs gratuits et virtuels).
   - **Public cible** : tranche **16 ans et plus** (l'inscription est ouverte dès 15 ans dans les CGU : choisis 16+ pour ne pas entrer dans le programme « Familles », ou relève l'âge minimum à 16 ans dans les CGU pour que tout soit cohérent).
   - **Sécurité des données** : voir tableau dans `FICHE-PLAY-STORE.md`.
   - **Suppression de compte** : indique la fonction de l'app (Mon garage › Réglages › Supprimer mon compte) **et une adresse web** qui explique comment faire (la page de confidentialité).
   - Catégorie : **Auto et véhicules**, e-mail de contact : motorautofr@gmail.com.
3. **Test › Test fermé › Créer un parcours** : importe l'AAB, ajoute une liste de **testeurs (au moins 12 adresses Gmail)**. Envoie-leur le lien d'inscription au test.
   - Chaque testeur doit **accepter l'invitation et rester inscrit 14 jours consécutifs**. Garde-les actifs (qu'ils ouvrent l'app de temps en temps) et note leurs retours.
4. Après 14 jours : Tableau de bord › **Demander l'accès à la production** (questionnaire sur le test : ce que tu as corrigé grâce aux retours). Réponse sous quelques jours.
5. **Production › Créer une version** : même AAB (ou plus récent), notes de version, **Examiner puis déployer**. Premier examen : de quelques heures à environ une semaine.

## 8. Visuels demandés

| Visuel | Taille | Remarque |
|---|---|---|
| Icône | 512 × 512 px, PNG | issue de `assets/icon-only.png` (à exporter en 512) |
| Image de présentation | 1024 × 500 px | bannière avec le logo et « Catalogue · Cartes · Pilotes » |
| Captures téléphone | 2 à 8, rapport 9:16 (ex. 1080 × 1920) | vraies captures de l'app (catalogue, pack, garage, salon) |

## 9. Si Google refuse

Causes fréquentes : **fonctionnalités minimales** (site simplement emballé : liste les fonctions natives, Google natif, push, caméra, micro, jeu de cartes), **contenus des utilisateurs** (montre où signaler et bloquer), **compte de démonstration** qui ne marche pas, **déclaration de données** incohérente avec la politique de confidentialité. Envoie-moi le message de refus : je corrige.

## 10. Mises à jour

Modification du site → `npm run sync` → augmente `versionCode` → nouveau AAB signé → Production (ou test) › Créer une version.
Le site se met à jour tout seul avec ton `git push` habituel ; l'application embarque sa copie, donc elle se met à jour via le Play Store.

## Fabriquer motorauto.apk (nom et icône corrects) en une commande

```
cd apk
npm install
npm run apk            # -> apk/motorauto.apk (test, installable directement)
npm run apk:release    # -> apk/motorauto.apk signé + apk/motorauto.aab (Play Store)
```
Le script reconstruit le site, génère les icônes depuis `assets/`, nomme le fichier `motorauto.apk` et le libellé « MOTORAUTO », puis copie le résultat dans `apk/`.
Il faut le SDK Android (Android Studio) et Java 21. Si une ancienne version « app-debug » est déjà installée avec l'icône générique, désinstalle-la avant.
