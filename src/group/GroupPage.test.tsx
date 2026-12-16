import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

const data = vi.hoisted(() => ({
  members: [
    { id: 'me', display_name: '', role: 'member', active: true, created_at: '' },
    { id: 'other', display_name: 'Петя', role: 'member', active: true, created_at: '' },
  ],
  renameMember: vi.fn(async () => {}),
}));

vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ profile: { id: 'me', role: 'member' } }) }));
vi.mock('../data/group', async (orig) => ({
  ...(await orig<typeof import('../data/group')>()),
  listMembers: async () => data.members,
  listInstruments: async () => [],
  renameMember: data.renameMember,
}));

import GroupPage from './GroupPage';

test('member renames themselves from their own card', async () => {
  render(<GroupPage />);
  await screen.findByText('Без имени');
  expect(screen.getAllByRole('button', { name: 'Изменить имя' })).toHaveLength(1);

  await userEvent.click(screen.getByRole('button', { name: 'Изменить имя' }));
  await userEvent.type(screen.getByLabelText('Имя'), '  Илья ');
  await userEvent.click(screen.getByRole('button', { name: 'Сохранить имя' }));

  expect(data.renameMember).toHaveBeenCalledWith('me', 'Илья');
});

test('empty name is not saved', async () => {
  data.renameMember.mockClear();
  render(<GroupPage />);
  await userEvent.click(await screen.findByRole('button', { name: 'Изменить имя' }));
  await userEvent.click(screen.getByRole('button', { name: 'Сохранить имя' }));

  expect(data.renameMember).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent('Укажите имя');
});
