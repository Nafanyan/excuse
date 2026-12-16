import { render, screen } from '@testing-library/react';
import App from './App';

test('renders login route at #/login', () => {
  window.location.hash = '#/login';
  render(<App />);
  expect(screen.getByRole('heading', { name: 'Вход' })).toBeInTheDocument();
});
