import { vi } from 'vitest';
import { BAND_TEX, makeFixtureGp } from '../score/fixtures';

const storage = vi.hoisted(() => ({ upload: vi.fn(), remove: vi.fn() }));
const rpc = vi.hoisted(() => vi.fn());
vi.mock('./supabase', () => ({
  supabase: {
    storage: { from: () => storage },
    rpc,
    from: () => { throw new Error('tables must be written through RPCs'); },
  },
}));

import { importScoreFile } from './parts';
import { ScoreParseError } from '../score/loadScore';

beforeEach(() => { vi.clearAllMocks(); storage.upload.mockResolvedValue({ error: null }); storage.remove.mockResolvedValue({ error: null }); });

test('non-score upload is rejected before anything is stored', async () => {
  await expect(importScoreFile('song-1', new TextEncoder().encode('%PDF-1.4 hello'), 'file', [])).rejects.toBeInstanceOf(ScoreParseError);
  expect(storage.upload).not.toHaveBeenCalled();
});

test('all parts are created in one database call', async () => {
  rpc.mockResolvedValue({ data: [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }], error: null });
  const parts = await importScoreFile('song-1', makeFixtureGp(BAND_TEX), 'file', [{ trackIndex: 2, instrumentId: 'bass-1' }], 'a.gp');
  expect(parts).toHaveLength(3);
  expect(rpc).toHaveBeenCalledTimes(1);
  const [fn, args] = rpc.mock.calls[0];
  expect(fn).toBe('import_parts');
  expect(args.p_tracks[2]).toEqual({ label: 'Bass', instrument_id: 'bass-1', track_index: 2, tuning: [41, 36, 31, 26] });
});

test('a failed database call removes the uploaded file', async () => {
  rpc.mockResolvedValue({ data: null, error: { message: 'boom' } });
  await expect(importScoreFile('song-1', makeFixtureGp(BAND_TEX), 'file', [], 'a.gp')).rejects.toThrow('boom');
  const uploadedPath = storage.upload.mock.calls[0][0];
  expect(storage.remove).toHaveBeenCalledWith([uploadedPath]);
});
