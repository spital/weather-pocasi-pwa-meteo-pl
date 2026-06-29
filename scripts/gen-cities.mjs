#!/usr/bin/env node
/**
 * Build the bundled nearest-city table for offline reverse-geocoding.
 *
 * Source: GeoNames cities15000 (CC BY 4.0, https://www.geonames.org/).
 * We keep populated places inside the wider-Europe box and reduce each to a
 * compact { n, a, o, c } record. Output: public/data/cities.json
 *
 * Run: npm run gen:cities
 */
import { execSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, '..', 'public', 'data', 'cities.json');

// Keep in sync with app.config.ts EUROPE_BOUNDS.
const BOUNDS = { minLat: 34, maxLat: 72, minLon: -25, maxLon: 45 };
const SOURCE = 'https://download.geonames.org/export/dump/cities15000.zip';

async function main() {
  const work = mkdtempSync(join(tmpdir(), 'cities-'));
  const zip = join(work, 'cities.zip');

  console.log('↓ downloading', SOURCE);
  const res = await fetch(SOURCE);
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(zip, buf);
  console.log(`  got ${(buf.length / 1e6).toFixed(1)} MB`);

  // Extract with python3 stdlib (always present here); avoids a node zip dep.
  execSync(`python3 -m zipfile -e "${zip}" "${work}"`, { stdio: 'inherit' });
  const txt = readFileSync(join(work, 'cities15000.txt'), 'utf8');

  const rows = [];
  for (const line of txt.split('\n')) {
    if (!line) continue;
    const f = line.split('\t');
    const name = f[1];
    const lat = parseFloat(f[4]);
    const lon = parseFloat(f[5]);
    const cc = f[8];
    const pop = parseInt(f[14], 10) || 0;
    if (!name || Number.isNaN(lat) || Number.isNaN(lon)) continue;
    if (lat < BOUNDS.minLat || lat > BOUNDS.maxLat) continue;
    if (lon < BOUNDS.minLon || lon > BOUNDS.maxLon) continue;
    rows.push({ name, lat, lon, cc, pop });
  }

  // Biggest first → deterministic, majors lead the file.
  rows.sort((a, b) => b.pop - a.pop);

  const compact = rows.map((r) => ({
    n: r.name,
    a: Math.round(r.lat * 1e4) / 1e4,
    o: Math.round(r.lon * 1e4) / 1e4,
    c: r.cc,
  }));

  mkdirSync(dirname(OUT), { recursive: true });
  const json = JSON.stringify(compact);
  writeFileSync(OUT, json);
  console.log(`✓ ${compact.length} cities → ${OUT}  (${(json.length / 1024).toFixed(0)} KB)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
