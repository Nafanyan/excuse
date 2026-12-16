export type Tuning = number[];
export type TunedKind = 'guitar' | 'bass';

const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

export const noteName = (midi: number): string => NOTE_NAMES[((midi % 12) + 12) % 12];

export const lowest = (t: Tuning): number => Math.min(...t);
export const highest = (t: Tuning): number => Math.max(...t);
export const shiftTuning = (t: Tuning, k: number): Tuning => t.map((p) => p + k);

/** Intervals between adjacent strings, from the lowest string up. */
export function shape(t: Tuning): number[] {
  const s = [...t].sort((a, b) => a - b);
  return s.slice(1).map((p, i) => p - s[i]);
}

// Standard shapes by string count (intervals low → high).
const STANDARD_SHAPES: Record<number, number[]> = {
  4: [5, 5, 5],
  5: [5, 5, 5, 5],
  6: [5, 5, 5, 4, 5],
  7: [5, 5, 5, 5, 4, 5],
  8: [5, 5, 5, 5, 5, 4, 5],
};

const sameShape = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

export function tuningName(t: Tuning): string {
  const std = STANDARD_SHAPES[t.length];
  const sh = shape(t);
  const root = noteName(lowest(t));
  if (std && sameShape(sh, std)) return `${root} std`;
  if (std && sameShape(sh, [7, ...std.slice(1)])) return `Drop ${root}`;
  return [...t].sort((a, b) => a - b).map(noteName).join(' ');
}

const E_STD_GUITAR: Tuning = [64, 59, 55, 50, 45, 40];
const E_STD_BASS: Tuning = [43, 38, 33, 28];
const drop = (t: Tuning): Tuning => t.map((p) => (p === lowest(t) ? p - 2 : p));

function build(kind: TunedKind, base: Tuning): { name: string; tuning: Tuning; kind: TunedKind }[] {
  const out: { name: string; tuning: Tuning; kind: TunedKind }[] = [];
  for (let k = 0; k >= -5; k--) out.push({ kind, tuning: shiftTuning(base, k), name: '' });
  for (let k = 0; k >= -3; k--) out.push({ kind, tuning: drop(shiftTuning(base, k)), name: '' });
  return out.map((p) => ({ ...p, name: tuningName(p.tuning) }));
}

/** Common tunings offered in pickers: standard E..B and Drop D..Drop B. */
export const PRESETS = [...build('guitar', E_STD_GUITAR), ...build('bass', E_STD_BASS)];
