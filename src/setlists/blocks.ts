import type { SetlistItem } from '../data/setlists';

export interface BlockTotal { title: string | null; sec: number; missing: number; songs: number }

const empty = (title: string | null): BlockTotal => ({ title, sec: 0, missing: 0, songs: 0 });

/** Songs before the first header count only in `total`. */
export function blockTotals(items: SetlistItem[]): { total: BlockTotal; blocks: BlockTotal[] } {
  const total = empty(null);
  const blocks: BlockTotal[] = [];
  for (const it of items) {
    if (it.kind === 'block') { blocks.push(empty(it.title)); continue; }
    for (const t of blocks.length ? [total, blocks[blocks.length - 1]] : [total]) {
      t.songs++;
      if (it.song.duration_sec) t.sec += it.song.duration_sec; else t.missing++;
    }
  }
  return { total, blocks };
}

/** Continuous song number (0-based) of the song at `itemIndex`. */
export function songIndexAt(items: SetlistItem[], itemIndex: number): number {
  return items.slice(0, itemIndex).filter((i) => i.kind === 'song').length;
}

function itemIndexOfSong(items: SetlistItem[], songPos: number): number {
  let seen = -1;
  return items.findIndex((i) => i.kind === 'song' && ++seen === songPos);
}

export function blockTitleForSong(items: SetlistItem[], songPos: number): string | null {
  const at = itemIndexOfSong(items, songPos);
  for (let i = at - 1; i >= 0; i--) {
    const it = items[i];
    if (it.kind === 'block') return it.title;
  }
  return null;
}

export function isBlockStart(items: SetlistItem[], songPos: number): boolean {
  const at = itemIndexOfSong(items, songPos);
  return at > 0 && items[at - 1].kind === 'block';
}
