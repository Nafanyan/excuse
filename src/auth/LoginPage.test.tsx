import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import LoginPage from './LoginPage';

const auth = vi.hoisted(() => ({
  signInWithPassword: vi.fn(),
  signInWithOAuth: vi.fn(),
}));
vi.mock('../data/supabase', () => ({ supabase: { auth }, appUrl: () => 'http://localhost/excuse/' }));

const renderPage = () => render(<MemoryRouter><LoginPage /></MemoryRouter>);

test('signs in with email and password', async () => {
  auth.signInWithPassword.mockResolvedValue({ data: {}, error: null });
  renderPage();
  await userEvent.type(screen.getByLabelText('Почта'), 'b@test.ru');
  await userEvent.type(screen.getByLabelText('Пароль'), 'secret123');
  await userEvent.click(screen.getByRole('button', { name: 'Войти' }));
  expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'b@test.ru', password: 'secret123' });
});

test('shows an error for wrong credentials', async () => {
  auth.signInWithPassword.mockResolvedValue({ data: {}, error: { message: 'Invalid login credentials' } });
  renderPage();
  await userEvent.type(screen.getByLabelText('Почта'), 'b@test.ru');
  await userEvent.type(screen.getByLabelText('Пароль'), 'nope');
  await userEvent.click(screen.getByRole('button', { name: 'Войти' }));
  expect(await screen.findByText('Неверная почта или пароль')).toBeInTheDocument();
});

test('signs in with Google', async () => {
  auth.signInWithOAuth.mockResolvedValue({ data: {}, error: null });
  renderPage();
  await userEvent.click(screen.getByRole('button', { name: 'Войти через Google' }));
  expect(auth.signInWithOAuth).toHaveBeenCalledWith(expect.objectContaining({ provider: 'google' }));
});
