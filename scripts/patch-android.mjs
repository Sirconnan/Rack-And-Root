// Applique les réglages Android après `npx cap add android` / `npx cap sync` :
//  - orientation portrait verrouillée
//  - versionName (package.json) et versionCode toujours croissant
//  - signature debug STABLE (même clé partout => les mises à jour s'installent par-dessus)
//  - signature release optionnelle si les secrets RELEASE_* sont fournis
// Le script est idempotent : on peut le relancer sans risque.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const fail = msg => { console.error('[patch-android] ERREUR : ' + msg); process.exit(1); };
const log = msg => console.log('[patch-android] ' + msg);
const MANIFEST = 'android/app/src/main/AndroidManifest.xml';
const GRADLE = 'android/app/build.gradle';
if (!existsSync(MANIFEST) || !existsSync(GRADLE)) fail('projet android/ absent : lance d\'abord « npx cap add android ».');

/* --- 1. Orientation portrait --- */
let man = readFileSync(MANIFEST, 'utf8');
const actRe = /<activity\b([^>]*?android:name="\.MainActivity"[^>]*?)>/s;
const m = man.match(actRe);
if (!m) fail('MainActivity introuvable dans AndroidManifest.xml');
if (!/screenOrientation/.test(m[1])) {
  man = man.replace(actRe, (all, attrs) => `<activity android:screenOrientation="portrait"${attrs}>`);
  writeFileSync(MANIFEST, man);
  log('orientation portrait appliquée');
}

/* --- 2. Version --- */
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
// minutes écoulées depuis le 01/01/2026 : croît à chaque build, sur n'importe quelle machine
const versionCode = process.env.VERSION_CODE ? parseInt(process.env.VERSION_CODE, 10)
  : Math.floor((Date.now() - Date.UTC(2026, 0, 1)) / 60000);
let gradle = readFileSync(GRADLE, 'utf8');
// accepte « versionCode 1 » comme « versionCode = 1 »
const vcRe = /versionCode(\s*=?\s*)\d+/, vnRe = /versionName(\s*=?\s*)"[^"]*"/;
if (!vcRe.test(gradle) || !vnRe.test(gradle)) fail('versionCode/versionName introuvables dans app/build.gradle');
gradle = gradle.replace(vcRe, (a, sep) => `versionCode${sep}${versionCode}`).replace(vnRe, (a, sep) => `versionName${sep}"${pkg.version}"`);
log(`version ${pkg.version} (code ${versionCode})`);

/* --- 3. Clés de signature --- */
const decodeTo = (b64, path) => writeFileSync(path, Buffer.from(b64.replace(/\s+/g, ''), 'base64'));
const debugB64 = process.env.DEBUG_KEYSTORE_BASE64 || (existsSync('keystore/debug.keystore.b64') ? readFileSync('keystore/debug.keystore.b64', 'utf8') : '');
const hasRelease = !!(process.env.RELEASE_KEYSTORE_BASE64 && process.env.RELEASE_STORE_PASSWORD && process.env.RELEASE_KEY_ALIAS);

if (debugB64 && !gradle.includes('// RR-PATCH:debug-signing')) {
  decodeTo(debugB64, 'android/app/rr-debug.keystore');
  gradle = gradle.replace(/android\s*\{/, `android {
    // RR-PATCH:debug-signing (clé debug stable du projet)
    signingConfigs {
        debug {
            storeFile file('rr-debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }`);
  log('signature debug stable configurée');
} else if (debugB64) {
  decodeTo(debugB64, 'android/app/rr-debug.keystore');
}

if (hasRelease) {
  decodeTo(process.env.RELEASE_KEYSTORE_BASE64, 'android/app/rr-release.keystore');
  if (!gradle.includes('// RR-PATCH:release-signing')) {
    gradle = gradle.replace(/android\s*\{/, `android {
    // RR-PATCH:release-signing
    signingConfigs {
        release {
            storeFile file('rr-release.keystore')
            storePassword System.getenv('RELEASE_STORE_PASSWORD')
            keyAlias System.getenv('RELEASE_KEY_ALIAS')
            keyPassword System.getenv('RELEASE_KEY_PASSWORD') ?: System.getenv('RELEASE_STORE_PASSWORD')
        }
    }`);
    gradle = gradle.replace(/buildTypes\s*\{\s*release\s*\{/, m0 => m0 + `
            signingConfig signingConfigs.release // RR-PATCH`);
    log('signature release configurée');
  }
}

writeFileSync(GRADLE, gradle);
log('terminé');
