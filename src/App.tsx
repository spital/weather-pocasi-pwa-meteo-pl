import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FALLBACK_LOCATION,
  GPS_COUNTDOWN_SECONDS,
  PREDEFINED_LOCATIONS,
} from '../app.config';
import { SkyBackground } from './components/SkyBackground';
import { Header } from './components/Header';
import { PrimaryButton, type PrimaryMode } from './components/PrimaryButton';
import { LocationButton } from './components/LocationButton';
import { Countdown } from './components/Countdown';
import { StatusNote } from './components/StatusNote';
import { hasFix, useGeolocation } from './hooks/useGeolocation';
import { useNow } from './hooks/useNow';
import { loadCities } from './lib/cities';
import { formatCoords, nearestCity, type NearestResult } from './lib/geo';
import { buildMeteogramUrl } from './lib/meteo';

// Minimal typing for the install prompt event (not in lib.dom).
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

export default function App() {
  const now = useNow(1000);
  const { state, locate } = useGeolocation();
  const [city, setCity] = useState<NearestResult | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);

  const fix = hasFix(state.status) && state.position ? state.position : null;

  // Sky + sun/moon follow the live position when we have it, else the home city.
  const active = fix ?? { lat: FALLBACK_LOCATION.lat, lon: FALLBACK_LOCATION.lon };

  const launch = useCallback((lat: number, lon: number) => {
    window.location.href = buildMeteogramUrl(lat, lon);
  }, []);

  // Nearest-city reverse geocode for a clean in-Europe fix (the dataset is
  // Europe-only, so we skip it for out-of-area fixes and just show coords).
  useEffect(() => {
    if (state.status !== 'granted' || !state.position) {
      setCity(null);
      return;
    }
    const { lat, lon } = state.position;
    let alive = true;
    loadCities()
      .then((cities) => {
        if (alive) setCity(nearestCity(lat, lon, cities));
      })
      .catch(() => {
        if (alive) setCity(null);
      });
    return () => {
      alive = false;
    };
  }, [state.status, state.position]);

  // 5-second auto-launch countdown — only for a clean in-Europe fix.
  useEffect(() => {
    if (state.status !== 'granted' || !state.position || cancelled) {
      setCountdown(null);
      return;
    }
    const total = GPS_COUNTDOWN_SECONDS;
    const start = Date.now();
    const lat = state.position.lat;
    const lon = state.position.lon;
    setCountdown(total);
    const id = window.setInterval(() => {
      const remaining = total - (Date.now() - start) / 1000;
      if (remaining <= 0) {
        window.clearInterval(id);
        setCountdown(0);
        launch(lat, lon);
      } else {
        setCountdown(remaining);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [state.status, state.position, cancelled, launch]);

  // Installable PWA: capture the prompt to offer a custom install chip.
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const countdownActive = countdown !== null && state.status === 'granted' && !cancelled;

  const primaryMode: PrimaryMode =
    state.status === 'prompting' ? 'prompting' : fix ? 'ready' : 'locate';

  const primary = useMemo(() => {
    if (primaryMode === 'prompting') {
      return { title: 'Hledám polohu…', subtitle: 'Povol přístup v dialogu', topLabel: 'Poloha' };
    }
    if (primaryMode === 'ready' && fix) {
      return {
        title: city?.city.n ?? 'Moje poloha',
        subtitle: formatCoords(fix.lat, fix.lon),
        topLabel: 'GPS',
      };
    }
    return {
      title: state.status === 'idle' ? 'Najít polohu' : 'Zkusit znovu',
      subtitle: 'Zjistit počasí podle GPS',
      topLabel: 'Poloha',
    };
  }, [primaryMode, fix, city, state.status]);

  const onPrimary = useCallback(() => {
    if (fix) {
      setCancelled(true);
      launch(fix.lat, fix.lon);
    } else {
      setCancelled(false);
      locate();
    }
  }, [fix, launch, locate]);

  const onInstall = useCallback(async () => {
    if (!installEvt) return;
    await installEvt.prompt();
    setInstallEvt(null);
  }, [installEvt]);

  return (
    <div className="relative isolate flex min-h-[100dvh] flex-col">
      <SkyBackground lat={active.lat} lon={active.lon} />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-0 h-3/5 bg-gradient-to-t from-black/55 via-black/20 to-transparent" />

      <main className="safe-t safe-b safe-x relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col px-4">
        <Header now={now} lat={active.lat} lon={active.lon} />

        {/* sky breathing room */}
        <div className="min-h-[8vh] flex-1" />

        <section className="flex flex-col gap-3">
          {/* Slot directly above button 1 — countdown, or the problem explanation */}
          <div className="min-h-[4.5rem]">
            {countdownActive ? (
              <Countdown
                remaining={countdown ?? 0}
                total={GPS_COUNTDOWN_SECONDS}
                onCancel={() => setCancelled(true)}
              />
            ) : (
              <StatusNote status={state.status} />
            )}
            {!countdownActive && state.status === 'idle' && (
              <p className="px-1 text-sm text-white/65 text-legible">
                Ťukni a zjisti počasí podle své polohy — nebo vyber město níže.
              </p>
            )}
            {!countdownActive && state.status === 'granted' && cancelled && (
              <p className="px-1 text-sm text-white/65 text-legible">
                Odpočet zrušen — ťukni na GPS tlačítko pro spuštění.
              </p>
            )}
          </div>

          <PrimaryButton
            mode={primaryMode}
            title={primary.title}
            subtitle={primary.subtitle}
            topLabel={primary.topLabel}
            active={countdownActive}
            onClick={onPrimary}
          />

          <div className="grid grid-cols-3 gap-2.5">
            {PREDEFINED_LOCATIONS.map((loc) => (
              <LocationButton key={loc.id} location={loc} onClick={() => launch(loc.lat, loc.lon)} />
            ))}
          </div>

          <footer className="flex items-center justify-between gap-2 px-1 pt-1 text-[11px] text-white/50">
            <span>
              data: <span className="text-white/70">meteo.pl</span> · ICM UM
            </span>
            {installEvt ? (
              <button
                type="button"
                onClick={onInstall}
                className="tap rounded-full border border-sky-300/30 bg-sky-400/10 px-3 py-1 font-semibold text-sky-100"
              >
                ⬇ Instalovat
              </button>
            ) : (
              <span>širší Evropa</span>
            )}
          </footer>
        </section>
      </main>
    </div>
  );
}
