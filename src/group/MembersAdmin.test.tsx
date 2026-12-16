import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import MembersAdmin from './MembersAdmin';

const db = vi.hoisted(() => ({
  rows: [] as { id: string; display_name: string; role: string; active: boolean }[],
  update: vi.fn(),
}));
vi.mock('../data/supabase', () => ({
  appUrl: () => 'https://x/',
  supabase: {
    functions: { invoke: vi.fn() },
    from: () => ({
      select: () => ({ order: () => Promise.resolve({ data: db.rows }) }),
      update: (patch: unknown) => ({ eq: (_c: string, id: string) => { db.update(patch, id); return Promise.resolve({ error: null }); } }),
    }),
  },
}));

beforeEach(() => {
  db.update.mockClear();
  db.rows = [
    { id: 'me', display_name: 'Илья', role: 'admin', active: true },
    { id: 'u2', display_name: 'Свят', role: 'member', active: false },
  ];
});

test('lets an admin admit a member who has no access yet', async () => {
  render(<MembersAdmin selfId="me" />);
  await userEvent.click(await screen.findByRole('button', { name: 'Пустить в группу Свят' }));
  expect(db.update).toHaveBeenCalledWith({ active: true }, 'u2');
});

test('active members have no admit button', async () => {
  render(<MembersAdmin selfId="me" />);
  expect(await screen.findByText('Свят')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Пустить в группу Илья' })).toBeNull();
});
