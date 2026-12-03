// Prépare le contenu web : si www/rack-and-root.html existe, il devient www/index.html.
// Ainsi, pour mettre à jour le jeu, il suffit de téléverser le fichier tel quel, sans le renommer.
import { existsSync, copyFileSync, statSync } from 'node:fs';

const src = 'www/rack-and-root.html';
const dst = 'www/index.html';

if (existsSync(src)) {
  copyFileSync(src, dst);
  console.log(`[prepare-web] ${src} -> ${dst} (${statSync(dst).size} octets)`);
}
if (!existsSync(dst)) {
  console.error('[prepare-web] ERREUR : www/index.html introuvable. Téléverse le fichier du jeu dans le dossier www/.');
  process.exit(1);
}
