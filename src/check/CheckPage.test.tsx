import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { BAND_TEX, makeFixtureGp } from '../score/fixtures';
import CheckPage from './CheckPage';

const createSong = vi.hoisted(() => vi.fn());
const importScoreFile = vi.hoisted(() => vi.fn());
vi.mock('../data/songs', () => ({ createSong }));
vi.mock('../data/parts', () => ({ importScoreFile }));
vi.mock('../data/group', async (orig) => ({
  ...(await orig<typeof import('../data/group')>()),
  listInstruments: vi.fn().mockResolvedValue([
    { id: 'g', member_id: 'm', kind: 'guitar', label: 'Гитара', string_count: 6, low_tuning: [60, 55, 51, 46, 41, 36], high_tuning: [64, 59, 55, 50, 45, 40] },
    { id: 'b', member_id: 'm', kind: 'bass', label: 'Бас', string_count: 4, low_tuning: [41, 36, 31, 26], high_tuning: [43, 38, 33, 28] },
  ]),
}));

const renderPage = () => render(<MemoryRouter><CheckPage /></MemoryRouter>);

test('Songsterr link plus tunings read off the page gives a verdict and saves the song', async () => {
  createSong.mockResolvedValue({ id: 'new-song' });
  renderPage();
  await userEvent.type(screen.getByLabelText('Ссылка на Songsterr'), 'https://www.songsterr.com/a/wsa/metallica-enter-sandman-tab-s19');
  await userEvent.selectOptions(await screen.findByLabelText('Гитара: строй в песне'), 'B std');
  await userEvent.selectOptions(screen.getByLabelText('Бас: строй в песне'), 'D std');
  expect(await screen.findByText('⬆️ Поднять на 1 полутон → C std')).toBeInTheDocument();
  expect(screen.getByLabelText('Название')).toHaveValue('Metallica Enter Sandman');
  await userEvent.click(screen.getByRole('button', { name: 'Сохранить в библиотеку' }));
  expect(createSong).toHaveBeenCalledWith(expect.objectContaining({
    title: 'Metallica Enter Sandman', songsterr_url: 'https://www.songsterr.com/a/wsa/metallica-enter-sandman-tab-s19', status: 'proposed', shift: 1,
  }));
});

test('a Guitar Pro file gives a verdict and saving imports its parts', async () => {
  createSong.mockResolvedValue({ id: 'new-song' });
  importScoreFile.mockResolvedValue([]);
  renderPage();
  await userEvent.click(screen.getByRole('tab', { name: 'Файл' }));
  const file = new File([makeFixtureGp(BAND_TEX) as BlobPart], 'song.gp');
  await userEvent.upload(screen.getByLabelText('Файл Guitar Pro или MusicXML'), file);
  expect(await screen.findByText('✅ Подходит: песня в D std, это в ваших пределах')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Сохранить в библиотеку' }));
  await waitFor(() => expect(importScoreFile).toHaveBeenCalledWith('new-song', expect.any(Uint8Array), 'file', expect.any(Array), 'song.gp'));
  expect(createSong).toHaveBeenCalledWith(expect.objectContaining({ title: 'Тест', artist: 'Excuse', bpm: 140, status: 'proposed' }));
});

test('a bad link is explained', async () => {
  renderPage();
  await userEvent.type(screen.getByLabelText('Ссылка на Songsterr'), 'https://example.com/x');
  expect(await screen.findByText('Ссылка не похожа на песню с Songsterr')).toBeInTheDocument();
});

test('a failed part import can be retried without creating a second song', async () => {
  createSong.mockClear(); importScoreFile.mockReset();
  createSong.mockResolvedValue({ id: 'new-song' });
  importScoreFile.mockImplementationOnce(async () => { throw new Error('Сеть пропала'); }).mockResolvedValueOnce([]);
  renderPage();
  await userEvent.click(screen.getByRole('tab', { name: 'Файл' }));
  await userEvent.upload(screen.getByLabelText('Файл Guitar Pro или MusicXML'), new File([makeFixtureGp(BAND_TEX) as BlobPart], 'song.gp'));
  await userEvent.click(await screen.findByRole('button', { name: 'Сохранить в библиотеку' }));
  expect(await screen.findByText('Сеть пропала')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Сохранить в библиотеку' }));
  await waitFor(() => expect(importScoreFile).toHaveBeenCalledTimes(2));
  expect(createSong).toHaveBeenCalledTimes(1);
});
