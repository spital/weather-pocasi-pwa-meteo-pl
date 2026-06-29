#!/usr/bin/env node
/**
 * Render the PWA icon set from one master SVG (a sun rising over a meteogram
 * curve). Outputs to public/ : favicon.svg + icons/*.png.
 * Run: npm run gen:icons
 */
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUB = join(__dirname, '..', 'public');
const ICONS = join(PUB, 'icons');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0a1030"/>
      <stop offset="0.5" stop-color="#22306f"/>
      <stop offset="1" stop-color="#5b46b0"/>
    </linearGradient>
    <radialGradient id="sun" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#fff7e0"/>
      <stop offset="0.55" stop-color="#ffd66b"/>
      <stop offset="1" stop-color="#f4a23c"/>
    </radialGradient>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#ffd98a" stop-opacity="0.75"/>
      <stop offset="1" stop-color="#ffd98a" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" fill="url(#sky)"/>
  <circle cx="256" cy="206" r="150" fill="url(#glow)"/>
  <circle cx="92" cy="96" r="3.2" fill="#fff" opacity="0.85"/>
  <circle cx="430" cy="80" r="2.6" fill="#fff" opacity="0.7"/>
  <circle cx="392" cy="150" r="2.2" fill="#fff" opacity="0.6"/>
  <circle cx="120" cy="150" r="2.2" fill="#fff" opacity="0.6"/>
  <circle cx="256" cy="206" r="78" fill="url(#sun)"/>
  <path d="M72 372 L440 372 M72 320 L440 320" stroke="#9fb6ff" stroke-width="3" opacity="0.25"/>
  <path d="M76 366 C140 326 176 392 232 350 C292 305 330 332 436 318"
        stroke="#cfe7ff" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <g fill="#ffffff">
    <circle cx="76" cy="366" r="11"/>
    <circle cx="232" cy="350" r="11"/>
    <circle cx="436" cy="318" r="11"/>
  </g>
</svg>`;

const targets = [
  { size: 192, file: join(ICONS, 'icon-192.png') },
  { size: 512, file: join(ICONS, 'icon-512.png') },
  { size: 192, file: join(ICONS, 'maskable-192.png') },
  { size: 512, file: join(ICONS, 'maskable-512.png') },
  { size: 180, file: join(ICONS, 'apple-touch-icon-180.png') },
  { size: 32, file: join(ICONS, 'favicon-32.png') },
];

mkdirSync(ICONS, { recursive: true });
writeFileSync(join(PUB, 'favicon.svg'), svg);

const buf = Buffer.from(svg);
for (const t of targets) {
  await sharp(buf, { density: 384 })
    .resize(t.size, t.size, { fit: 'cover' })
    .flatten({ background: '#0a1030' })
    .png()
    .toFile(t.file);
  console.log('✓', t.file.replace(PUB + '/', ''), `${t.size}px`);
}
console.log('✓ favicon.svg');
