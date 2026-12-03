import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { createStubBackend } from '../src/common/testing/stub-backend.js';
import App from '../src/app/App.jsx';
import { createAppServices } from '../src/app/services.js';

test('renders the sign-in page for an anonymous visitor and calls no API', async () => {
  const stub = createStubBackend({});
  const tokenSource = { kind: 'redirect', isCallback: () => false, signOut: async () => {} };
  render(<App services={createAppServices({ env: { VITE_API_BASE_URL: '/api' }, fetchImpl: stub.fetchImpl, tokenSource })} />);
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  expect(stub.calls).toEqual([]);
});
