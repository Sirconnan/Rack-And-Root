# Mettre à jour le jeu (nouvelle version livrée dans le chat)

## Dans l'APK (via GitHub)

1. **Exporte ta sauvegarde** dans le jeu (Paramètres → Exporter). Juste par sécurité.
2. Télécharge le nouveau `rack-and-root.html` depuis le chat.
3. Sur GitHub, ouvre le dossier **`www`** de ton dépôt.
4. **Add file** → **Upload files** → choisis `rack-and-root.html` (pas besoin de le renommer) → **Commit changes**.
   Le workflow le copie automatiquement en `www/index.html`.
5. La compilation démarre seule (onglet **Actions**). Attends la coche verte.
6. Télécharge le nouvel APK (artefact ou Release, voir `BUILD_APK_SANS_COMMANDE.md`, étape 5).
7. Ouvre-le et touche **Mettre à jour** : il s'installe **par-dessus** l'ancien, ta partie est conservée.

Pour une Release : crée un nouveau tag à chaque fois (`v1.0.1`, `v1.1.0`…) : un tag déjà utilisé ne relance pas de Release.

## Quand je te livre un nouveau zip du projet

Le plus souvent, seul le jeu change (`rack-and-root.html`) : la méthode ci-dessus suffit.
Si je te dis que des fichiers du projet ont changé (`.github/workflows/build-apk.yml`, `scripts/…`, `package.json`) :

1. Décompresse le nouveau `rack-and-root-android.zip`.
2. Sur GitHub, ouvre le fichier concerné → icône **crayon** (Edit) → sélectionne tout le texte et remplace-le par le contenu du nouveau fichier → **Commit changes**.
3. Ne touche jamais à `keystore/debug.keystore.b64` ni à l'`appId` de `capacitor.config.json`.

## Pourquoi la partie est conservée

Android garde les données d'une app si la nouvelle version a :

- le **même identifiant** (`fr.mmariet.rackandroot`, dans `capacitor.config.json` : ne le change jamais) ;
- la **même signature**.

Le piège : un APK debug compilé sur une autre machine reçoit normalement une clé debug différente, et Android refuse la mise à jour. Ici, le projet fournit une **clé debug stable** (`keystore/debug.keystore.b64`), utilisée par GitHub comme par ton PC. Ne supprime pas ce fichier.

Le numéro de version interne (`versionCode`) augmente tout seul à chaque compilation : pas besoin d'y toucher.

## Dans le navigateur

Remplace simplement l'ancien `rack-and-root.html` par le nouveau, **au même endroit et avec le même nom**, puis rouvre-le de la même façon. Si ta partie n'apparaît pas : Paramètres → **Importer** ton dernier export.

## Si ça ne marche pas

| Problème | Solution |
|---|---|
| « Application non installée » | Signature différente (clé supprimée ou APK release vs debug). Exporte la sauvegarde, désinstalle, réinstalle, importe. |
| L'APK installé montre encore l'ancienne version | Tu as téléchargé un ancien artefact : prends celui de la **dernière** exécution. |
| `www/index.html` et `www/rack-and-root.html` coexistent | Normal : `rack-and-root.html` est prioritaire et écrase `index.html` à chaque compilation. |
| Sauvegarde refusée après mise à jour | Elle est peut-être corrompue : le jeu essaie la copie de secours automatiquement. Sinon, importe ton export. |

**Avant toute désinstallation : exporte ta sauvegarde.**
