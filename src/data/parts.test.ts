import { vi } from 'vitest';

const upload = vi.hoisted(() => vi.fn());
vi.mock('./supabase', () => ({
  supabase: {
    storage: { from: () => ({ upload }) },
    from: () => { throw new Error('db must not be touched'); },
  },
}));

import { importScoreFile } from './parts';
import { ScoreParseError } from '../score/loadScore';

test('non-score upload is rejected before anything is stored', async () => {
  await expect(importScoreFile('song-1', new TextEncoder().encode('%PDF-1.4 hello'), 'file', [])).rejects.toBeInstanceOf(ScoreParseError);
  expect(upload).not.toHaveBeenCalled();
});
