import type { Instrument } from '../data/types';
import type { TrackSummary } from '../score/loadScore';
import { assignmentsFor, matchTracks } from './matchTracks';

const D = [62, 57, 53, 48, 43, 38];
const track = (index: number, kind: TrackSummary['kind'], tuning: number[] | null = null): TrackSummary =>
  ({ index, name: `T${index}`, kind, tuning, stringCount: tuning?.length ?? 0 });
const inst = (id: string, kind: Instrument['kind'], ranged = true): Instrument => ({
  id, member_id: 'm', kind, label: id, string_count: kind === 'bass' ? 4 : 6,
  low_tuning: ranged ? (kind === 'bass' ? [41, 36, 31, 26] : [60, 55, 51, 46, 41, 36]) : null,
  high_tuning: ranged ? (kind === 'bass' ? [43, 38, 33, 28] : [64, 59, 55, 50, 45, 40]) : null,
});

test('extra guitar tracks and unmatched drums stay without instrument', () => {
  const tracks = [track(0, 'guitar', D), track(1, 'guitar', D), track(2, 'guitar', D), track(3, 'bass', [41, 36, 31, 26]), track(4, 'drums')];
  const m = matchTracks(tracks, [inst('gA', 'guitar'), inst('gB', 'guitar'), inst('b', 'bass')]);
  expect(m).toEqual([
    { trackIndex: 0, instrumentId: 'gA' },
    { trackIndex: 1, instrumentId: 'gB' },
    { trackIndex: 2, instrumentId: null },
    { trackIndex: 3, instrumentId: 'b' },
    { trackIndex: 4, instrumentId: null },
  ]);
});

test('assignments include only tuned tracks mapped to instruments', () => {
  const tracks = [track(0, 'guitar', D), track(1, 'guitar', D), track(2, 'keys')];
  const instruments = [inst('gA', 'guitar'), inst('k', 'keys', false)];
  const a = assignmentsFor(tracks, [
    { trackIndex: 0, instrumentId: 'gA' },
    { trackIndex: 1, instrumentId: null },
    { trackIndex: 2, instrumentId: 'k' },
  ], instruments);
  expect(a).toHaveLength(1);
  expect(a[0].instrument.id).toBe('gA');
  expect(a[0].track.tuning).toEqual(D);
});
