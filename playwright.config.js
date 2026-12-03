import { defineConfig, devices } from '@playwright/test';

// Browser UI tests (e2e/). They run the dev build in Chromium and stub every /api/* call in the browser,
// so no backend is needed (stubs arrive with SYS-005). Unit tests stay in Vitest (`npm test`).
const PORT = 5299; // not Vite's default, so a running `npm run dev` is never reused

export default defineConfig({
  testDir: './e2e',
  testIgnore: 'live/**',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'off', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    env: { VITE_API_BASE_URL: '/api' },
  },
});
