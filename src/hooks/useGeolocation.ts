import { useCallback, useEffect, useRef, useState } from 'react';
import { inEurope } from '../lib/geo';

export type GeoStatus =
  | 'idle' // supported, awaiting a user tap ("Locate")
  | 'unsupported' // no geolocation API
  | 'insecure' // not a secure context (http) — API would fail
  | 'prompting' // request in flight
  | 'granted' // got a fix inside Europe
  | 'outside' // got a fix, but outside the meteo model area
  | 'denied' // permission blocked
  | 'unavailable' // position unavailable (no signal)
  | 'timeout'; // took too long

export interface GeoPosition {
  lat: number;
  lon: number;
  accuracy: number;
}

export interface GeoState {
  status: GeoStatus;
  position?: GeoPosition;
  permission?: PermissionState;
}

/** Whether this status means we hold a usable position fix. */
export function hasFix(s: GeoStatus): boolean {
  return s === 'granted' || s === 'outside';
}

/**
 * Geolocation as a small state machine.
 * - Detects unsupported / insecure context up front (both block the API).
 * - Uses the Permissions API (when present) to auto-read when already granted,
 *   otherwise waits for a user tap so the browser shows its prompt on a gesture.
 */
export function useGeolocation() {
  const [state, setState] = useState<GeoState>({ status: 'idle' });
  const autoStarted = useRef(false);

  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setState({ status: 'unsupported' });
      return;
    }
    if (!window.isSecureContext) {
      setState({ status: 'insecure' });
      return;
    }
    setState((s) => ({ ...s, status: 'prompting' }));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        setState({
          status: inEurope(lat, lon) ? 'granted' : 'outside',
          position: { lat, lon, accuracy: pos.coords.accuracy },
          permission: 'granted',
        });
      },
      (err) => {
        const status: GeoStatus =
          err.code === err.PERMISSION_DENIED
            ? 'denied'
            : err.code === err.POSITION_UNAVAILABLE
              ? 'unavailable'
              : 'timeout';
        setState((s) => ({ ...s, status }));
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 5 * 60 * 1000 },
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!('geolocation' in navigator)) {
      setState({ status: 'unsupported' });
      return;
    }
    if (!window.isSecureContext) {
      setState({ status: 'insecure' });
      return;
    }
    const perms = navigator.permissions;
    if (!perms?.query) {
      setState({ status: 'idle' });
      return;
    }
    perms
      .query({ name: 'geolocation' as PermissionName })
      .then((ps) => {
        if (cancelled) return;
        const apply = () => {
          if (ps.state === 'granted') {
            setState((s) => ({ ...s, permission: 'granted' }));
            if (!autoStarted.current) {
              autoStarted.current = true;
              locate();
            }
          } else if (ps.state === 'denied') {
            setState({ status: 'denied', permission: 'denied' });
          } else {
            setState({ status: 'idle', permission: 'prompt' });
          }
        };
        apply();
        ps.onchange = apply;
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'idle' });
      });
    return () => {
      cancelled = true;
    };
  }, [locate]);

  return { state, locate };
}
