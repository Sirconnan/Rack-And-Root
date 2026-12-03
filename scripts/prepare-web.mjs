// Vérifie le contenu web avant l'empaquetage : www/index.html + tous les fichiers qu'il charge
// (assets/css/…, assets/js/…, icônes, manifeste) et la cohérence du service worker (sw.js).
// Une erreur claire vaut mieux qu'un APK avec une page blanche ou une version web qui ne se met pas à jour.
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
const local = u => !/^[a-z]+:|^\/\//i.test(u);
const refs = [...html.matchAll(/<(?:script[^>]*\ssrc|link[^>]*\shref)="([^"]+)"/g)].map(m => m[1]).filter(local);
if (!refs.some(r => r.endsWith('.js'))) fail('www/index.html ne charge aucun fichier assets/js/ : ce n\'est pas la bonne version (1.1.2 ou plus).');

// icônes déclarées dans le manifeste de l'application web
if (existsSync(dir + 'manifest.webmanifest')) {
  let man; try { man = JSON.parse(readFileSync(dir + 'manifest.webmanifest', 'utf8')); } catch (e) { fail('manifest.webmanifest n\'est pas un JSON valide.'); }
  for (const i of [...(man.icons || []), ...(man.screenshots || [])]) refs.push(i.src);
}
const missing = refs.filter(r => !existsSync(dir + r));
if (missing.length) fail(`fichiers manquants dans www/ : ${missing.join(', ')}. Vérifie que le dossier assets/ (css/, js/, img/) est bien dans www/.`);

// service worker : même numéro de version que le jeu, et il doit connaître tous les fichiers du jeu
if (existsSync(dir + 'sw.js')) {
  const sw = readFileSync(dir + 'sw.js', 'utf8'), data = readFileSync(dir + 'assets/js/data.js', 'utf8');
  const v1 = (sw.match(/const VERSION = '([^']+)'/) || [])[1], v2 = (data.match(/const APP_VERSION = '([^']+)'/) || [])[1];
  if (v1 !== v2) fail(`sw.js annonce la version ${v1} mais le jeu est en ${v2} : mets le même numéro dans sw.js.`);
  const files = [...sw.matchAll(/^\s+'([^']+)',$/gm)].map(m => m[1]);
  const forgotten = refs.filter(r => (r.endsWith('.js') || r.endsWith('.css')) && !files.includes(r));
  if (forgotten.length) fail(`sw.js ne met pas en cache : ${forgotten.join(', ')}. Ajoute-les à sa liste FILES.`);
  const ghost = files.filter(f => f !== './' && !existsSync(dir + f));
  if (ghost.length) fail(`sw.js liste des fichiers absents : ${ghost.join(', ')}.`);
}

for (const r of refs) console.log(`[prepare-web] ok ${r} (${statSync(dir + r).size} octets)`);
console.log(`[prepare-web] www/index.html + ${refs.length} fichiers : tout est en place.`);
