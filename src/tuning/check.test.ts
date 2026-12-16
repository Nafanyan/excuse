import { allowedShifts, checkSong, type Assignment, type CheckInstrument, type TuningRange } from './check';
import { shiftTuning, type Tuning } from './tunings';

const E: Tuning = [64, 59, 55, 50, 45, 40];
const std = (k: number) => shiftTuning(E, k);
const BASS_E: Tuning = [43, 38, 33, 28];
const bass = (k: number) => shiftTuning(BASS_E, k);
const DROP_C: Tuning = [62, 57, 53, 48, 43, 36];

const guitar = (label: string, range: TuningRange | null, stringCount = 6): CheckInstrument => ({ id: label, label, stringCount, range });
const G_C_TO_E = guitar('Гитара', { low: std(-4), high: std(0) });
const BASS_D_TO_E: CheckInstrument = { id: 'b', label: 'Бас', stringCount: 4, range: { low: bass(-2), high: bass(0) } };

const a = (instrument: CheckInstrument, tuning: Tuning, index = 0): Assignment => ({
  instrument,
  track: { index, name: instrument.label, tuning },
});

test('D std song fits a C..E guitar', () => {
  expect(checkSong([a(G_C_TO_E, std(-2))]).verdict).toEqual({ kind: 'fits' });
});

test('B std song must go up one semitone', () => {
  expect(checkSong([a(G_C_TO_E, std(-5))]).verdict).toEqual({ kind: 'shift', semitones: 1 });
});

test('F# std song must go down two semitones', () => {
  expect(checkSong([a(G_C_TO_E, std(2))]).verdict).toEqual({ kind: 'shift', semitones: -2 });
});

test('Drop C fits a C..E standard range with a shape warning', () => {
  const r = checkSong([a(G_C_TO_E, DROP_C)]);
  expect(r.verdict).toEqual({ kind: 'fits' });
  expect(r.warnings).toContainEqual({ kind: 'shape-differs', instrumentLabel: 'Гитара', trackTuningName: 'Drop C' });
});

test('two guitars and bass all in D std fit', () => {
  const g2 = guitar('Гитара 2', { low: std(-4), high: std(0) });
  const r = checkSong([a(G_C_TO_E, std(-2)), a(g2, std(-2), 1), a(BASS_D_TO_E, bass(-2), 2)]);
  expect(r.verdict).toEqual({ kind: 'fits' });
});

test('impossible when guitar ranges do not overlap', () => {
  const g1 = guitar('Гитара 1', { low: std(-2), high: std(0) });
  const g2 = guitar('Гитара 2', { low: std(-4), high: std(-3) });
  const r = checkSong([a(g1, std(0)), a(g2, std(0), 1)]);
  expect(r.verdict).toEqual({
    kind: 'impossible',
    blockers: [
      { instrumentLabel: 'Гитара 1', min: -2, max: 0 },
      { instrumentLabel: 'Гитара 2', min: -4, max: -3 },
    ],
  });
});

test('instrument without a range is skipped with a warning', () => {
  const r = checkSong([a(guitar('Гитара', null), std(-7)), a(BASS_D_TO_E, bass(-2), 1)]);
  expect(r.verdict).toEqual({ kind: 'fits' });
  expect(r.warnings).toContainEqual({ kind: 'no-range', instrumentLabel: 'Гитара' });
});

test('only unranged instruments means nothing to check', () => {
  expect(checkSong([a(guitar('Гитара', null), std(0))]).verdict).toEqual({ kind: 'nothing-to-check' });
});

test('no assignments means nothing to check', () => {
  expect(checkSong([]).verdict).toEqual({ kind: 'nothing-to-check' });
});

test('7-string track on a 6-string instrument warns but still checks', () => {
  const seven: Tuning = [64, 59, 55, 50, 45, 40, 35];
  const r = checkSong([a(G_C_TO_E, seven)]);
  expect(r.warnings).toContainEqual({ kind: 'string-count', instrumentLabel: 'Гитара', track: 7, instrument: 6 });
  expect(r.verdict.kind).not.toBe('nothing-to-check');
});

test('allowedShifts returns null when the shape cannot fit at any shift', () => {
  // lowest string must move up >= 0, highest string must move down <= -10
  expect(allowedShifts([74, 40], { low: [64, 40], high: [64, 40] })).toBeNull();
});
