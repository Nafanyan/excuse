import { vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn().mockResolvedValue({ error: null }));
vi.mock('./supabase', () => ({ supabase: { rpc } }));

import { setSetlistSongs } from './setlists';

test('rewrites setlist order in one call, in the given order', async () => {
  await setSetlistSongs('set-1', ['b', 'a', 'c']);
  expect(rpc).toHaveBeenCalledWith('set_setlist_songs', { p_setlist_id: 'set-1', p_song_ids: ['b', 'a', 'c'] });
});

test('surfaces database errors', async () => {
  rpc.mockResolvedValueOnce({ error: { message: 'boom' } });
  await expect(setSetlistSongs('set-1', ['a'])).rejects.toThrow('boom');
});
