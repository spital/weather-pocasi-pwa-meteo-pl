interface CountdownProps {
  remaining: number; // seconds, may be fractional
  total: number;
  onCancel: () => void;
}

/**
 * The auto-launch timer. Rendered directly ABOVE the primary GPS button and
 * pointing down at it, so it is obvious the countdown belongs to button 1.
 * Tapping it cancels.
 */
export function Countdown({ remaining, total, onCancel }: CountdownProps) {
  const R = 26;
  const C = 2 * Math.PI * R;
  const frac = Math.max(0, Math.min(1, remaining / total));
  const secs = Math.max(0, Math.ceil(remaining));

  return (
    <button
      type="button"
      onClick={onCancel}
      aria-label="Zrušit automatické spuštění"
      className="tap no-select group flex w-full animate-fade-up items-center gap-3 rounded-4xl border border-sky-300/25 bg-sky-400/10 px-4 py-3 text-left backdrop-blur-md active:animate-press-pop"
    >
      <span className="relative grid h-16 w-16 shrink-0 place-items-center">
        <svg width="64" height="64" viewBox="0 0 64 64" className="-rotate-90">
          <circle cx="32" cy="32" r={R} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="5" />
          <circle
            cx="32"
            cy="32"
            r={R}
            fill="none"
            stroke="#7dd3fc"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - frac)}
            style={{ transition: 'stroke-dashoffset 0.25s linear' }}
          />
        </svg>
        <span className="absolute text-2xl font-bold tabular-nums text-white">{secs}</span>
      </span>
      <span className="flex flex-col">
        <span className="text-base font-semibold text-white text-legible">
          Spouštím GPS meteogram…
        </span>
        <span className="text-sm text-sky-100/80">ťukni pro zrušení odpočtu ↓</span>
      </span>
    </button>
  );
}
