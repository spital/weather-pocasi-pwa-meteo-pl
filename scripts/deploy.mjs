#!/usr/bin/env node
/**
 * Deploy the built app from app/dist into the served web root
 * (/shared/pocasi_pwa) which nginx maps to /kacka/pocasi_pwa/.
 * Also writes app.html (the documented launch URL) as a copy of index.html.
 * Run: npm run deploy   (or npm run release = build + deploy)
 */
import {
  cpSync,
  copyFileSync,
  existsSync,
  readdirSync,
  rmSync,
  statSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIST = join(__dirname, '..', 'dist');
const ROOT = join(__dirname, '..', '..'); // /shared/pocasi_pwa

if (!existsSync(DIST)) {
  console.error('✗ dist/ not found — run `npm run build` first.');
  process.exit(1);
}

// Wipe previously deployed build artifacts (keep legacy php + source/app dir).
for (const name of ['assets', 'data', 'icons']) {
  const p = join(ROOT, name);
  if (existsSync(p)) rmSync(p, { recursive: true, force: true });
}
for (const f of readdirSync(ROOT)) {
  if (/\.(js|css|webmanifest)$/.test(f) || f === 'sw.js' || f === 'registerSW.js' || f === 'favicon.svg') {
    rmSync(join(ROOT, f), { force: true });
  }
}

// Copy the fresh build into the web root.
cpSync(DIST, ROOT, { recursive: true });

// The documented entry point is app.html — provide it as a copy of index.html.
copyFileSync(join(ROOT, 'index.html'), join(ROOT, 'app.html'));

const list = readdirSync(DIST);
console.log('✓ deployed to', ROOT);
for (const f of list) {
  const s = statSync(join(ROOT, f));
  console.log('  ', f, s.isDirectory() ? '(dir)' : `${(s.size / 1024).toFixed(1)} KB`);
}
console.log('   app.html (copy of index.html)');
