import type { GeoStatus } from '../hooks/useGeolocation';

interface NoteContent {
  tone: 'info' | 'warn';
  title: string;
  lines: string[];
}

/** Human explanation + what-to-do for every non-ready geolocation state. */
export function noteFor(status: GeoStatus): NoteContent | null {
  switch (status) {
    case 'denied':
      return {
        tone: 'warn',
        title: 'Poloha je zablokovaná',
        lines: [
          'iPhone (Safari): Nastavení → Safari → Poloha → „Povolit“, pak stránku načti znovu.',
          'Chrome/Android: ťukni na 🔒/ⓘ vlevo v adresním řádku → Oprávnění → Poloha → Povolit.',
          'Nebo použij tlačítka s městy níže — fungují i bez GPS.',
        ],
      };
    case 'insecure':
      return {
        tone: 'warn',
        title: 'GPS potřebuje zabezpečené připojení',
        lines: [
          'Geolokace funguje jen přes https:// (zabezpečené spojení), ne přes http://.',
          'Otevři aplikaci přes https a zkus to znovu. Tlačítka s městy fungují i tady.',
        ],
      };
    case 'unsupported':
      return {
        tone: 'warn',
        title: 'Prohlížeč neumí GPS',
        lines: ['Tento prohlížeč nepodporuje geolokaci. Použij tlačítka s městy níže.'],
      };
    case 'unavailable':
      return {
        tone: 'warn',
        title: 'Polohu se nepodařilo zjistit',
        lines: ['Slabý signál? Zkus to venku nebo ťukni znovu na tlačítko polohy.'],
      };
    case 'timeout':
      return {
        tone: 'warn',
        title: 'Zjišťování polohy trvalo moc dlouho',
        lines: ['Ťukni na tlačítko polohy a zkus to znovu.'],
      };
    case 'outside':
      return {
        tone: 'info',
        title: 'Jsi mimo oblast modelu',
        lines: [
          'Tvoje poloha je mimo širší Evropu, kterou meteo.pl pokrývá.',
          'Meteogram přesto můžeš zkusit spustit tlačítkem nahoře.',
        ],
      };
    default:
      return null;
  }
}

export function StatusNote({ status }: { status: GeoStatus }) {
  const note = noteFor(status);
  if (!note) return null;
  const warn = note.tone === 'warn';
  return (
    <div
      role="status"
      className={[
        'w-full animate-fade-up rounded-4xl border px-4 py-3 backdrop-blur-md',
        warn
          ? 'border-amber-300/30 bg-amber-400/10'
          : 'border-sky-300/25 bg-sky-400/10',
      ].join(' ')}
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 text-lg">{warn ? '⚠️' : 'ℹ️'}</span>
        <div className="flex flex-col gap-1">
          <span className="text-sm font-bold text-white text-legible">{note.title}</span>
          {note.lines.map((l) => (
            <span key={l} className="text-[13px] leading-snug text-white/80">
              {l}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
