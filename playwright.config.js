import { defineConfig, devices } from '@playwright/test';

// Browser UI tests (e2e/). They run the dev build in Chromium and stub every /api/* call in the browser,
// so no backend is needed (stubs arrive with SYS-005). Unit tests stay in Vitest (`npm test`).
const PORT = 5299; // not Vite's default, so a running `npm run dev` is never reused
// A second dev server WITH an (entirely stubbed) OIDC issuer, for the redirect sign-in and the end-session specs
// (e2e/oidc-*.spec.js). The issuer host never resolves: the specs answer every request to it in the browser. This server
// also has the IAM cutover switch on (identity from /system/iam/me, the MFA setup screen on /api/auth/mfa/**).
const OIDC_PORT = 5298;
const OIDC_SPECS = '**/oidc-*.spec.js';

export default defineConfig({
  testDir: './e2e',
  testIgnore: 'live/**',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'off', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', testIgnore: ['live/**', OIDC_SPECS], use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', testIgnore: ['live/**', OIDC_SPECS], use: { ...devices['Pixel 7'] } },
    { name: 'oidc-desktop', testMatch: OIDC_SPECS, use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${OIDC_PORT}` } },
    { name: 'oidc-mobile', testMatch: OIDC_SPECS, use: { ...devices['Pixel 7'], baseURL: `http://localhost:${OIDC_PORT}` } },
  ],
  webServer: [
    {
      command: `npx vite --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: !process.env.CI,
      env: { VITE_API_BASE_URL: '/api' },
    },
    {
      command: `npx vite --port ${OIDC_PORT} --strictPort`,
      url: `http://localhost:${OIDC_PORT}`,
      reuseExistingServer: !process.env.CI,
      env: { VITE_API_BASE_URL: '/api', VITE_OIDC_ISSUER: 'https://iam.e2e.test', VITE_OIDC_CLIENT_ID: 'system-web', VITE_IAM_ROUTES_LIVE: 'true' },
    },
  ],
});
