# Mettre la version web en ligne (idle.marietm.fr)

La version web est un site statique : aucun serveur d'application, aucune base de données. Tout est dans `rack-and-root-web.zip` (le même contenu que le dossier `www/` du projet).

```
https://idle.marietm.fr/
├── index.html
├── manifest.webmanifest   ← fiche de l'application installable
├── sw.js                  ← service worker : hors ligne + mises à jour
└── assets/
    ├── css/style.css
    ├── js/   (12 fichiers)
    └── img/  (icônes, hero-photo.png pour l'aperçu des liens, captures)
```

## Les 3 conditions

1. **Le contenu du zip à la racine du sous-domaine** : `https://idle.marietm.fr/index.html` et `https://idle.marietm.fr/sw.js` doivent répondre. Les balises de partage pointent vers `https://idle.marietm.fr/` : si tu changes d'adresse, dis-le moi.
2. **HTTPS obligatoire** : sans lui, pas d'installation ni de mode hors ligne (le jeu marche quand même).
3. **`sw.js` jamais mis en cache longtemps** par le serveur, sinon les mises à jour arrivent en retard.

## Exemple nginx

```nginx
server {
    listen 443 ssl;
    http2 on;
    server_name idle.marietm.fr;
    # ssl_certificate / ssl_certificate_key : ton certificat (Let's Encrypt, par ex. avec certbot)
    root /var/www/idle;
    index index.html;

    location = /sw.js               { add_header Cache-Control "no-cache"; }
    location = /manifest.webmanifest { default_type application/manifest+json; add_header Cache-Control "no-cache"; }
    location = /index.html          { add_header Cache-Control "no-cache"; }
    location /assets/               { add_header Cache-Control "public, max-age=3600"; }
}
```

Mise en place : `mkdir -p /var/www/idle && unzip -o rack-and-root-web.zip -d /var/www/idle`, puis `nginx -t && systemctl reload nginx`.

## Mettre à jour

Remplace tous les fichiers par ceux du nouveau zip (`unzip -o …`). Le numéro de version dans `sw.js` change à chaque version : les joueurs reçoivent la nouvelle version au lancement suivant, d'un seul bloc, avec leur partie conservée.

## Vérifier

- **Installable** : Chrome sur PC → F12 → onglet **Application** → **Manifest** : aucune erreur, et l'icône d'installation apparaît dans la barre d'adresse.
- **Aperçu des liens** : colle `https://idle.marietm.fr/` dans un message (Discord, WhatsApp, LinkedIn…) : l'image `hero-photo.png`, le titre et la description doivent s'afficher. Les réseaux gardent l'aperçu en cache : après un changement, utilise leur outil de rafraîchissement (par ex. le Post Inspector de LinkedIn).
