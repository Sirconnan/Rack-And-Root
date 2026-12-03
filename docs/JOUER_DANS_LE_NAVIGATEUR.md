# Jouer dans le navigateur (sans rien installer)

Le jeu est un petit dossier : `index.html` + `assets/` (css et js). Pas de serveur, pas d'installation.
Je te le livre sous forme de `rack-and-root-web.zip`.

## Sur PC

1. Décompresse `rack-and-root-web.zip` (clic droit → Extraire). Garde `index.html` et `assets/` **ensemble**, dans le même dossier.
2. Double-clique sur `index.html` : il s'ouvre dans ton navigateur (Firefox, Chrome…). Le jeu marche hors ligne.

## Sur téléphone : installer l'application web

Le jeu en ligne est à **https://idle.marietm.fr** (une fois mis en ligne, voir `HEBERGER_LA_VERSION_WEB.md`). Il s'installe comme une application :

- **Android (Chrome)** : ouvre l'adresse, puis **Paramètres du jeu → Application → Installer l'application**. Ou menu **⋮** de Chrome → **Installer l'application**.
- **iPhone (Safari)** : touche **Partager** (le carré avec une flèche), puis **Sur l'écran d'accueil**.

L'icône Rack & Root arrive sur l'écran d'accueil : plein écran, et le jeu **marche hors ligne**. Quand une nouvelle version est en ligne, l'application se met à jour toute seule au lancement (elle sauvegarde, puis se recharge une fois).

Ouvrir `index.html` depuis l'app Fichiers du téléphone **ne marche pas de façon fiable** (écran noir) : passe par l'adresse en ligne ou par l'APK.

## Les limites (à lire)

- Dans un navigateur, la partie est enregistrée dans le stockage du navigateur. **Ce stockage n'est pas garanti** : il est lié à l'adresse exacte de la page. Si tu déplaces ou renommes le dossier, le navigateur peut voir un « nouveau site » et ta partie semble disparaître.
- Vider les données du navigateur efface aussi la partie.
- Le jeu te prévient au lancement si la sauvegarde automatique ne fonctionne pas, et te rappelle **toutes les heures de jeu** d'exporter.

**La parade : l'export.** Paramètres → Sauvegarde → **Exporter** → « Télécharger .json » (ou « Copier »). Pour récupérer : **Importer** → choisis le fichier ou colle le code. Le même export marche dans l'APK : c'est comme ça qu'on passe du navigateur à l'APK.

## Si ça ne marche pas

| Problème | Solution |
|---|---|
| Écran noir ou page sans style | `assets/` n'est pas à côté de `index.html`. Redécompresse le zip sans rien déplacer. |
| La partie a disparu | Rouvre `index.html` au même endroit que d'habitude. Sinon, importe ton dernier export. |
| Pas de son | Monte le volume dans Paramètres. Le son démarre au premier tap (règle des navigateurs). |
| Pas de vibration | Active « Vibrations » dans Paramètres. Certains navigateurs ou modes économie d'énergie les bloquent. |
| « Copier » ne marche pas | Sélectionne le texte à la main (appui long dans la zone), ou utilise « Télécharger .json ». |
