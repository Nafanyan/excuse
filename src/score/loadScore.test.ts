import * as alphaTab from '@coderline/alphatab';
import { vi } from 'vitest';
import { BAND_TEX, makeFixtureGp } from './fixtures';
import { applyShift, exportGp7, parseScore, ScoreParseError, summarize } from './loadScore';

test('summarizes tracks, kinds, tunings and tempo', () => {
  const s = summarize(parseScore(makeFixtureGp(BAND_TEX)));
  expect(s.title).toBe('Тест');
  expect(s.artist).toBe('Excuse');
  expect(s.bpm).toBe(140);
  expect(s.tracks.map((t) => t.kind)).toEqual(['guitar', 'guitar', 'bass']);
  expect(s.tracks[0].tuning).toEqual([62, 57, 53, 48, 43, 38]);
  expect(s.tracks[2]).toMatchObject({ index: 2, name: 'Bass', stringCount: 4, tuning: [41, 36, 31, 26] });
});

test('GP7 export round-trips tracks and frets', () => {
  const again = parseScore(exportGp7(parseScore(makeFixtureGp(BAND_TEX))));
  expect(again.tracks).toHaveLength(3);
  expect(again.tracks[0].staves[0].bars[0].voices[0].beats[0].notes[0].fret).toBe(3);
});

test('applyShift raises tunings and keeps fret numbers', () => {
  const score = parseScore(makeFixtureGp(BAND_TEX));
  const note = () => score.tracks[0].staves[0].bars[0].voices[0].beats[0].notes[0];
  const before = note().realValue;
  applyShift(score, 1);
  expect(score.tracks[0].staves[0].stringTuning.tunings).toEqual([63, 58, 54, 49, 44, 39]);
  expect(score.tracks[2].staves[0].stringTuning.tunings).toEqual([42, 37, 32, 27]);
  expect(note().fret).toBe(3);
  expect(note().realValue).toBe(before + 1);
});

test('rejects files that are not scores', () => {
  expect(() => parseScore(new TextEncoder().encode('%PDF-1.4 garbage'))).toThrow(ScoreParseError);
});

test('drum tracks have no tuning and kind drums', () => {
  const tex = `\\track "Drums" \\instrument percussion \\articulation defaults
:4 (KickHit) (SnareHit) |`;
  const s = summarize(parseScore(makeFixtureGp(tex)));
  expect(s.tracks[0]).toMatchObject({ kind: 'drums', tuning: null });
});

test('a file without tracks is rejected', () => {
  const spy = vi.spyOn(alphaTab.importer.ScoreLoader, 'loadScoreFromBytes').mockReturnValue(new alphaTab.model.Score());
  expect(() => parseScore(new Uint8Array([1]))).toThrow(ScoreParseError);
  spy.mockRestore();
});

test('GP3-5 style piano and strings tracks with string tunings are not guitars', () => {
  // GP3–5 files give every non-drum track a string tuning; the MIDI program decides the kind.
  const tex = `\\track "Piano" \\staff {tabs} \\tuning (E4 B3 G3 D3 A2 E2) \\instrument 0
:4 0.1 |
\\track "Strings" \\staff {tabs} \\tuning (E4 B3 G3 D3 A2 E2) \\instrument 48
:4 0.1 |
\\track "Lead" \\staff {tabs} \\tuning (E4 B3 G3 D3 A2 E2) \\instrument 29
:4 0.1 |`;
  const s = summarize(parseScore(makeFixtureGp(tex)));
  expect(s.tracks.map((t) => [t.kind, t.tuning])).toEqual([
    ['keys', null],
    ['other', null],
    ['guitar', [64, 59, 55, 50, 45, 40]],
  ]);
});
