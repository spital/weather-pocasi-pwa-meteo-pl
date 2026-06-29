/**
 * Lightweight astronomy for the animated sky.
 * Solar position: NOAA low-precision algorithm (~0.1° good enough for a UI).
 * Lunar position + phase: Meeus low-precision terms.
 * Angles in degrees unless noted. Azimuth measured from North, clockwise.
 */

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;

export interface HorizonPos {
  /** Degrees above (+) / below (−) the horizon. */
  altitude: number;
  /** Degrees from North, clockwise (E=90, S=180, W=270). */
  azimuth: number;
}

function daysSinceJ2000(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5 - 2451545.0;
}

function gmstDeg(n: number): number {
  let g = (280.46061837 + 360.98564736629 * n) % 360;
  if (g < 0) g += 360;
  return g;
}

function equatorialToHorizon(
  raDeg: number,
  decDeg: number,
  lat: number,
  lon: number,
  n: number,
): HorizonPos {
  const lst = (gmstDeg(n) + lon) % 360;
  let H = lst - raDeg;
  H = (((H + 180) % 360) + 360) % 360 - 180; // hour angle in [-180,180]
  const latR = lat * RAD;
  const decR = decDeg * RAD;
  const Hr = H * RAD;
  const sinAlt = Math.sin(latR) * Math.sin(decR) + Math.cos(latR) * Math.cos(decR) * Math.cos(Hr);
  const altitude = Math.asin(Math.max(-1, Math.min(1, sinAlt))) * DEG;
  const cosAz =
    (Math.sin(decR) - Math.sin(altitude * RAD) * Math.sin(latR)) /
    (Math.cos(altitude * RAD) * Math.cos(latR));
  let azimuth = Math.acos(Math.max(-1, Math.min(1, cosAz))) * DEG;
  if (Math.sin(Hr) > 0) azimuth = 360 - azimuth;
  return { altitude, azimuth };
}

/** Sun ecliptic longitude (deg) — shared by sun position and moon phase. */
function sunEclipticLon(n: number): number {
  let L = (280.46 + 0.9856474 * n) % 360;
  if (L < 0) L += 360;
  let g = (357.528 + 0.9856003 * n) % 360;
  if (g < 0) g += 360;
  return (L + 1.915 * Math.sin(g * RAD) + 0.02 * Math.sin(2 * g * RAD) + 360) % 360;
}

export function sunPosition(date: Date, lat: number, lon: number): HorizonPos {
  const n = daysSinceJ2000(date);
  const lambda = sunEclipticLon(n);
  const eps = 23.439 - 0.0000004 * n;
  const ra =
    Math.atan2(Math.cos(eps * RAD) * Math.sin(lambda * RAD), Math.cos(lambda * RAD)) * DEG;
  const dec = Math.asin(Math.sin(eps * RAD) * Math.sin(lambda * RAD)) * DEG;
  return equatorialToHorizon((ra + 360) % 360, dec, lat, lon, n);
}

export interface MoonInfo extends HorizonPos {
  /** Illuminated fraction 0..1. */
  illumination: number;
  /** 0=new, 0.25=first quarter, 0.5=full, 0.75=last quarter. */
  phase: number;
  /** true while waxing (right-lit in N hemisphere). */
  waxing: boolean;
}

export function moonPosition(date: Date, lat: number, lon: number): MoonInfo {
  const n = daysSinceJ2000(date);
  const L = 218.316 + 13.176396 * n; // mean longitude
  const M = 134.963 + 13.064993 * n; // mean anomaly
  const F = 93.272 + 13.22935 * n; // argument of latitude
  const lambda = L + 6.289 * Math.sin(M * RAD); // ecliptic longitude
  const beta = 5.128 * Math.sin(F * RAD); // ecliptic latitude
  const eps = 23.439 - 0.0000004 * n;
  const lamR = lambda * RAD;
  const betR = beta * RAD;
  const e = eps * RAD;
  const ra =
    Math.atan2(
      Math.sin(lamR) * Math.cos(e) - Math.tan(betR) * Math.sin(e),
      Math.cos(lamR),
    ) * DEG;
  const dec =
    Math.asin(Math.sin(betR) * Math.cos(e) + Math.cos(betR) * Math.sin(e) * Math.sin(lamR)) *
    DEG;
  const pos = equatorialToHorizon((ra + 360) % 360, dec, lat, lon, n);

  // Phase from sun–moon elongation.
  const elong = (((lambda - sunEclipticLon(n)) % 360) + 360) % 360;
  const illumination = (1 - Math.cos(elong * RAD)) / 2;
  const phase = elong / 360;
  return { ...pos, illumination, phase, waxing: elong < 180 };
}

export type DayPart =
  | 'day'
  | 'goldenHour'
  | 'civil'
  | 'nautical'
  | 'astronomical'
  | 'night';

export interface SkyState {
  part: DayPart;
  label: string;
  /** Vertical gradient stops, top → bottom. */
  gradient: [string, string, string];
  /** 0 (no stars) .. 1 (full starfield). */
  starOpacity: number;
  /** Warmth of horizon glow 0..1 (sunrise/sunset). */
  glow: number;
  /** Is the sun the primary body right now? */
  sunUp: boolean;
}

/** Map the sun altitude to a sky palette + human label. */
export function skyState(sunAlt: number): SkyState {
  if (sunAlt >= 8) {
    return {
      part: 'day',
      label: 'Den',
      gradient: ['#2b6fd6', '#4f9be8', '#bfe3ff'],
      starOpacity: 0,
      glow: 0,
      sunUp: true,
    };
  }
  if (sunAlt >= 0) {
    const t = sunAlt / 8; // 0 at horizon → 1 at 8°
    return {
      part: 'goldenHour',
      label: sunAlt < 4 ? 'Východ / západ slunce' : 'Zlatá hodinka',
      gradient: ['#39529c', '#c9772e', '#ffd27a'],
      starOpacity: 0.05 * (1 - t),
      glow: 1 - t * 0.4,
      sunUp: true,
    };
  }
  if (sunAlt >= -6) {
    return {
      part: 'civil',
      label: 'Občanský soumrak',
      gradient: ['#1b2660', '#5b3f7a', '#d98a52'],
      starOpacity: 0.25,
      glow: 0.6,
      sunUp: false,
    };
  }
  if (sunAlt >= -12) {
    return {
      part: 'nautical',
      label: 'Námořní soumrak',
      gradient: ['#0e1644', '#27306e', '#5b4a7e'],
      starOpacity: 0.55,
      glow: 0.3,
      sunUp: false,
    };
  }
  if (sunAlt >= -18) {
    return {
      part: 'astronomical',
      label: 'Astronomický soumrak',
      gradient: ['#080d2e', '#131a4a', '#262a5c'],
      starOpacity: 0.8,
      glow: 0.12,
      sunUp: false,
    };
  }
  return {
    part: 'night',
    label: 'Noc',
    gradient: ['#04060f', '#0a0f2a', '#121a3d'],
    starOpacity: 1,
    glow: 0,
    sunUp: false,
  };
}
