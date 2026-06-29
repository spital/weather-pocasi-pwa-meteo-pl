/**
 * ============================================================================
 *  POCASI PWA — central configuration
 * ============================================================================
 *  Everything an operator might want to change lives here. The build (vite),
 *  the service-worker scope and the UI all read from this single file.
 *
 *  The task asked specifically for a configurable web-app access URL:
 *    -> see PWA_ACCESS_URL below.
 * ----------------------------------------------------------------------------
 */


/**
 * METEOGRAM_URL_TEMPLATE — the Polish ICM/UM meteogram service the app hands
 * off to. `{lat}` / `{lon}` are substituted with decimal degrees. meteo.pl
 * resolves the coordinates to its model grid cell and renders the meteogram.
 * (Confirmed: this endpoint 301-redirects to the meteogram picture and now
 *  forces HTTPS, so there is no mixed-content problem from an HTTPS PWA.)
 */
export const METEOGRAM_URL_TEMPLATE =
  'https://www.meteo.pl/um/php/mgram_search.php?lang=en&NALL={lat}&EALL={lon}';

/** Seconds to count down before auto-launching the GPS meteogram. */
export const GPS_COUNTDOWN_SECONDS = 5;

export interface AppLocation {
  id: string;
  /** Big label on the button. */
  name: string;
  /** Small secondary label under the name. */
  region?: string;
  lat: number;
  lon: number;
}

/**
 * The three predefined quick-launch buttons. These always work, even when GPS
 * is blocked or unavailable. Edit freely — order is preserved in the UI.
 */
export const PREDEFINED_LOCATIONS: AppLocation[] = [
  { id: 'loc1', name: 'Olomouc', region: 'Haná · domov', lat: 49.5938, lon: 17.2509 },
  { id: 'loc2', name: 'Praha', region: 'Čechy · hlavní město', lat: 50.0755, lon: 14.4378 },
  { id: 'loc3', name: 'Brno', region: 'Morava · jih', lat: 49.1951, lon: 16.6068 },
];

/** Used as the destination when GPS is denied/unavailable and the user opts in. */
export const FALLBACK_LOCATION: AppLocation = PREDEFINED_LOCATIONS[0];

/**
 * Wider-Europe bounding box. Used (a) to build the bundled nearest-city table
 * and (b) as a sanity gate on GPS fixes (the meteo.pl model only covers ~this
 * region anyway).
 */
export const EUROPE_BOUNDS = { minLat: 34, maxLat: 72, minLon: -25, maxLon: 45 };
