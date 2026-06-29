export type PrimaryMode = 'locate' | 'prompting' | 'ready';

interface PrimaryButtonProps {
  mode: PrimaryMode;
  /** Big line — a city name when ready, a call to action otherwise. */
  title: string;
  /** Small line under the title (coords when ready). */
  subtitle?: string;
  /** Tiny label above the title (e.g. "GPS"). */
  topLabel?: string;
  /** Pulsing accent ring (countdown is running). */
  active?: boolean;
  onClick: () => void;
}

function Crosshair() {
  return (
    <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
      <path d="M12 1v4M12 19v4M1 12h4M19 12h4" strokeLinecap="round" />
    </svg>
  );
}

function Spinner() {
  return (
    <svg viewBox="0 0 24 24" className="h-8 w-8 animate-spin" fill="none">
      <circle cx="12" cy="12" r="9" stroke="rgba(255,255,255,0.25)" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="#7dd3fc" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** The hero button — live GPS launch / locate / searching. */
export function PrimaryButton({
  mode,
  title,
  subtitle,
  topLabel,
  active,
  onClick,
}: PrimaryButtonProps) {
  const ready = mode === 'ready';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={mode === 'prompting'}
      className={[
        'tap no-select relative flex w-full items-center gap-4 overflow-hidden rounded-5xl border px-5 py-5 text-left transition active:animate-press-pop',
        ready
          ? 'border-sky-300/40 bg-gradient-to-br from-sky-400/25 to-indigo-500/20 shadow-glow'
          : 'border-white/15 bg-white/10 shadow-card',
        'backdrop-blur-xl',
      ].join(' ')}
    >
      {active && (
        <span className="pointer-events-none absolute inset-0 rounded-5xl ring-2 ring-sky-300/60 animate-pulse-ring" />
      )}
      <span
        className={[
          'grid h-16 w-16 shrink-0 place-items-center rounded-3xl',
          ready ? 'bg-sky-400/25 text-sky-100' : 'bg-white/10 text-white',
        ].join(' ')}
      >
        {mode === 'prompting' ? <Spinner /> : <Crosshair />}
      </span>

      <span className="flex min-w-0 flex-col">
        {topLabel && (
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky-200/90">
            {topLabel}
          </span>
        )}
        <span className="truncate text-3xl font-extrabold leading-tight text-white text-legible">
          {title}
        </span>
        {subtitle && (
          <span className="mt-0.5 truncate text-sm font-medium tabular-nums text-sky-100/80">
            {subtitle}
          </span>
        )}
      </span>
    </button>
  );
}
