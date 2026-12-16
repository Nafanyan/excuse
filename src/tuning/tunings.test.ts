import { PRESETS, lowest, highest, shape, shiftTuning, tuningName } from './tunings';

const E_STD = [64, 59, 55, 50, 45, 40];
const DROP_C = [62, 57, 53, 48, 43, 36];

test('names D standard', () => {
  expect(tuningName([62, 57, 53, 48, 43, 38])).toBe('D std');
});

test('names Drop C', () => {
  expect(tuningName(DROP_C)).toBe('Drop C');
});

test('names a shifted standard tuning', () => {
  expect(tuningName(shiftTuning(E_STD, 2))).toBe('F# std');
});

test('names bass standard and order does not matter', () => {
  expect(tuningName([28, 33, 38, 43])).toBe('E std');
});

test('falls back to note names low to high for unknown shapes', () => {
  expect(tuningName([62, 57, 53, 48, 43, 35])).toBe('B G C F A D');
});

test('shape measures intervals from the lowest string', () => {
  expect(shape(DROP_C)[0]).toBe(7);
  expect(shape(E_STD)[0]).toBe(5);
});

test('lowest and highest ignore string order', () => {
  expect(lowest([40, 64, 50])).toBe(40);
  expect(highest([40, 64, 50])).toBe(64);
});

test('presets include guitar and bass standards with exact pitches', () => {
  const find = (name: string, kind: string) => PRESETS.find((p) => p.name === name && p.kind === kind)?.tuning;
  expect(find('E std', 'guitar')).toEqual([64, 59, 55, 50, 45, 40]);
  expect(find('C std', 'guitar')).toEqual([60, 55, 51, 46, 41, 36]);
  expect(find('Drop D', 'guitar')).toEqual([64, 59, 55, 50, 45, 38]);
  expect(find('D std', 'bass')).toEqual([41, 36, 31, 26]);
});
