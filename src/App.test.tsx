import { render, screen } from '@testing-library/react';
import App from './App';

test('renders login route at #/login', async () => {
  window.location.hash = '#/login';
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Вход' })).toBeInTheDocument();
});
