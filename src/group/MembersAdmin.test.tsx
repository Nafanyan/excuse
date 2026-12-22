import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import MembersAdmin from './MembersAdmin';

const db = vi.hoisted(() => ({
  rows: [] as { id: string; display_name: string; role: string; active: boolean }[],
  update: vi.fn(),
  pending: [] as { email: string; display_name: string }[],
  remove: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock('../data/supabase', () => ({
  appUrl: () => 'https://x/',
  supabase: {
    functions: { invoke: vi.fn() },
    rpc: db.rpc,
    from: (table: string) => ({
      select: () => ({ order: () => Promise.resolve({ data: table === 'allowed_emails' ? db.pending : db.rows }) }),
      delete: () => ({ eq: (_c: string, email: string) => { db.remove(email); return Promise.resolve({ error: null }); } }),
      update: (patch: unknown) => ({ eq: (_c: string, id: string) => { db.update(patch, id); return Promise.resolve({ error: null }); } }),
    }),
  },
}));

beforeEach(() => {
  db.update.mockClear();
  db.remove.mockClear();
  db.rpc.mockReset().mockResolvedValue({ data: 'added', error: null });
  db.pending = [];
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

test('adding a member allows their email to register', async () => {
  render(<MembersAdmin selfId="me" />);
  await userEvent.type(screen.getByLabelText('Почта'), 'petya@test.ru');
  await userEvent.click(screen.getByRole('button', { name: 'Добавить' }));
  expect(db.rpc).toHaveBeenCalledWith('add_member', { p_email: 'petya@test.ru', p_name: '' });
  expect(await screen.findByRole('status')).toHaveTextContent('https://x/#/register?email=petya%40test.ru');
});

test('an email that has not registered yet can be taken off the list', async () => {
  db.pending = [{ email: 'petya@test.ru', display_name: 'Петя' }];
  render(<MembersAdmin selfId="me" />);
  await userEvent.click(await screen.findByRole('button', { name: 'Отменить petya@test.ru' }));
  expect(db.remove).toHaveBeenCalledWith('petya@test.ru');
});

test('resetting a password shows a temporary one to pass on', async () => {
  db.rows[1].active = true;
  db.rpc.mockResolvedValue({ data: 'abc123temp', error: null });
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  render(<MembersAdmin selfId="me" />);
  await userEvent.click(await screen.findByRole('button', { name: 'Сбросить пароль Свят' }));
  expect(db.rpc).toHaveBeenCalledWith('reset_member_password', { p_user_id: 'u2' });
  expect(await screen.findByRole('status')).toHaveTextContent('abc123temp');
  expect(screen.queryByRole('button', { name: 'Сбросить пароль Илья' })).toBeNull();
});
