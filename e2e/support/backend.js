// A fake backend inside the browser: every request to /api/* is answered here, never sent to a server.
// Bodies follow the backend envelope `{ data, meta, errors }`, like src/common/testing/stub-backend.js (Vitest).
// Strict: a call without an answer gets a 404 and fails the test with its method and path.
import { createRequire } from 'node:module';
import { test as base, expect } from '@playwright/test';
import { PLATFORM_PERMISSIONS } from '../../src/common/testing/platform-permissions.js';
import { createStubRouter } from './stub-router.js';

export { PLATFORM_PERMISSIONS };

/** GET /iam/me body. Without MFA the platform grant list is empty (RULES §3). */
export const meResponse = ({ platformPermissions = PLATFORM_PERMISSIONS, mfaEnabled = true } = {}) => ({
  authIdentityId: 'i1',
  userId: 'u1',
  email: 'staff@example.test',
  phoneVerified: true,
  mfaEnabled,
  platformPermissions: mfaEnabled ? platformPermissions : [],
  stores: [],
});

/** GET /system/dashboard/summary body with every section; override or drop a section through `sections`. */
export const dashboardSummaryResponse = (sections = {}) => ({
  generatedAt: "2026-12-04T08:00:00Z",
  workflows: { failed: 2, running: 5, oldestFailedAt: "2026-12-03T21:30:00Z" },
  notifications: { failedLast24h: 0, pendingOlderThan1h: 3 },
  search: { activeVersionStatus: "ACTIVE", lastSyncError: null, lastSyncAt: "2026-12-04T07:55:00Z" },
  ...sections,
});

const envelope = (status, data, errors = []) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify({ data, meta: null, errors }),
});
export const ok = (data) => envelope(200, data);
export const fail = (status, code, message, reason) => envelope(status, null, [reason ? { code, message, reason } : { code, message }]);
/** A list answer with the pagination `meta` the backend sends (`page` counts from 0). */
export const paged = (rows, total = rows.length, page = 0, limit = 20) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify({ data: rows, meta: { total, page, limit, cursor: null }, errors: [] }),
});

/** A plain-text answer (GET /health has no envelope). */
export const text = (body, status = 200) => ({ status, contentType: 'text/plain', body });

/** `backend.on('GET /iam/me', response)` sets the answer for "METHOD /path" (a value or a function of the request). */
async function installBackend(page) {
  const router = createStubRouter();
  // The footer chip reads GET /health on every signed-in page: it answers `ok` unless a spec overrides it, and `calls`
  // leaves it out so a spec lists the calls of the screen it tests (`allCalls` has everything).
  router.set('GET /health', text('ok'));
  // Only the API path: Vite serves source modules such as /src/common/api/*.js, which must load normally.
  await page.route((url) => /^\/api(\/|$)/.test(url.pathname), async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^\/api/, '');
    const handler = router.match(request.method(), path);
    if (!handler) return route.fulfill(fail(404, 'NOT_FOUND', `e2e stub: no answer for ${request.method()} ${path}`));
    return route.fulfill(typeof handler === 'function' ? await handler(request) : handler);
  });
  return {
    get calls() {
      return router.calls.filter((call) => call !== 'GET /health');
    },
    allCalls: router.calls,
    unexpected: router.unexpected,
    on(key, response) {
      router.set(key, response);
      return this;
    },
  };
}

const axeSource = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

/** Every request the page makes to a host other than its own origin (CDN, font host, analytics): must stay empty. */
function trackForeignRequests(page, baseURL) {
  const foreign = [];
  const origin = new URL(baseURL).origin;
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (!['http:', 'https:'].includes(url.protocol)) return; // data: and blob: stay in the page
    if (url.origin !== origin) foreign.push(`${request.method()} ${request.url()}`);
  });
  return foreign;
}

export const test = base.extend({
  backend: async ({ page }, use) => {
    const backend = await installBackend(page);
    await use(backend);
    expect(backend.unexpected, 'API calls the e2e stub did not answer').toEqual([]);
  },
  foreignRequests: async ({ page, baseURL }, use) => {
    const foreign = trackForeignRequests(page, baseURL);
    await use(foreign);
    expect(foreign, 'requests that left the origin').toEqual([]);
  },
});
export { expect };

/** Opens a main-navigation link, through the "Menu" toggle on phone width. Placeholder until the shell exists (SYS-009). */
export async function openNav(page, name) {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true }).click();
}

/** The page does not scroll sideways: nothing is wider than the viewport. */
export async function noSidewaysScroll(page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, 'sideways page scroll in px').toBeLessThanOrEqual(0);
}

/**
 * Runs axe-core in the real browser (unlike jsdom, it can check colour contrast). Returns the violations,
 * reduced to what a failure message needs.
 */
export async function axeViolations(page, { include } = {}) {
  // Colours are measured as rendered: wait until finite CSS transitions/animations have settled (a button that was just
  // enabled fades its background for --motion-duration; axe would read the mid-fade colour). Infinite ones (spinners) are ignored.
  await page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().endTime === Infinity));
  await page.addScriptTag({ path: axeSource });
  const violations = await page.evaluate(async (context) => {
    const result = await window.axe.run(context ?? document);
    return result.violations;
  }, include ? { include: [include] } : null);
  return violations.map((v) => ({ id: v.id, impact: v.impact, targets: v.nodes.map((n) => n.target.join(' ')) }));
}

const b64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** An unsigned JWT-shaped access token for the dev sign-in form (the stubbed backend does not verify it). */
export const devAccessToken = ({ sub = 'i1', ttlSeconds = 600 } = {}) =>
  `${b64url({ alg: 'none' })}.${b64url({ sub, exp: Math.floor(Date.now() / 1000) + ttlSeconds })}.sig`;

/**
 * Signs in through the dev-only access-token form (the e2e server is a dev build without an issuer). Open the page
 * you want to land on BEFORE calling this: the app returns there after sign-in. Never `page.goto` or `reload` after it
 * (the token lives in memory and a reload signs out).
 */
export async function signInWithDevToken(page) {
  const token = devAccessToken();
  await page.getByLabel('Access token').fill(token);
  await page.getByRole('button', { name: 'Sign in with token' }).click();
  return token;
}

/** Opens the account menu and signs out. */
export async function signOut(page) {
  await page.getByRole('button', { name: 'Account', exact: true }).click();
  const signOutButton = page.getByRole('button', { name: 'Sign out', exact: true });
  // The panel must be fully on screen at every width (phone: the run 3 popover opened off-screen to the left).
  const box = await signOutButton.boundingBox();
  const viewport = page.viewportSize();
  expect(box, 'Sign out button has a box').not.toBeNull();
  expect(box.x, 'Sign out inside the viewport (start)').toBeGreaterThanOrEqual(0);
  expect(box.x + box.width, 'Sign out inside the viewport (end)').toBeLessThanOrEqual(viewport.width);
  await noSidewaysScroll(page);
  await signOutButton.click();
}
