// Convertit resources/icon.svg en images PNG attendues par @capacitor/assets (dossier assets/).
// sharp est installé avec @capacitor/assets.
import { mkdirSync, readFileSync } from 'node:fs';
import sharp from 'sharp';

const BG = '#050807';
const svg = readFileSync('resources/icon.svg');
mkdirSync('assets', { recursive: true });

const png = size => sharp(svg, { density: 384 }).resize(size, size).png().toBuffer();

// Icône complète (Android < 8 et Play Store)
await sharp(await png(1024)).toFile('assets/icon-only.png');

// Icône adaptative : premier plan dans la zone sûre (~66 %), fond uni
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: await png(680), gravity: 'center' }]).png().toFile('assets/icon-foreground.png');
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: BG } }).png().toFile('assets/icon-background.png');

// Splash simple : logo centré sur fond sombre
for (const name of ['splash.png', 'splash-dark.png']) {
  await sharp({ create: { width: 2732, height: 2732, channels: 4, background: BG } })
    .composite([{ input: await png(820), gravity: 'center' }]).png().toFile('assets/' + name);
}
console.log('[make-assets] assets/ généré depuis resources/icon.svg');
