import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

const data = vi.hoisted(() => ({
  members: [
    { id: 'me', display_name: '', role: 'member', active: true, created_at: '' },
    { id: 'other', display_name: 'Петя', role: 'member', active: true, created_at: '' },
  ],
  renameMember: vi.fn(async () => {}),
  instruments: [] as unknown[],
}));

vi.mock('../auth/AuthProvider', () => ({ useAuth: () => ({ profile: { id: 'me', role: 'member' } }) }));
vi.mock('../data/group', async (orig) => ({
  ...(await orig<typeof import('../data/group')>()),
  listMembers: async () => data.members,
  listInstruments: async () => data.instruments,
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

test('instrument card shows no kind label', async () => {
  data.instruments = [
    { id: 'd', member_id: 'other', kind: 'drums', label: 'Барабаны', string_count: 0, low_tuning: null, high_tuning: null },
    { id: 'g', member_id: 'other', kind: 'guitar', label: 'Ibanez', string_count: 6, low_tuning: null, high_tuning: null },
  ];
  render(<GroupPage />);
  await screen.findByText('Петя');
  expect(screen.getAllByText(/Барабаны/)).toHaveLength(1);
  expect(screen.queryByText(/Гитара/)).toBeNull();
  expect(screen.getByText('6 стр.')).toBeInTheDocument();
  data.instruments = [];
});
