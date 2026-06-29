import { EUROPE_BOUNDS } from '../../app.config';

/** Compact city record (keys kept short to shrink the bundled JSON). */
export interface City {
  n: string; // name
  a: number; // latitude
  o: number; // longitude
  c: string; // ISO country code
}

export interface NearestResult {
  city: City;
  distanceKm: number;
}

const EARTH_R_KM = 6371;
const toRad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in km. */
export function haversineKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const dLat = toRad(bLat - aLat);
  const dLon = toRad(bLon - aLon);
  const la1 = toRad(aLat);
  const la2 = toRad(bLat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_R_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Nearest city to a coordinate. Ranks candidates with a cheap equirectangular
 * squared-distance (fast for a few thousand rows), then returns the true
 * great-circle distance for the winner.
 */
export function nearestCity(lat: number, lon: number, cities: City[]): NearestResult | null {
  let best: City | null = null;
  let bestScore = Infinity;
  const cosLat = Math.cos(toRad(lat));
  for (const c of cities) {
    const x = (c.o - lon) * cosLat;
    const y = c.a - lat;
    const score = x * x + y * y;
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }
  if (!best) return null;
  return { city: best, distanceKm: haversineKm(lat, lon, best.a, best.o) };
}

/** Is this coordinate inside the wider-Europe box the meteo model covers? */
export function inEurope(lat: number, lon: number): boolean {
  const b = EUROPE_BOUNDS;
  return lat >= b.minLat && lat <= b.maxLat && lon >= b.minLon && lon <= b.maxLon;
}

/** Pretty "49.5938°N  17.2509°E". */
export function formatCoords(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}°${ns}  ${Math.abs(lon).toFixed(4)}°${ew}`;
}
