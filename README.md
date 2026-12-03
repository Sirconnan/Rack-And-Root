# Rack & Root — projet Android (Capacitor 8) · v1.1.1

Idle game cybersécurité (Debian / Proxmox), en français et en anglais. Le jeu entier est `www/index.html` : un seul fichier, aussi jouable dans un navigateur.

- **Jouer sans installer** : `docs/JOUER_DANS_LE_NAVIGATEUR.md`
- **APK sans commande (GitHub Actions)** : `docs/BUILD_APK_SANS_COMMANDE.md` ← méthode principale
- **APK sur PC Linux** : `docs/BUILD_APK_EN_LOCAL.md`
- **Mettre à jour le jeu** : `docs/METTRE_A_JOUR.md` · **Historique** : `CHANGELOG.md`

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
