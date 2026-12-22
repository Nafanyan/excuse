import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { captureEmailLink } from './emailLink';
import RequireAuth from './RequireAuth';
import SetPasswordPage from './SetPasswordPage';

const auth = vi.hoisted(() => ({ updateUser: vi.fn(), meta: {} as Record<string, unknown> }));
vi.mock('../data/supabase', () => ({ supabase: { auth } }));
vi.mock('./AuthProvider', () => ({ useAuth: () => ({ user: { id: 'u1', user_metadata: auth.meta }, loading: false }) }));

const open = () => render(
  <MemoryRouter initialEntries={['/songs']}>
    <Routes>
      <Route path="/songs" element={<RequireAuth><p>Песни</p></RequireAuth>} />
      <Route path="/set-password" element={<RequireAuth><SetPasswordPage /></RequireAuth>} />
    </Routes>
  </MemoryRouter>,
);
async function fill(a: string, b: string) {
  await userEvent.type(screen.getByLabelText('Новый пароль'), a);
  await userEvent.type(screen.getByLabelText('Повторите пароль'), b);
  await userEvent.click(screen.getByRole('button', { name: 'Сохранить' }));
}

beforeEach(() => { localStorage.clear(); auth.meta = {}; auth.updateUser.mockReset().mockResolvedValue({ error: null }); });

test('after an email link no page opens until a password is chosen', async () => {
  captureEmailLink('#access_token=x&type=invite');
  open();
  expect(screen.queryByText('Песни')).toBeNull();
  await fill('longenough', 'longenough');
  expect(auth.updateUser).toHaveBeenCalledWith({ password: 'longenough', data: { temp_password: false } });
  expect(await screen.findByText('Песни')).toBeInTheDocument();
});

test('different passwords are not saved', async () => {
  captureEmailLink('#access_token=x&type=recovery');
  open();
  await fill('longenough', 'longenouhg');
  expect(auth.updateUser).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent('Пароли не совпадают');
});

test('without an email link pages open as usual', () => {
  open();
  expect(screen.getByText('Песни')).toBeInTheDocument();
});

test('a temporary password from the admin must be replaced', () => {
  auth.meta = { temp_password: true };
  open();
  expect(screen.queryByText('Песни')).toBeNull();
  expect(screen.getByRole('heading', { name: 'Придумайте пароль' })).toBeInTheDocument();
});
