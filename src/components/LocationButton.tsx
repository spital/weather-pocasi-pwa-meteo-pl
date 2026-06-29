import type { AppLocation } from '../../app.config';

interface LocationButtonProps {
  location: AppLocation;
  onClick: () => void;
}

function shortCoords(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${ns} ${Math.abs(lon).toFixed(2)}°${ew}`;
}

/** One of the three predefined quick-launch cards. */
export function LocationButton({ location, onClick }: LocationButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap no-select flex h-full min-h-[96px] flex-1 flex-col items-center justify-center gap-1 rounded-4xl border border-white/12 bg-white/8 px-2 py-3 text-center backdrop-blur-md transition active:animate-press-pop"
    >
      <span className="truncate text-xl font-bold text-white text-legible">{location.name}</span>
      {location.region && (
        <span className="truncate text-[10px] font-medium uppercase tracking-wide text-white/55">
          {location.region}
        </span>
      )}
      <span className="mt-0.5 text-[11px] font-medium leading-tight tabular-nums text-sky-100/70">
        {shortCoords(location.lat, location.lon)}
      </span>
    </button>
  );
}
