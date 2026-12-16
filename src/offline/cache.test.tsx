import 'fake-indexeddb/auto';
import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { clear } from 'idb-keyval';

const data = vi.hoisted(() => ({
  getSetlist: vi.fn(),
  listParts: vi.fn(),
  getSong: vi.fn(),
  fetchPartFile: vi.fn(),
}));
vi.mock('../data/setlists', () => ({ getSetlist: data.getSetlist }));
vi.mock('../data/songs', () => ({ getSong: data.getSong }));
vi.mock('../data/parts', () => ({ listParts: data.listParts, fetchPartFile: data.fetchPartFile }));

import { cacheFirst, cacheSetlist, networkFirst } from './cache';
import { NETWORK_TIMEOUT_MS } from './idb';
import OfflineStatus from './OfflineStatus';

beforeEach(() => clear());

test('networkFirst falls back to the cached copy when offline', async () => {
  await networkFirst('setlist:1', async () => ({ name: 'Клуб' }));
  const offline = await networkFirst('setlist:1', async () => { throw new TypeError('Failed to fetch'); });
  expect(offline).toEqual({ name: 'Клуб' });
});

test('networkFirst rethrows when nothing is cached', async () => {
  await expect(networkFirst('setlist:2', async () => { throw new Error('offline'); })).rejects.toThrow('offline');
});

test('cacheFirst does not refetch cached files', async () => {
  const fetcher = vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3]));
  await cacheFirst('file:a', fetcher);
  expect(Array.from(await cacheFirst<Uint8Array>('file:a', fetcher))).toEqual([1, 2, 3]);
  expect(fetcher).toHaveBeenCalledTimes(1);
});

test('a part file that fails to download is reported missing', async () => {
  data.getSetlist.mockResolvedValue({ setlist: { id: 's' }, songs: [{ id: 'song1' }, { id: 'song2' }] });
  data.getSong.mockResolvedValue({});
  data.listParts.mockImplementation(async (songId: string) => [{ id: `${songId}-p`, song_id: songId, file: { id: `${songId}-f` } }]);
  data.fetchPartFile.mockImplementation(async (file: { id: string }) => {
    if (file.id === 'song2-f') throw new TypeError('Failed to fetch');
    return new Uint8Array([1]);
  });
  const report = await cacheSetlist('s');
  expect(report).toEqual({ total: 2, cached: 1, missing: [{ songId: 'song2', partId: 'song2-p' }] });
});

test('status line says what is not downloaded', () => {
  render(<OfflineStatus report={{ total: 3, cached: 2, missing: [{ songId: 'x', partId: 'p' }] }} />);
  expect(screen.getByText('Скачано для офлайна: 2 из 3. Не скачано: 1 — откройте программу с интернетом.')).toBeInTheDocument();
});

test('status line confirms everything is downloaded', () => {
  render(<OfflineStatus report={{ total: 3, cached: 3, missing: [] }} />);
  expect(screen.getByText('✓ Всё скачано, программа откроется без интернета')).toBeInTheDocument();
});

test('a song whose parts list cannot be loaded counts as not downloaded', async () => {
  data.getSetlist.mockResolvedValue({ setlist: { id: 's' }, songs: [{ id: 'song1' }] });
  data.getSong.mockResolvedValue({});
  data.listParts.mockRejectedValue(new TypeError('Failed to fetch'));
  const report = await cacheSetlist('s');
  expect(report.missing).toEqual([{ songId: 'song1', partId: null }]);
  expect(report.cached).toBeLessThan(report.total);
});

test('a hanging network falls back to the cache after the timeout', async () => {
  await networkFirst('song:slow', async () => 'cached copy');
  vi.useFakeTimers();
  const pending = networkFirst('song:slow', () => new Promise<string>(() => {}));
  await vi.advanceTimersByTimeAsync(NETWORK_TIMEOUT_MS + 10);
  vi.useRealTimers();
  await expect(pending).resolves.toBe('cached copy');
});

test('status line admits when the check itself failed', () => {
  render(<OfflineStatus report={{ total: 0, cached: 0, missing: [], failed: true }} />);
  expect(screen.getByText('Не удалось проверить, что скачано. Откройте программу с интернетом.')).toBeInTheDocument();
});
