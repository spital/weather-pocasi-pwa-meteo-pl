import { skyState, sunPosition } from '../lib/sun';

interface HeaderProps {
  now: Date;
  lat: number;
  lon: number;
}

const pad = (n: number) => n.toString().padStart(2, '0');

/** Top strip: live clock + the current part of day (driven by real sun altitude). */
export function Header({ now, lat, lon }: HeaderProps) {
  const sun = sunPosition(now, lat, lon);
  const sky = skyState(sun.altitude);
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const date = now.toLocaleDateString('cs-CZ', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
  });

  return (
    <header className="flex items-center justify-between gap-3">
      <div className="flex flex-col">
        <span className="text-5xl font-extrabold leading-none tracking-tight text-white text-legible tabular-nums">
          {time}
          <span className="ml-1 align-top text-base font-semibold text-white/55 tabular-nums">
            {pad(now.getSeconds())}
          </span>
        </span>
        <span className="mt-1 text-sm font-medium capitalize text-white/65">{date}</span>
      </div>
      <div className="flex items-center gap-2 rounded-full border border-white/12 bg-white/8 px-3 py-1.5 backdrop-blur-md">
        <span className="text-lg leading-none">{sky.sunUp ? '☀️' : '🌙'}</span>
        <span className="text-xs font-semibold text-white/80">{sky.label}</span>
      </div>
    </header>
  );
}
