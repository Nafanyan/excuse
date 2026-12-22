import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import RegisterPage from './RegisterPage';

const m = vi.hoisted(() => ({ signUp: vi.fn(), saveInstrument: vi.fn() }));
vi.mock('../data/supabase', () => ({ supabase: { auth: { signUp: m.signUp } } }));
vi.mock('../data/group', () => ({ saveInstrument: m.saveInstrument }));

const ok = { data: { user: { id: 'u9' }, session: {} }, error: null };
beforeEach(() => { m.signUp.mockReset().mockResolvedValue(ok); m.saveInstrument.mockReset().mockResolvedValue({}); });

const open = (path = '/register') => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes><Route path="/register" element={<RegisterPage />} /><Route path="/songs" element={<p>Песни</p>} /></Routes>
  </MemoryRouter>,
);
async function fill() {
  await userEvent.type(screen.getByLabelText('Как вас зовут'), 'Петя');
  await userEvent.click(screen.getByLabelText('Бас'));
  await userEvent.click(screen.getByLabelText('Вокал'));
  await userEvent.type(screen.getByLabelText('Придумайте пароль'), 'longenough');
  await userEvent.click(screen.getByRole('button', { name: 'Зарегистрироваться' }));
}

test('one form creates the account with name and instruments and opens the app', async () => {
  open('/register?email=petya%40test.ru');
  expect(screen.getByLabelText('Почта')).toHaveValue('petya@test.ru');
  await fill();
  expect(await screen.findByText('Песни')).toBeInTheDocument();
  expect(m.signUp).toHaveBeenCalledWith({ email: 'petya@test.ru', password: 'longenough', options: { data: { display_name: 'Петя' } } });
  expect(m.saveInstrument.mock.calls.map(([i]) => [i.member_id, i.kind, i.label, i.string_count])).toEqual([['u9', 'bass', 'Бас', 4], ['u9', 'vocals', 'Вокал', 6]]);
});

test('an instrument that fails to save does not block entry', async () => {
  m.saveInstrument.mockRejectedValue(new Error('x'));
  open('/register?email=a%40b.ru');
  await fill();
  expect(await screen.findByText('Песни')).toBeInTheDocument();
});

test.each([
  ['an email the admin did not add', { message: 'Database error saving new user' }, /нет в списке участников/],
  ['the same refusal passed through as is', { message: 'email_not_allowed' }, /нет в списке участников/],
  ['an existing account', { code: 'user_already_exists', message: 'x' }, /уже есть аккаунт/],
  ['anything else', { message: 'x' }, /Не удалось зарегистрироваться/],
])('explains %s', async (_n, error, text) => {
  m.signUp.mockResolvedValue({ data: { user: null, session: null }, error });
  open('/register?email=a%40b.ru');
  await fill();
  expect(await screen.findByRole('alert')).toHaveTextContent(text);
  expect(m.saveInstrument).not.toHaveBeenCalled();
});
