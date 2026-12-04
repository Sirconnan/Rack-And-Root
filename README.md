# Rack & Root — projet Android (Capacitor 8) · v1.3.0

Idle game cybersécurité (Debian / Proxmox), en français et en anglais. Le jeu est dans `www/` :

```
www/
├── index.html
├── manifest.webmanifest, sw.js   (application web installable, hors ligne)
└── assets/
    ├── css/style.css
    ├── img/  icônes, hero-photo.png (aperçu des liens), captures
    └── js/   data.js, i18n.js, core.js, platform.js, systems.js, loop.js,
              ui-base.js, ui-infra.js, ui-world.js, ui-menus.js, selftest.js, main.js
```

Les scripts sont chargés dans cet ordre par `index.html` (chacun utilise ceux d'avant). Aucune dépendance externe, aucune étape de compilation : c'est du HTML/CSS/JS tel quel.

- **Jouer sans installer / installer l'app web** : `docs/JOUER_DANS_LE_NAVIGATEUR.md` · **Mettre la version web en ligne** : `docs/HEBERGER_LA_VERSION_WEB.md`
- **APK sans commande (GitHub Actions)** : `docs/BUILD_APK_SANS_COMMANDE.md` ← méthode principale
- **APK sur PC Linux** : `docs/BUILD_APK_EN_LOCAL.md`
- **Mettre à jour le jeu** : `docs/METTRE_A_JOUR.md` · **Historique** : `CHANGELOG.md` · **Choix de conception** : `docs/DECISIONS.md`

Le dossier `android/` n'est pas versionné : le workflow `.github/workflows/build-apk.yml` le génère, applique portrait, version et signature (`scripts/patch-android.mjs`), et produit l'APK.
`keystore/debug.keystore.b64` est une clé **debug** stable : elle permet d'installer chaque nouvelle version par-dessus l'ancienne. Ne la supprime pas.
App ID : `fr.mmariet.rackandroot` (ne pas changer, sinon la sauvegarde ne suit pas). Avant toute désinstallation : exporte ta sauvegarde (Paramètres → Exporter).

## Licence et auteurs
Copyright (c) 2026 Medrick Mariet. Double licence, au choix :
- **MIT** : voir [`LICENSE-MIT`](LICENSE-MIT)
- **GNU GPL v3** : voir [`LICENSE-GPL`](LICENSE-GPL)

`SPDX-License-Identifier: MIT OR GPL-3.0-only`

Les bibliothèques tierces embarquées dans l'APK (Capacitor et ses plugins, AndroidX) restent sous leurs propres licences.
Auteurs : voir [`AUTHORS`](AUTHORS) (Medrick Mariet, avec Claude).
