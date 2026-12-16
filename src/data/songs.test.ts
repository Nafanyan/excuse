import { vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn().mockResolvedValue({ error: null }));
vi.mock('./supabase', () => ({ supabase: { rpc, from: () => { throw new Error('use RPC'); } } }));

import { markViewed, setTags } from './songs';

test('tags are replaced in one transaction', async () => {
  await setTags('s1', ['Кавер ', 'медляк', '']);
  expect(rpc).toHaveBeenCalledWith('set_song_tags', { p_song_id: 's1', p_names: ['кавер', 'медляк'] });
});

test('tag replacement errors surface', async () => {
  rpc.mockResolvedValueOnce({ error: { message: 'nope' } });
  await expect(setTags('s1', ['a'])).rejects.toThrow('nope');
});

test('viewed time comes from the database clock', async () => {
  await markViewed('s1');
  expect(rpc).toHaveBeenCalledWith('mark_viewed', { p_song_id: 's1' });
});
