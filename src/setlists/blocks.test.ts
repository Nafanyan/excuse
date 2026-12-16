import type { SetlistItem } from '../data/setlists';
import type { Song } from '../data/types';
import { blockTitleForSong, blockTotals, isBlockStart, songIndexAt } from './blocks';

let n = 0;
const s = (duration_sec: number | null): SetlistItem => ({ kind: 'song', song: { id: `s${n++}`, duration_sec } as Song });
const b = (title: string): SetlistItem => ({ kind: 'block', title });
const items = [s(200), b('B1'), s(100), s(null), b('B2'), b('B3')];

test('totals per block and overall', () => {
  const t = blockTotals(items);
  expect(t.total).toEqual({ title: null, sec: 300, missing: 1, songs: 3 });
  expect(t.blocks.map((x) => [x.title, x.sec, x.missing])).toEqual([['B1', 100, 1], ['B2', 0, 0], ['B3', 0, 0]]);
});

test('block title and start for a song position', () => {
  expect(blockTitleForSong(items, 0)).toBeNull();
  expect(blockTitleForSong(items, 1)).toBe('B1');
  expect(isBlockStart(items, 1)).toBe(true);
  expect(isBlockStart(items, 2)).toBe(false);
});

test('continuous song numbering', () => {
  expect(songIndexAt(items, 0)).toBe(0);
  expect(songIndexAt(items, 2)).toBe(1);
  expect(songIndexAt(items, 3)).toBe(2);
});
