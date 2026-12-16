import { useId, useState } from 'react';
import { noteName, PRESETS, type TunedKind, type Tuning } from '../tuning/tunings';

const NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

/** Pitch with the given note name nearest to `around`. */
function nearest(note: string, around: number): number {
  const pc = NOTES.indexOf(note);
  const base = around - (((around % 12) + 12) % 12) + pc;
  return [base - 12, base, base + 12].reduce((a, b) => (Math.abs(b - around) < Math.abs(a - around) ? b : a));
}

interface Props {
  label: string;
  kind: TunedKind;
  stringCount: number;
  value: Tuning | null;
  onChange: (t: Tuning | null) => void;
}

export default function TuningPicker({ label, kind, stringCount, value, onChange }: Props) {
  const id = useId();
  const presets = PRESETS.filter((p) => p.kind === kind && p.tuning.length === stringCount);
  const matched = value && presets.find((p) => p.tuning.every((v, i) => v === value[i]));
  const [manual, setManual] = useState(!!value && !matched);
  const selected = manual ? 'manual' : matched ? matched.name : '';
  const fallback = presets[0]?.tuning ?? Array.from({ length: stringCount }, (_, i) => 64 - i * 5);

  return (
    <div className="stack tight">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        value={selected}
        onChange={(e) => {
          const v = e.target.value;
          if (v === 'manual') { setManual(true); if (!value) onChange(fallback); return; }
          setManual(false);
          onChange(v === '' ? null : presets.find((p) => p.name === v)!.tuning);
        }}
      >
        <option value="">не задан</option>
        {presets.map((p) => <option key={p.name} value={p.name}>{p.name}</option>)}
        <option value="manual">Вручную…</option>
      </select>
      {manual && value && (
        <div className="row wrap">
          {value.map((pitch, i) => (
            <label key={i} className="stack tight">
              <small>Струна {i + 1}</small>
              <select
                aria-label={`Струна ${i + 1}`}
                value={noteName(pitch)}
                onChange={(e) => onChange(value.map((p, j) => (j === i ? nearest(e.target.value, p) : p)))}
              >
                {NOTES.map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
