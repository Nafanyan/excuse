import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import type { SetlistItem } from '../data/setlists';
import type { Song } from '../data/types';
import SetlistPage from './SetlistPage';

const api = vi.hoisted(() => ({
  getSetlist: vi.fn(),
  setSetlistItems: vi.fn().mockResolvedValue(undefined),
  updateSetlist: vi.fn(),
  deleteSetlist: vi.fn(),
}));
vi.mock('../data/setlists', () => api);
vi.mock('../data/songs', () => ({ listSongs: vi.fn().mockResolvedValue([]) }));
vi.mock('../offline/useOfflineStatus', () => ({ useOfflineStatus: () => null }));

const song = (id: string, duration_sec: number | null): SetlistItem =>
  ({ kind: 'song', song: { id, title: `Песня ${id}`, status: 'repertoire', duration_sec } as Song });
const block = (title: string): SetlistItem => ({ kind: 'block', title });

function renderWith(items: SetlistItem[]) {
  api.getSetlist.mockResolvedValue({
    setlist: { id: 'x', name: 'Бульдог', date: null, created_by: 'u', created_at: '' },
    items, songs: items.flatMap((i) => (i.kind === 'song' ? [i.song] : [])),
  });
  api.setSetlistItems.mockClear();
  render(<MemoryRouter initialEntries={['/setlists/x']}><Routes><Route path="/setlists/:id" element={<SetlistPage />} /></Routes></MemoryRouter>);
}

const withBlocks = () => [block('Блок 1'), song('a', 240), song('b', null), block('Блок 2'), song('c', 60)];
const lastCall = () => api.setSetlistItems.mock.calls.at(-1)![1] as SetlistItem[];

test('shows total and per-block sums', async () => {
  renderWith(withBlocks());
  expect(await screen.findByText('Всего 5:00 · 3 песни (+1 без длительности)')).toBeInTheDocument();
  const b1 = screen.getByText('Блок 1').closest('li')!;
  expect(within(b1).getByText('4:00 (+1 без длительности)')).toBeInTheDocument();
  const b2 = screen.getByText('Блок 2').closest('li')!;
  expect(within(b2).getByText('1:00')).toBeInTheDocument();
});

test('song rows are numbered continuously', async () => {
  renderWith(withBlocks());
  const row = (await screen.findByText('Песня c')).closest('li')!;
  expect(within(row).getByText('3.')).toBeInTheDocument();
});

test('add block appends Блок N', async () => {
  renderWith(withBlocks());
  await userEvent.click(await screen.findByRole('button', { name: 'Добавить блок' }));
  expect(lastCall().at(-1)).toEqual({ kind: 'block', title: 'Блок 3' });
});

test('removing a block keeps its songs', async () => {
  renderWith(withBlocks());
  await userEvent.click(await screen.findByRole('button', { name: 'Убрать блок Блок 1' }));
  const items = lastCall();
  expect(items.some((i) => i.kind === 'block' && i.title === 'Блок 1')).toBe(false);
  expect(items.filter((i) => i.kind === 'song')).toHaveLength(3);
});

test('renaming a block', async () => {
  renderWith(withBlocks());
  await userEvent.click(await screen.findByRole('button', { name: 'Переименовать Блок 1' }));
  const input = screen.getByRole('textbox', { name: 'Название блока' });
  await userEvent.clear(input);
  await userEvent.type(input, 'Акустика{Enter}');
  expect(lastCall()[0]).toEqual({ kind: 'block', title: 'Акустика' });
});

test('renaming to an empty name keeps the old title', async () => {
  renderWith(withBlocks());
  await userEvent.click(await screen.findByRole('button', { name: 'Переименовать Блок 1' }));
  const input = screen.getByRole('textbox', { name: 'Название блока' });
  await userEvent.clear(input);
  await userEvent.type(input, '{Enter}');
  expect(api.setSetlistItems).not.toHaveBeenCalled();
  expect(screen.getByText('Блок 1')).toBeInTheDocument();
});

test('an empty block at the end shows 0:00 and can be removed', async () => {
  renderWith([song('a', 100), block('Блок 1'), block('Блок 2')]);
  const b2 = (await screen.findByText('Блок 2')).closest('li')!;
  expect(within(b2).getByText('0:00')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Убрать блок Блок 2' }));
  expect(lastCall()).toHaveLength(2);
});

test('setlist without blocks renders as before', async () => {
  renderWith([song('a', 100), song('b', 200)]);
  expect(await screen.findByText('Всего 5:00 · 2 песни')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Убрать блок/ })).toBeNull();
  expect(screen.getByText('2.')).toBeInTheDocument();
});

test('each song opens concert mode at its position', async () => {
  renderWith(withBlocks());
  const link = await screen.findByRole('link', { name: 'Концертный режим с Песня c' });
  expect(link).toHaveAttribute('href', '/concert/x/2');
});
