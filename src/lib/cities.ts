import type { City } from './geo';

let cache: City[] | null = null;
let inflight: Promise<City[]> | null = null;

/** Lazily fetch the bundled European cities table (cached + SW-precached). */
export function loadCities(): Promise<City[]> {
  if (cache) return Promise.resolve(cache);
  if (inflight) return inflight;
  const url = import.meta.env.BASE_URL + 'data/cities.json';
  inflight = fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`cities.json ${r.status}`);
      return r.json() as Promise<City[]>;
    })
    .then((data) => {
      cache = data;
      return data;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}
