import { highest, lowest, shape, tuningName, type Tuning } from './tunings';

export interface TuningRange { low: Tuning; high: Tuning }
export interface CheckInstrument { id: string; label: string; stringCount: number; range: TuningRange | null }
export interface CheckTrack { index: number; name: string; tuning: Tuning }
export interface Assignment { track: CheckTrack; instrument: CheckInstrument }
export interface Blocker { instrumentLabel: string; min: number | null; max: number | null }

export type Verdict =
  | { kind: 'fits' }
  | { kind: 'shift'; semitones: number } // + up / - down
  | { kind: 'impossible'; blockers: Blocker[] }
  | { kind: 'nothing-to-check' };

export type Warning =
  | { kind: 'no-range'; instrumentLabel: string }
  | { kind: 'shape-differs'; instrumentLabel: string; trackTuningName: string }
  | { kind: 'string-count'; instrumentLabel: string; track: number; instrument: number };

/** Shifts k (semitones) for which tuning t + k lies within the range by lowest and highest string. */
export function allowedShifts(t: Tuning, r: TuningRange): { min: number; max: number } | null {
  const min = Math.max(lowest(r.low) - lowest(t), highest(r.low) - highest(t));
  const max = Math.min(lowest(r.high) - lowest(t), highest(r.high) - highest(t));
  return min > max ? null : { min, max };
}

const sameShape = (a: Tuning, b: Tuning) => {
  const x = shape(a), y = shape(b);
  return x.length === y.length && x.every((v, i) => v === y[i]);
};

export function checkSong(assignments: Assignment[]): { verdict: Verdict; warnings: Warning[] } {
  const warnings: Warning[] = [];
  const checked: { label: string; shifts: { min: number; max: number } | null }[] = [];

  for (const { track, instrument } of assignments) {
    const label = instrument.label;
    if (!instrument.range) {
      warnings.push({ kind: 'no-range', instrumentLabel: label });
      continue;
    }
    if (track.tuning.length !== instrument.stringCount) {
      warnings.push({ kind: 'string-count', instrumentLabel: label, track: track.tuning.length, instrument: instrument.stringCount });
    } else if (!sameShape(track.tuning, instrument.range.low)) {
      warnings.push({ kind: 'shape-differs', instrumentLabel: label, trackTuningName: tuningName(track.tuning) });
    }
    checked.push({ label, shifts: allowedShifts(track.tuning, instrument.range) });
  }

  if (checked.length === 0) return { verdict: { kind: 'nothing-to-check' }, warnings };

  let min = -Infinity, max = Infinity;
  for (const c of checked) {
    if (!c.shifts) { min = Infinity; break; }
    min = Math.max(min, c.shifts.min);
    max = Math.min(max, c.shifts.max);
  }

  if (min > max) {
    const blockers = checked.map((c) => ({ instrumentLabel: c.label, min: c.shifts?.min ?? null, max: c.shifts?.max ?? null }));
    return { verdict: { kind: 'impossible', blockers }, warnings };
  }
  if (min <= 0 && 0 <= max) return { verdict: { kind: 'fits' }, warnings };
  // The allowed interval is contiguous and excludes 0, so the bound nearest 0 is the smallest shift.
  return { verdict: { kind: 'shift', semitones: min > 0 ? min : max }, warnings };
}
