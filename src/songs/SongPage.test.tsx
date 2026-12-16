import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import SongPage from './SongPage';

const updateSong = vi.hoisted(() => vi.fn());
vi.mock('../data/songs', () => ({
  getSong: vi.fn().mockResolvedValue({
    id: 's1', title: 'Песня', artist: '', songsterr_url: null, bpm: null, shift: 0, status: 'learning',
    notes: '', lyrics: '', created_by: 'u1', created_at: '2026-12-01', updated_at: '2026-12-01', tags: [], isNew: false,
  }),
  markViewed: vi.fn().mockResolvedValue(undefined),
  updateSong,
  setTags: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../data/parts', () => ({ listParts: vi.fn().mockResolvedValue([]), importScoreFile: vi.fn() }));
vi.mock('../data/group', () => ({ listInstruments: vi.fn().mockResolvedValue([]), listMembers: vi.fn().mockResolvedValue([]) }));
vi.mock('../offline/cache', () => ({ cacheSong: vi.fn().mockResolvedValue({}) }));

test('a failed save is reported, not silently dropped', async () => {
  updateSong.mockImplementation(async () => { throw new Error('Failed to fetch'); });
  render(<MemoryRouter initialEntries={['/songs/s1']}><Routes><Route path="/songs/:id" element={<SongPage />} /></Routes></MemoryRouter>);
  await userEvent.click(await screen.findByRole('button', { name: 'Сохранить' }));
  expect(await screen.findByText('Не удалось сохранить: Failed to fetch')).toBeInTheDocument();
});
