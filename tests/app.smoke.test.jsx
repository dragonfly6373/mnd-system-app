import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import App from '../src/app/App.jsx';

test('renders the placeholder app', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: 'mnd-system-webapp' })).toBeTruthy();
});
