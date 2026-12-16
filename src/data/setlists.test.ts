import { vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn().mockResolvedValue({ error: null }));
const from = vi.hoisted(() => vi.fn());
const networkFirst = vi.hoisted(() => vi.fn((_key: string, fn: () => Promise<unknown>) => fn()));
vi.mock('./supabase', () => ({ supabase: { rpc, from } }));
vi.mock('../offline/idb', () => ({ networkFirst }));

import { getSetlist, listSetlists, setSetlistItems, setSetlistSongs } from './setlists';

const setlist = { id: 'set-1', name: 'Бульдог', date: null, created_by: 'u', created_at: '' };
const song = { id: 'a', title: 'A' };

function chain(result: unknown) {
  const c: Record<string, unknown> = {};
  for (const k of ['select', 'eq', 'order']) c[k] = () => c;
  c.single = () => Promise.resolve(result);
  c.then = (res: (v: unknown) => unknown) => Promise.resolve(result).then(res);
  return c;
}

test('rewrites setlist order in one call, in the given order', async () => {
  await setSetlistSongs('set-1', ['b', 'a', 'c']);
  expect(rpc).toHaveBeenCalledWith('set_setlist_songs', { p_setlist_id: 'set-1', p_song_ids: ['b', 'a', 'c'] });
});

test('surfaces database errors', async () => {
  rpc.mockResolvedValueOnce({ error: { message: 'boom' } });
  await expect(setSetlistSongs('set-1', ['a'])).rejects.toThrow('boom');
});

test('maps song and block rows to items', async () => {
  from.mockImplementation((table: string) => table === 'setlists'
    ? chain({ data: setlist, error: null })
    : chain({ data: [{ position: 0, block_title: null, song }, { position: 1, block_title: 'Блок 1', song: null }], error: null }));
  const r = await getSetlist('set-1');
  expect(r.items).toEqual([{ kind: 'song', song }, { kind: 'block', title: 'Блок 1' }]);
  expect(r.songs).toEqual([song]);
});

test('setSetlistItems sends songs and blocks in order', async () => {
  await setSetlistItems('set-1', [{ kind: 'song', song: song as never }, { kind: 'block', title: 'Блок 1' }]);
  expect(rpc).toHaveBeenCalledWith('set_setlist_items', { p_setlist_id: 'set-1', p_items: [{ song_id: 'a' }, { block: 'Блок 1' }] });
});

test('an old cached setlist without items still works', async () => {
  networkFirst.mockResolvedValueOnce({ setlist, songs: [song] });
  const r = await getSetlist('set-1');
  expect(r.items).toEqual([{ kind: 'song', song }]);
  expect(r.songs).toEqual([song]);
});

test('listSetlists sums song durations and counts songs without one', async () => {
  from.mockImplementation(() => chain({ data: [{ ...setlist, setlist_songs: [
    { song: { duration_sec: 200 } }, { song: null }, { song: { duration_sec: null } }, { song: { duration_sec: 100 } },
  ] }], error: null }));
  const [s] = await listSetlists();
  expect(s).toMatchObject({ id: 'set-1', totalSec: 300, missing: 1 });
  expect(s).not.toHaveProperty('setlist_songs');
});

test('an old cached setlist with block rows as null songs drops them', async () => {
  networkFirst.mockResolvedValueOnce({ setlist, songs: [song, null] });
  const r = await getSetlist('set-1');
  expect(r.items).toEqual([{ kind: 'song', song }]);
});
