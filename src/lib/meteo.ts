import { METEOGRAM_URL_TEMPLATE } from '../../app.config';

/**
 * Build the meteo.pl meteogram URL for a coordinate. meteo.pl snaps the
 * coordinate to its UM model grid and renders the meteogram picture, so a few
 * decimals of precision are plenty.
 */
export function buildMeteogramUrl(lat: number, lon: number): string {
  const f = (n: number) => n.toFixed(4);
  return METEOGRAM_URL_TEMPLATE.replace('{lat}', f(lat)).replace('{lon}', f(lon));
}
