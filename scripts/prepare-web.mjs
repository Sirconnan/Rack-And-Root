// Vérifie le contenu web avant l'empaquetage : www/index.html + tous les fichiers qu'il charge
// (assets/css/…, assets/js/…). Une erreur claire vaut mieux qu'un APK avec une page blanche.
import { existsSync, readFileSync, rmSync, statSync } from 'node:fs';

const dir = 'www/';
const fail = msg => { console.log(`::error::${msg}`); console.error(`[prepare-web] ERREUR : ${msg}`); process.exit(1); };

if (!existsSync(dir + 'index.html')) fail('www/index.html introuvable. Téléverse index.html et le dossier assets/ dans www/.');

// Ancienne version en un seul fichier (jusqu'à 1.1.1) : plus utilisée, on l'écarte de l'APK.
if (existsSync(dir + 'rack-and-root.html')) {
  rmSync(dir + 'rack-and-root.html');
  console.log('::warning::www/rack-and-root.html (ancienne version en un seul fichier) est ignoré : tu peux le supprimer du dépôt.');
}

const html = readFileSync(dir + 'index.html', 'utf8');
const refs = [...html.matchAll(/<(?:script[^>]*\ssrc|link[^>]*\shref)="([^"]+)"/g)].map(m => m[1]).filter(u => !/^[a-z]+:|^\/\//i.test(u));
if (!refs.length) fail('www/index.html ne charge aucun fichier assets/ : ce n\'est pas la bonne version (1.1.2 ou plus).');
const missing = refs.filter(r => !existsSync(dir + r));
if (missing.length) fail(`fichiers manquants dans www/ : ${missing.join(', ')}. Vérifie que le dossier assets/ (avec css/ et js/) est bien dans www/.`);

for (const r of refs) console.log(`[prepare-web] ok ${r} (${statSync(dir + r).size} octets)`);
console.log(`[prepare-web] www/index.html + ${refs.length} fichiers : tout est en place.`);
