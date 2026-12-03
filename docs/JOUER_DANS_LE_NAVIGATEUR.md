# Jouer dans le navigateur (sans rien installer)

Le jeu tient dans **un seul fichier** : `rack-and-root.html`. Pas de site web, pas de serveur.

## 1. Mettre le fichier sur le téléphone

Au choix :

1. **Depuis le chat** : touche le fichier `rack-and-root.html` puis « Télécharger ». Il arrive dans le dossier **Téléchargements**.
2. **Depuis le PC, par câble USB** : branche le téléphone, choisis « Transfert de fichiers » sur la notification, copie le fichier dans `Download/`.
3. **Par Nextcloud (ou Drive, mail…)** : dépose le fichier sur le PC, puis sur le téléphone ouvre l'app Nextcloud, touche le fichier, et choisis « Télécharger » ou « Exporter vers… → Fichiers ».

## 2. Ouvrir le jeu

1. Ouvre l'app **Fichiers** (ou « Files by Google »).
2. Va dans **Téléchargements**.
3. Appui long sur `rack-and-root.html` → menu **⋮** → **Ouvrir avec**.
4. Choisis **Chrome** (ou Firefox). Coche « Toujours » si tu veux.
5. Le jeu démarre. Il marche hors ligne.

Astuce : si l'app Fichiers ouvre le fichier dans sa propre visionneuse, utilise bien « Ouvrir avec » pour forcer Chrome.

## 3. Raccourci sur l'écran d'accueil

1. Jeu ouvert dans Chrome, touche **⋮** en haut à droite.
2. Choisis **Ajouter à l'écran d'accueil** (ou « Installer »), puis **Ajouter**.

Selon la version de Chrome, cette option peut manquer pour un fichier local. Dans ce cas, garde le raccourci de l'app Fichiers, ou installe l'APK (voir `BUILD_APK_SANS_COMMANDE.md`).

## 4. Les limites (à lire)

- Ouvert comme fichier, le jeu enregistre la partie dans le stockage du navigateur. **Ce stockage n'est pas garanti** : il peut être lié au chemin exact du fichier. Si tu rouvres le fichier par un autre moyen (autre app, fichier déplacé, renommé, re-téléchargé), le navigateur peut voir un « nouveau site » et ta partie semble disparaître.
- Vider les données de Chrome efface aussi la partie.
- Le jeu te prévient au lancement si la sauvegarde automatique ne fonctionne pas, et te rappelle **toutes les heures de jeu** d'exporter.

**La parade : l'export.** Paramètres → Sauvegarde → **Exporter** → « Télécharger .json » (ou « Copier »). Pour récupérer : **Importer** → choisis le fichier ou colle le code. Le même export marche dans l'APK : c'est comme ça qu'on passe du navigateur à l'APK.

Pour une sauvegarde fiable sans y penser : **l'APK** est la meilleure option.

## Si ça ne marche pas

| Problème | Solution |
|---|---|
| Le fichier s'affiche en texte brut | Il a été renommé en `.txt` : renomme-le en `.html`, puis « Ouvrir avec » Chrome. |
| Page blanche | Mets Chrome à jour. Essaie Firefox. Vérifie que le fichier est complet (plus de 100 Ko). |
| La partie a disparu | Rouvre le fichier exactement comme la première fois. Sinon, importe ton dernier export. |
| Pas de son | Monte le volume dans Paramètres. Le son démarre au premier tap (règle des navigateurs). |
| Pas de vibration | Active « Vibrations » dans Paramètres. Certains navigateurs ou modes économie d'énergie les bloquent. |
| « Copier » ne marche pas | Sélectionne le texte à la main (appui long dans la zone), ou utilise « Télécharger .json ». |
