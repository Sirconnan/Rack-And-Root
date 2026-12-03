# Obtenir l'APK sans taper une seule commande (GitHub Actions)

GitHub compile l'APK pour toi, gratuitement. Tout se fait dans le navigateur, sur PC ou téléphone.
La première fois prend environ 20 minutes. Les mises à jour ensuite : 2 minutes de ton côté.

## 1. Créer un compte et un dépôt

1. Va sur **github.com** et crée un compte (« Sign up »), ou connecte-toi.
2. En haut à droite, touche **+** → **New repository**.
3. Nom : `rack-and-root-android`.
4. Choisis **Private** (ou Public, comme tu veux).
5. Ne coche rien d'autre. Touche **Create repository**.

## 2. Téléverser les fichiers du projet

D'abord, décompresse `rack-and-root-android.zip` (sur PC : clic droit → Extraire ; sur Android : app Fichiers → toucher le zip → Extraire).

### Sur PC (le plus simple)

1. Sur la page du dépôt vide, clique sur le lien **uploading an existing file**.
2. Ouvre le dossier `rack-and-root-android` décompressé.
3. Sélectionne **tout son contenu** (`docs`, `keystore`, `resources`, `scripts`, `www`, `package.json`, `capacitor.config.json`, `README.md`, `CHANGELOG.md`, `.gitignore`) et **glisse-le** dans la page. Les sous-dossiers sont conservés.
4. En bas, clique **Commit changes**.
5. Le dossier caché `.github` est presque toujours ignoré par le glisser-déposer : crée-le à l'étape 3.

### Sur téléphone

L'upload mobile met tous les fichiers dans le dossier où tu te trouves. Astuce : on crée d'abord chaque dossier, puis on téléverse dedans.

1. Sur le dépôt : **Add file** → **Upload files** → choisis `package.json`, `capacitor.config.json`, `README.md`, `CHANGELOG.md` → **Commit changes**.
2. Pour chaque dossier (`www`, `www/assets/css`, `www/assets/js`, `scripts`, `resources`, `keystore`, `docs`) :
   1. **Add file** → **Create new file**.
   2. Dans le nom, tape par exemple `www/vide.txt` (le `/` crée le dossier), écris `x` dans le contenu, **Commit changes**.
   3. Ouvre le dossier `www` dans la liste, puis **Add file** → **Upload files**, choisis les fichiers de ce dossier → **Commit changes**.
3. Contenu attendu :
   - `www/index.html` et `www/assets/` (le jeu) : `www/assets/css/style.css` et les 12 fichiers de `www/assets/js/`
   - `scripts/prepare-web.mjs`, `scripts/make-assets.mjs`, `scripts/patch-android.mjs`
   - `resources/icon.svg`
   - `keystore/debug.keystore.b64`
   - `docs/…` (facultatif)

## 3. Créer le fichier du workflow (`.github/workflows/build-apk.yml`)

1. Sur la page du dépôt : **Add file** → **Create new file**.
2. Dans le champ du nom, tape exactement : `.github/workflows/build-apk.yml`
   (chaque `/` crée un dossier ; le point au début est important).
3. Ouvre le fichier `build-apk.yml` du zip avec un éditeur de texte, **copie tout** son contenu.
4. **Colle**-le dans la grande zone de texte de GitHub.
5. Clique **Commit changes** (deux fois si une fenêtre de confirmation s'ouvre).

## 4. Lancer la compilation

Le commit de l'étape 3 lance déjà la compilation. Pour la relancer à la main :

1. Onglet **Actions** du dépôt.
2. À gauche, **Build APK**.
3. Bouton **Run workflow** → **Run workflow**.
4. Attends 5 à 10 minutes. Une **coche verte** = réussi. Une **croix rouge** = voir « Si ça ne marche pas ».

## 5. Télécharger l'APK

**Méthode simple (artefact)** :

1. Onglet **Actions** → clique sur la dernière exécution réussie.
2. En bas, section **Artifacts** → **rack-and-root-apk**. Un fichier `.zip` se télécharge.
3. Décompresse-le : tu obtiens `rack-and-root-1.1.6-debug.apk`.

**Méthode « Release » (APK direct, sans zip)** :

1. Sur la page du dépôt, à droite : **Releases** → **Create a new release**.
2. **Choose a tag** → tape `v1.1.6` → **Create new tag**.
3. **Publish release**.
4. Attends la fin de la compilation (onglet Actions), puis reviens sur la release : l'APK est dans **Assets**.

## 6. Installer sur Android

1. Ouvre le fichier `.apk` (depuis les téléchargements ou l'app Fichiers).
2. Android demande d'**autoriser l'installation d'applis inconnues** pour Chrome ou Fichiers : touche **Paramètres** → active **Autoriser cette source** → retour.
3. Touche **Installer**.
4. **Play Protect** peut avertir « appli non vérifiée » : touche **Plus de détails** → **Installer quand même** (c'est normal pour un APK que tu as compilé toi-même).
5. L'icône **Rack & Root** apparaît. Lance-la.

## Optionnel : APK « release » signé

Inutile pour jouer. L'APK debug est la cible par défaut, et il se met à jour par-dessus lui-même grâce à la clé debug stable fournie dans `keystore/`.

Un APK release a besoin d'une clé que tu dois générer une fois (une commande `keytool`, voir `BUILD_APK_EN_LOCAL.md`, section « Clé release »). Ensuite :

1. Dépôt → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**.
2. Crée ces 4 secrets : `RELEASE_KEYSTORE_BASE64`, `RELEASE_STORE_PASSWORD`, `RELEASE_KEY_ALIAS`, `RELEASE_KEY_PASSWORD`.
3. Relance le workflow : un second APK `…-release.apk` apparaît.

Attention : debug et release ont des **signatures différentes**. Passer de l'un à l'autre oblige à désinstaller. **Exporte ta sauvegarde avant.**

## Si ça ne marche pas

| Symptôme | Cause probable | Solution |
|---|---|---|
| L'onglet Actions ne montre pas « Build APK » | Le fichier du workflow est mal placé | Il doit être exactement `.github/workflows/build-apk.yml` (avec le point). |
| Croix rouge à « Vérifier les fichiers du jeu » | Un fichier du jeu manque ou n'est pas dans le bon dossier | Ouvre l'étape : le message liste les fichiers manquants (ex. `assets/js/main.js`). Ils doivent être dans `www/assets/js/`. |
| Croix rouge à « Installer les dépendances » | Panne réseau passagère | **Re-run jobs**. Si ça persiste, envoie-moi le message d'erreur. |
| Croix rouge à « Compiler l'APK » | Erreur Gradle | Ouvre l'étape, copie les 30 dernières lignes rouges, envoie-les moi. |
| « Générer les icônes » en orange | Conversion de l'icône ratée | Sans gravité : l'APK est compilé avec l'icône par défaut. Signale-le moi. |
| « Application non installée » | Une version avec une autre signature est déjà installée | Exporte ta sauvegarde, désinstalle l'ancienne app, réinstalle. |
| « Le package semble non valide » | Téléchargement incomplet, ou zip non décompressé | Retélécharge. Installe le `.apk`, pas le `.zip`. |
| Artefact introuvable | Les artefacts expirent après 30 jours | Relance le workflow (Run workflow). |
| Fichier `.yml` refusé (« Invalid workflow file ») | Indentation abîmée au copier-coller | Recopie tout le fichier d'un coup, sans retoucher les espaces. |
