import type { Blocker, Verdict, Warning } from '../tuning/check';
import { shiftTuning, tuningName, type Tuning } from '../tuning/tunings';
import { semitones, signed } from '../util/ru';

function headline(v: Verdict, songTuning: Tuning | null): string {
  switch (v.kind) {
    case 'fits': return songTuning ? `✅ Подходит: песня в ${tuningName(songTuning)}, это в ваших пределах` : '✅ Подходит';
    case 'shift': {
      const to = songTuning ? ` → ${tuningName(shiftTuning(songTuning, v.semitones))}` : '';
      return `${v.semitones > 0 ? '⬆️ Поднять' : '⬇️ Опустить'} на ${semitones(v.semitones)}${to}`;
    }
    case 'impossible': return '❌ Не влезает';
    case 'nothing-to-check': return 'Нет гитарных и басовых партий для проверки';
  }
}

const blockerLine = (b: Blocker) =>
  b.min === null || b.max === null
    ? `${b.instrumentLabel}: этот строй не подходит ни при каком сдвиге`
    : `${b.instrumentLabel}: можно сдвинуть от ${signed(b.min)} до ${signed(b.max)}`;

function warningLine(w: Warning): string {
  switch (w.kind) {
    case 'no-range': return `${w.instrumentLabel}: пределы строя не заданы, не проверялся`;
    case 'shape-differs': return `${w.instrumentLabel}: в песне ${w.trackTuningName}, это другой тип строя`;
    case 'string-count': return `${w.instrumentLabel}: в песне ${w.track} струн, у инструмента ${w.instrument}`;
  }
}

interface Props {
  result: { verdict: Verdict; warnings: Warning[] };
  /** Tuning of the song's main guitar part, for naming the result. */
  songTuning: Tuning | null;
}

export default function VerdictCard({ result, songTuning }: Props) {
  const { verdict, warnings } = result;
  return (
    <div className={`card verdict verdict-${verdict.kind}`} role="status">
      <p className="verdict-headline">{headline(verdict, songTuning)}</p>
      {verdict.kind === 'impossible' && (
        <ul>{verdict.blockers.map((b) => <li key={b.instrumentLabel}>{blockerLine(b)}</li>)}</ul>
      )}
      {warnings.length > 0 && (
        <ul className="muted">{warnings.map((w, i) => <li key={i}>{warningLine(w)}</li>)}</ul>
      )}
    </div>
  );
}
