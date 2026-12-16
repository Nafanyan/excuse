import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { vi } from 'vitest';
import ConcertPage from './ConcertPage';

const { song } = vi.hoisted(() => ({
  song: (id: string, title: string) => ({ id, title, artist: '', bpm: 120, shift: 0, lyrics: `Текст ${title}`, status: 'repertoire' }),
}));
const getSetlist = vi.hoisted(() => vi.fn());
vi.mock('../data/setlists', () => ({ getSetlist }));
const withItems = (items: ({ kind: 'song'; song: ReturnType<typeof song> } | { kind: 'block'; title: string })[]) =>
  ({ setlist: { id: 's1', name: 'Клуб' }, items, songs: items.flatMap((i) => (i.kind === 'song' ? [i.song] : [])) });
const s = (id: string, title: string) => ({ kind: 'song' as const, song: song(id, title) });
vi.mock('../data/group', () => ({ listInstruments: vi.fn().mockResolvedValue([{ id: 'bass1', label: 'Бас', kind: 'bass' }]) }));
const listParts = vi.hoisted(() => vi.fn());
vi.mock('../data/parts', () => ({
  listParts,
  loadPartScore: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
}));
vi.mock('../score/ScoreView', () => ({ default: () => <div>score</div> }));

beforeEach(() => { getSetlist.mockResolvedValue(withItems([s('a', 'Первая'), s('b', 'Вторая')])); });
beforeEach(() => { listParts.mockResolvedValue([{ id: 'p1', label: 'Bass', instrument_id: 'bass1', version: { track_index: 0, tuning: [41, 36, 31, 26] }, file: { id: 'f1' } }]); });

function Where() { return <span data-testid="where">{useLocation().pathname}</span>; }
const renderAt = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes><Route path="/concert/:setlistId/:position" element={<><ConcertPage /><Where /></>} /></Routes>
  </MemoryRouter>,
);

test('missing part file falls back to lyrics with a notice', async () => {
  renderAt('/concert/s1/0');
  expect(await screen.findByText('Партия не скачана')).toBeInTheDocument();
  expect(screen.getByText('Текст Первая')).toBeInTheDocument();
});

test('header shows position and next goes to the next song', async () => {
  renderAt('/concert/s1/0');
  expect(await screen.findByText('1/2')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Следующая' }));
  expect(screen.getByTestId('where')).toHaveTextContent('/concert/s1/1');
});

test('next is disabled on the last song', async () => {
  renderAt('/concert/s1/1');
  expect(await screen.findByText('2/2')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Следующая' })).toBeDisabled();
});

test('parts that could not be loaded are announced above the lyrics', async () => {
  listParts.mockImplementation(async () => { throw new TypeError('Failed to fetch'); });
  renderAt('/concert/s1/0');
  expect(await screen.findByText('Партии не скачаны')).toBeInTheDocument();
  expect(screen.getByText('Текст Первая')).toBeInTheDocument();
});

test('header shows the block of the song and marks its first song', async () => {
  getSetlist.mockResolvedValue(withItems([{ kind: 'block', title: 'Блок 1' }, s('a', 'Первая'), s('b', 'Вторая'), { kind: 'block', title: 'Блок 2' }, s('c', 'Третья')]));
  renderAt('/concert/s1/2');
  expect(await screen.findByText('3/3')).toBeInTheDocument();
  const b2 = screen.getByText('Блок 2');
  expect(b2).toHaveClass('block-start');
});

test('a song inside a block shows the block name without the start mark', async () => {
  getSetlist.mockResolvedValue(withItems([{ kind: 'block', title: 'Блок 1' }, s('a', 'Первая'), s('b', 'Вторая')]));
  renderAt('/concert/s1/1');
  expect(await screen.findByText('Блок 1')).not.toHaveClass('block-start');
});

test('song picker jumps to any song, grouped by block', async () => {
  getSetlist.mockResolvedValue(withItems([{ kind: 'block', title: 'Блок 1' }, s('a', 'Первая'), { kind: 'block', title: 'Блок 2' }, s('b', 'Вторая'), s('c', 'Третья')]));
  renderAt('/concert/s1/0');
  const picker = await screen.findByLabelText('Перейти к песне');
  expect(within(picker).getByRole('group', { name: 'Блок 2' })).toBeInTheDocument();
  await userEvent.selectOptions(picker, '3. Третья');
  expect(screen.getByTestId('where')).toHaveTextContent('/concert/s1/2');
});
