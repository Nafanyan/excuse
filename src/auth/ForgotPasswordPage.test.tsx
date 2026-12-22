import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import ForgotPasswordPage from './ForgotPasswordPage';

const auth = vi.hoisted(() => ({ resetPasswordForEmail: vi.fn() }));
vi.mock('../data/supabase', () => ({ supabase: { auth }, appUrl: () => 'http://localhost/excuse/' }));

async function ask(error: unknown) {
  auth.resetPasswordForEmail.mockResolvedValue({ error });
  render(<MemoryRouter><ForgotPasswordPage /></MemoryRouter>);
  await userEvent.type(screen.getByLabelText('Почта'), 'b@test.ru');
  await userEvent.click(screen.getByRole('button', { name: 'Получить письмо' }));
}

test('sends a reset link', async () => {
  await ask(null);
  expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('b@test.ru', { redirectTo: 'http://localhost/excuse/' });
  expect(await screen.findByRole('status')).toHaveTextContent('b@test.ru');
});

test('when mail is not available, points to the admin', async () => {
  await ask({ status: 429 });
  expect(await screen.findByRole('alert')).toHaveTextContent(/Попросите админа/);
});
