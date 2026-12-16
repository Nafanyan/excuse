import { vi } from 'vitest';

const select = vi.hoisted(() => vi.fn());
vi.mock('./supabase', () => ({ supabase: { from: () => ({ select }) } }));
vi.mock('../offline/idb', () => ({ networkFirst: (_k: string, f: () => unknown) => f() }));

import { listTags } from './songs';

test('only tags set on some song are listed, without the join data', async () => {
  select.mockReturnValue({ order: async () => ({ data: [{ id: 't1', name: 'кавер', song_tags: [{ song_id: 's1' }] }], error: null }) });
  expect(await listTags()).toEqual([{ id: 't1', name: 'кавер' }]);
  expect(select).toHaveBeenCalledWith('id, name, song_tags!inner(song_id)');
});
