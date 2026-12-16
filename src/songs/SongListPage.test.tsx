import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import SongListPage from './SongListPage';

const listSongs = vi.hoisted(() => vi.fn());
vi.mock('../data/songs', () => ({
  listSongs,
  listTags: vi.fn().mockResolvedValue([{ id: 't1', name: 'кавер' }]),
}));
vi.mock('../data/group', () => ({ listMembers: vi.fn().mockResolvedValue([{ id: 'u1', display_name: 'Петя' }]) }));

const song = (id: string, title: string, isNew: boolean) => ({
  id, title, artist: 'X', status: 'learning', tags: [], created_by: 'u1', created_at: '2026-12-01', isNew,
});

test('filters by status and marks unseen songs', async () => {
  listSongs.mockResolvedValue([song('1', 'Новая песня', true), song('2', 'Старая песня', false)]);
  render(<MemoryRouter><SongListPage /></MemoryRouter>);
  await userEvent.selectOptions(await screen.findByLabelText('Статус'), 'Учим');
  await waitFor(() => expect(listSongs).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'learning' })));
  expect(await screen.findByText('Новая песня')).toBeInTheDocument();
  expect(screen.getAllByLabelText('новое')).toHaveLength(1);
});

test('search filters by title or artist, ignoring case and ё', async () => {
  listSongs.mockResolvedValue([
    { ...song('1', 'Ёлки', false), artist: 'Кино' },
    { ...song('2', 'Duality', false), artist: 'Slipknot' },
  ]);
  render(<MemoryRouter><SongListPage /></MemoryRouter>);
  await screen.findByText('Ёлки');
  const search = screen.getByLabelText('Поиск');
  await userEvent.type(search, 'елк');
  expect(screen.getByText('Ёлки')).toBeInTheDocument();
  expect(screen.queryByText('Duality')).toBeNull();
  await userEvent.clear(search);
  await userEvent.type(search, 'SLIP');
  expect(screen.getByText('Duality')).toBeInTheDocument();
  expect(screen.queryByText('Ёлки')).toBeNull();
  await userEvent.type(search, 'zzz');
  expect(screen.getByText('Песен не найдено.')).toBeInTheDocument();
});
