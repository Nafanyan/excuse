import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import EmailLinkPage from './EmailLinkPage';

const auth = vi.hoisted(() => ({ signInWithOtp: vi.fn(), resetPasswordForEmail: vi.fn() }));
vi.mock('../data/supabase', () => ({ supabase: { auth }, appUrl: () => 'http://localhost/excuse/' }));

async function register(error: unknown) {
  auth.signInWithOtp.mockResolvedValue({ error });
  render(<MemoryRouter><EmailLinkPage mode="register" /></MemoryRouter>);
  await userEvent.type(screen.getByLabelText('Почта'), 'b@test.ru');
  await userEvent.click(screen.getByRole('button', { name: 'Получить письмо' }));
}

test('sends a link that leads to choosing a password', async () => {
  await register(null);
  expect(auth.signInWithOtp).toHaveBeenCalledWith({ email: 'b@test.ru', options: { emailRedirectTo: 'http://localhost/excuse/' } });
  expect(await screen.findByRole('status')).toHaveTextContent('b@test.ru');
});

test.each([
  ['an email the admin did not add', { status: 500, code: 'unexpected_failure', message: 'Database error saving new user' }, /нет в списке участников/],
  ['the same refusal passed through as is', { status: 400, code: 'P0001', message: 'email_not_allowed' }, /нет в списке участников/],
  ['too many emails', { status: 429, code: 'over_email_send_rate_limit' }, /Слишком много писем/],
  ['mail that cannot be delivered', { status: 400, code: 'email_address_not_authorized' }, /Не удалось отправить письмо/],
])('explains %s', async (_name, error, text) => {
  await register(error);
  expect(await screen.findByRole('alert')).toHaveTextContent(text);
});

test('forgotten password sends a reset link', async () => {
  auth.resetPasswordForEmail.mockResolvedValue({ error: null });
  render(<MemoryRouter><EmailLinkPage mode="forgot" /></MemoryRouter>);
  await userEvent.type(screen.getByLabelText('Почта'), 'b@test.ru');
  await userEvent.click(screen.getByRole('button', { name: 'Получить письмо' }));
  expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('b@test.ru', { redirectTo: 'http://localhost/excuse/' });
  expect(await screen.findByRole('status')).toHaveTextContent('b@test.ru');
});
