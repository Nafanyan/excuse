import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { AuthProvider } from './AuthProvider';
import RequireAuth from './RequireAuth';

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: () => {} } } })),
  signOut: vi.fn(),
}));
vi.mock('../data/supabase', () => ({
  supabase: {
    auth,
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: null, error: { message: 'Failed to fetch' } }) }) }) }),
  },
}));

const renderApp = () => render(
  <AuthProvider>
    <MemoryRouter initialEntries={['/concert']}>
      <Routes>
        <Route path="/concert" element={<RequireAuth><p>Концерт</p></RequireAuth>} />
        <Route path="/login" element={<p>Вход</p>} />
      </Routes>
    </MemoryRouter>
  </AuthProvider>,
);

beforeEach(() => localStorage.clear());

test('offline with an expired token keeps the stored user signed in', async () => {
  // auth-js returns no session when the refresh fails without network
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  localStorage.setItem('sb-127-auth-token', JSON.stringify({ access_token: 'old', expires_at: 1, user: { id: 'u1', email: 'a@b' } }));
  renderApp();
  expect(await screen.findByText('Концерт')).toBeInTheDocument();
});

test('without a stored session the user goes to login', async () => {
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  renderApp();
  expect(await screen.findByText('Вход')).toBeInTheDocument();
});
