# Mettre à jour le jeu (nouvelle version livrée dans le chat)

Depuis la 1.1.2, le jeu n'est plus un seul fichier mais un petit dossier :

```
www/
├── index.html
├── manifest.webmanifest   (depuis 1.1.4)
├── sw.js                  (depuis 1.1.4)
└── assets/
    ├── css/style.css
    ├── js/   (12 fichiers .js)
    └── img/  (icônes et images, depuis 1.1.4)
```

Je te livre `rack-and-root-web.zip` (exactement ce contenu) et je te dis **quels fichiers ont changé** : souvent, seuls un ou deux `.js` bougent.

## Dans l'APK (via GitHub)

1. **Exporte ta sauvegarde** dans le jeu (Paramètres → Exporter). Juste par sécurité.
2. Décompresse `rack-and-root-web.zip` (app Fichiers → toucher le zip → Extraire).
3. Sur GitHub, pour chaque fichier modifié, ouvre **son dossier** puis **Add file** → **Upload files** → choisis le fichier → **Commit changes** :
   - `index.html`, `sw.js`, `manifest.webmanifest` → dossier **`www`**
   - les images → dossier **`www/assets/img`** (première fois : crée-le avec un fichier `vide.txt`, comme ci-dessous)
   - `style.css` → dossier **`www/assets/css`**
   - les `.js` → dossier **`www/assets/js`**

   Sur téléphone, GitHub dépose les fichiers **dans le dossier ouvert** : vérifie bien où tu es avant d'envoyer.
4. La compilation démarre seule (onglet **Actions**). Attends la coche verte. Si un fichier manque ou est mal rangé, l'étape « Vérifier les fichiers du jeu » le dit en rouge.
5. Télécharge le nouvel APK (artefact ou Release, voir `BUILD_APK_SANS_COMMANDE.md`, étape 5).
6. Ouvre-le et touche **Mettre à jour** : il s'installe **par-dessus** l'ancien, ta partie est conservée.

Pour une Release : crée un nouveau tag à chaque fois (`v1.1.2`, `v1.1.3`…) : un tag déjà utilisé ne relance pas de Release.

### Passage de la 1.1.1 à la 1.1.2 (une seule fois)

1. **`.gitignore`** (à la racine) : crayon (Edit), remplace la ligne `assets/` par `/assets/` → **Commit changes**. Sinon le dossier `www/assets/` risque d'être ignoré.
2. **`scripts/prepare-web.mjs`** : crayon (Edit), remplace tout par le contenu du nouveau fichier du zip du projet → **Commit changes**. Il vérifie que tous les fichiers du jeu sont là.
3. Envoie le nouveau `index.html` dans `www` (il remplace l'ancien). Supprime `www/rack-and-root.html` s'il existe : ouvre-le → **⋯** → **Delete file**.
4. Crée les dossiers : **Add file** → **Create new file** → nom `www/assets/css/vide.txt`, contenu `x` → **Commit changes**. Pareil avec `www/assets/js/vide.txt`.
5. Envoie `style.css` dans `www/assets/css` et les 12 `.js` dans `www/assets/js` (tu peux tous les sélectionner d'un coup).
6. Supprime les deux `vide.txt`.

## Quand je te livre un nouveau zip du projet

Si je te dis que des fichiers du projet ont changé (`.github/workflows/build-apk.yml`, `scripts/…`, `package.json`) :

1. Décompresse le nouveau `rack-and-root-android.zip`.
2. Sur GitHub, ouvre le fichier concerné → icône **crayon** (Edit) → sélectionne tout le texte et remplace-le par le contenu du nouveau fichier → **Commit changes**.
3. Ne touche jamais à `keystore/debug.keystore.b64` ni à l'`appId` de `capacitor.config.json`.

## Numéros de version (x.y.z)
- **Correctif** (bug, réglage, équilibrage) : z monte d'un, ex. 1.2.0 → 1.2.1.
- **Nouvelle fonctionnalité** : y monte d'un et z repart à 0, ex. 1.2.3 → 1.3.0.
- **Gros changement** : x monte d'un, y et z repartent à 0, ex. 1.4.2 → 2.0.0.
- La prochaine version livrée sera la 1.2.0, puis Claude applique ces règles tout seul.

## Pourquoi la partie est conservée

Android garde les données d'une app si la nouvelle version a :

- le **même identifiant** (`fr.mmariet.rackandroot`, dans `capacitor.config.json` : ne le change jamais) ;
- la **même signature**.

Le piège : un APK debug compilé sur une autre machine reçoit normalement une clé debug différente, et Android refuse la mise à jour. Ici, le projet fournit une **clé debug stable** (`keystore/debug.keystore.b64`), utilisée par GitHub comme par ton PC. Ne supprime pas ce fichier.

Le numéro de version interne (`versionCode`) augmente tout seul à chaque compilation : pas besoin d'y toucher.

## Dans le navigateur

Voir `JOUER_DANS_LE_NAVIGATEUR.md`. Remplace le dossier entier par le nouveau, **au même endroit**. Si ta partie n'apparaît pas : Paramètres → **Importer** ton dernier export.

## Si ça ne marche pas

| Problème | Solution |
|---|---|
| Croix rouge à « Vérifier les fichiers du jeu » | Le message liste les fichiers manquants : envoie-les dans le bon dossier (`www/assets/js/…`). |
| Page noire au lancement de l'APK | Un `.js` est d'une ancienne version : renvoie tous les fichiers de `rack-and-root-web.zip`. |
| « Application non installée » | Signature différente (clé supprimée ou APK release vs debug). Exporte la sauvegarde, désinstalle, réinstalle, importe. |
| L'APK installé montre encore l'ancienne version | Tu as téléchargé un ancien artefact : prends celui de la **dernière** exécution. |
| Sauvegarde refusée après mise à jour | Elle est peut-être corrompue : le jeu essaie la copie de secours automatiquement. Sinon, importe ton export. |

**Avant toute désinstallation : exporte ta sauvegarde.**
