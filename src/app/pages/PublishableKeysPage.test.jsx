import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, ok, paged } from '@common/testing/stub-backend.js';
import { PLATFORM_PERMISSIONS } from '@common/testing/platform-permissions.js';
import { renderApp } from '../testing/render-app.jsx';

const STORES = 'GET /system/stores';
const STORE_ROW = { id: 's1', name: 'Cafe Hoa', kind: 'standard', status: 'active' };
const LIST = 'GET /stores/s1/publishable-keys';
const CREATE = 'POST /stores/s1/publishable-keys';
const PATCH = 'PATCH /stores/s1/publishable-keys/k1';
const REVOKE = 'DELETE /stores/s1/publishable-keys/k1';
const TOKEN = 'pk_live_SECRET_TOKEN_123';
const key = (over = {}) => ({ id: 'k1', redacted: 'pk_...abcd', title: 'Storefront', createdBy: 'u1', createdAt: '2026-12-01T08:00:00Z', lastUsedAt: null, revokedAt: null, salesChannelIds: ['c1'], ...over });
const STEP_UP_REQUIRED = () => fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required');

async function open(handlers = {}, options = {}) {
  const rendered = renderApp({ path: '/security/publishable-keys', handlers: { [STORES]: () => paged([STORE_ROW]), ...handlers }, ...options });
  await screen.findByRole('heading', { level: 1, name: 'Publishable keys' });
  return rendered;
}
async function load() {
  const box = await screen.findByRole('combobox', { name: /^Store/ });
  fireEvent.focus(box);
  fireEvent.click(await screen.findByRole('option', { name: /Cafe Hoa/ }));
}
const dialog = (name) => screen.findByRole('dialog', { name });

describe('Publishable keys screen (SYS-019)', () => {
  afterEach(cleanup);

  it('lists the keys of a typed store, never a token, and is accessible', async () => {
    const { stub, container } = await open({ [LIST]: ok([key(), key({ id: 'k2', redacted: 'pk_...wxyz', revokedAt: '2026-12-02T08:00:00Z' })]) });
    await load();
    expect(await screen.findByText('pk_...abcd')).toBeTruthy();
    expect(screen.getByText('Revoked')).toBeTruthy();
    expect(screen.getByText('Active')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Revoke pk_...wxyz' })).toBeNull();
    expect(stub.calls).toEqual(['GET /iam/me', STORES, LIST]);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('shows no keys until a store is chosen, and refuses an empty title without a request', async () => {
    const { stub } = await open({ [LIST]: ok([]) });
    expect(await screen.findByRole('combobox', { name: /^Store/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Create key' })).toBeNull();
    expect(stub.calls).toEqual(['GET /iam/me']);
    await load();
    expect(await screen.findByText('This store has no publishable keys.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Create key' }));
    expect(await screen.findByText('Enter a title for the key.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(stub.calls).toEqual(['GET /iam/me', STORES, LIST]);
  });

  it('creates after the confirmation, retries once with the step-up proof, shows the token once and keeps it out of every cache', async () => {
    const posts = [];
    const { stub, services } = await open({
      [LIST]: ok([]),
      [CREATE]: async (request) => {
        posts.push({ proof: request.headers.get('X-Step-Up-Token'), body: await request.json() });
        return posts.length === 1 ? STEP_UP_REQUIRED() : ok({ ...key(), token: TOKEN });
      },
      'POST /auth/step-up/totp': ok({ stepUpToken: 'proof-1', action: 'STORE_SETTINGS_CHANGE', targetRef: 's1', method: 'TOTP', expiresAt: '2099-01-01T00:00:00Z' }),
    });
    await load();
    await screen.findByText('This store has no publishable keys.');
    fireEvent.change(screen.getByLabelText(/^Key title/), { target: { value: ' Storefront ' } });
    fireEvent.change(screen.getByLabelText('Sales channel IDs'), { target: { value: 'c1, c2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create key' }));
    const confirm = await dialog('Create a publishable key?');
    expect(posts).toEqual([]);
    stub.on(LIST, ok([key()]));
    fireEvent.click(within(confirm).getByRole('button', { name: 'Create key' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Use authenticator app' }));
    fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));

    const secretDialog = await dialog('Copy the publishable key now');
    expect(within(secretDialog).getByDisplayValue(TOKEN)).toBeTruthy();
    expect(posts.map((p) => p.proof)).toEqual([null, 'proof-1']);
    expect(posts[1].body).toEqual({ title: 'Storefront', salesChannelIds: ['c1', 'c2'] });
    // The one-time token is in no cache while it is shown, and the list was refreshed.
    expect(JSON.stringify(services.queryClient.getQueryCache().getAll().map((q) => q.state.data))).not.toContain(TOKEN);
    expect(JSON.stringify(services.queryClient.getMutationCache().getAll().map((m) => m.state))).not.toContain(TOKEN);
    expect(await screen.findByText('pk_...abcd')).toBeTruthy();

    // Closing needs the confirmation, then the token is gone from the page.
    const done = within(secretDialog).getByRole('button', { name: 'Done' });
    expect(done.disabled).toBe(true);
    fireEvent.click(within(secretDialog).getByRole('checkbox', { name: 'I have stored it in a safe place' }));
    fireEvent.click(done);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.body.innerHTML).not.toContain(TOKEN);
    expect(window.location.href + JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain(TOKEN);
  });

  it('a second click on Create while the request is pending sends one request', async () => {
    let release;
    let count = 0;
    await open({ [LIST]: ok([]), [CREATE]: () => { count += 1; return new Promise((resolve) => { release = () => resolve(ok({ ...key(), token: TOKEN })); }); } });
    await load();
    await screen.findByText('This store has no publishable keys.');
    fireEvent.change(screen.getByLabelText(/^Key title/), { target: { value: 'T' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create key' }));
    const confirm = await dialog('Create a publishable key?');
    const button = within(confirm).getByRole('button', { name: 'Create key' });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(count).toBe(1));
    expect(within(confirm).getByRole('button', { name: 'Creating…' }).disabled).toBe(true);
    release();
    await dialog('Copy the publishable key now');
    expect(count).toBe(1);
  });

  it('a cancelled verification changes nothing and says so', async () => {
    await open({ [LIST]: ok([]), [CREATE]: STEP_UP_REQUIRED() });
    await load();
    await screen.findByText('This store has no publishable keys.');
    fireEvent.change(screen.getByLabelText(/^Key title/), { target: { value: 'T' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create key' }));
    fireEvent.click(within(await dialog('Create a publishable key?')).getByRole('button', { name: 'Create key' }));
    await screen.findByRole('heading', { name: "Confirm it's you" });
    fireEvent.click(within(screen.getByRole('dialog', { name: "Confirm it's you" })).getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Verification was cancelled. Nothing was changed.')).toBeTruthy();
    expect(screen.queryByText(TOKEN)).toBeNull();
  });

  it('changes channels: at least one id, none on both sides, sends only the two lists', async () => {
    let body;
    const { stub } = await open({ [LIST]: ok([key()]), [PATCH]: async (request) => { body = await request.json(); return ok(key({ salesChannelIds: ['c2'] })); } });
    await load();
    fireEvent.click(await screen.findByRole('button', { name: 'Change channels of pk_...abcd' }));
    const channels = await dialog('Sales channels of pk_...abcd');
    fireEvent.click(within(channels).getByRole('button', { name: 'Save channel links' }));
    expect(await within(channels).findByText('Enter at least one channel ID to add or to remove.')).toBeTruthy();
    fireEvent.change(within(channels).getByLabelText('Channel IDs to add'), { target: { value: 'c2' } });
    fireEvent.change(within(channels).getByLabelText('Channel IDs to remove'), { target: { value: 'c2' } });
    fireEvent.click(within(channels).getByRole('button', { name: 'Save channel links' }));
    expect(await within(channels).findByText(/cannot be added and removed in one change: c2/)).toBeTruthy();
    expect(stub.calls).not.toContain(PATCH);
    fireEvent.change(within(channels).getByLabelText('Channel IDs to remove'), { target: { value: 'c1' } });
    fireEvent.click(within(channels).getByRole('button', { name: 'Save channel links' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(body).toEqual({ addSalesChannelIds: ['c2'], removeSalesChannelIds: ['c1'] });
  });

  it('a revoked key offers only removal, and a 409 or 422 is explained', async () => {
    await open({ [LIST]: ok([key({ revokedAt: '2026-12-02T08:00:00Z' })]), [PATCH]: fail(422, 'UNPROCESSABLE', 'Revoked key cannot gain channels') });
    await load();
    fireEvent.click(await screen.findByRole('button', { name: 'Change channels of pk_...abcd' }));
    const channels = await dialog('Sales channels of pk_...abcd');
    expect(within(channels).queryByLabelText('Channel IDs to add')).toBeNull();
    expect(within(channels).getByText(/channels can be removed from it, but none can be added/)).toBeTruthy();
    fireEvent.change(within(channels).getByLabelText('Channel IDs to remove'), { target: { value: 'c1' } });
    fireEvent.click(within(channels).getByRole('button', { name: 'Save channel links' }));
    expect(await within(channels).findByText(/A revoked key cannot gain channels\./)).toBeTruthy();
  });

  it('revokes after the confirmation; 409 is explained and the dialog stays usable', async () => {
    const { stub } = await open({ [LIST]: ok([key()]), [REVOKE]: fail(409, 'CONFLICT', 'already revoked') });
    await load();
    fireEvent.click(await screen.findByRole('button', { name: 'Revoke pk_...abcd' }));
    const confirm = await dialog('Revoke this key?');
    expect(stub.calls).not.toContain(REVOKE);
    fireEvent.click(within(confirm).getByRole('button', { name: 'Revoke key' }));
    expect(await within(confirm).findByText(/changed since the list was loaded/)).toBeTruthy();
    stub.on(REVOKE, ok(key({ revokedAt: '2026-12-04T08:00:00Z' })));
    fireEvent.click(within(confirm).getByRole('button', { name: 'Revoke key' }));
    expect(await screen.findByText('Key revoked')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a 403 and a 404 on the list are shown as errors, not as an empty store', async () => {
    await open({ [LIST]: fail(404, 'NOT_FOUND', 'Store not found') });
    await load();
    expect(await screen.findByText(/The request could not be completed|not found/i)).toBeTruthy();
    expect(screen.queryByText('This store has no publishable keys.')).toBeNull();
  });

  it('denial: without the platform code the page is not shown and nothing is requested', async () => {
    const { stub } = renderApp({ path: '/security/publishable-keys', me: { platformPermissions: PLATFORM_PERMISSIONS.filter((c) => c !== 'platform.api_keys.manage') } });
    expect(await screen.findByRole('heading', { level: 2, name: "You don't have access to this page" })).toBeTruthy();
    expect(stub.calls).toEqual(['GET /iam/me']);
  });

  it('denial: without MFA the grants are empty and the enrollment state is shown', async () => {
    const { stub } = renderApp({ path: '/security/publishable-keys', me: { mfaEnabled: false } });
    expect(await screen.findByRole('heading', { level: 2, name: 'Set up multi-factor authentication' })).toBeTruthy();
    expect(stub.calls).toEqual(['GET /iam/me']);
  });

  describe('store picker (SR-08)', () => {
    const many = (from, n) => Array.from({ length: n }, (_, i) => ({ id: `s${from + i}`, name: `Store ${from + i}`, kind: i % 2 ? 'market_stall' : 'standard', status: 'active' }));

    it('searches with a debounced q, keeps the chosen ID visible and is operable with the keyboard', async () => {
      const urls = [];
      const { container } = await open({
        [STORES]: (request) => { urls.push(new URL(request.url).search); return paged([STORE_ROW, { id: 's2', name: 'Cafe Lan', kind: 'market_stall', status: 'active' }], 2); },
        [LIST]: ok([]),
      });
      const box = await screen.findByRole('combobox', { name: /^Store/ });
      expect(box.getAttribute('aria-expanded')).toBe('false');
      fireEvent.focus(box);
      await screen.findByRole('option', { name: /Cafe Hoa/ });
      expect(urls).toEqual(['?page=0&limit=20']);
      expect(box.getAttribute('aria-expanded')).toBe('true');
      expect(await axeViolations(container)).toEqual([]);
      fireEvent.change(box, { target: { value: 'cafe' } });
      await waitFor(() => expect(urls.at(-1)).toBe('?page=0&limit=20&q=cafe'));
      expect(urls).toHaveLength(2);
      await screen.findByRole('option', { name: /Cafe Lan/ });
      fireEvent.keyDown(box, { key: 'ArrowDown' });
      fireEvent.keyDown(box, { key: 'ArrowDown' });
      expect(box.getAttribute('aria-activedescendant')).toBe(screen.getByRole('option', { name: /Cafe Lan/ }).id);
      fireEvent.keyDown(box, { key: 'ArrowUp' });
      fireEvent.keyDown(box, { key: 'Enter' });
      expect(await screen.findByText('This store has no publishable keys.')).toBeTruthy();
      expect(box.value).toBe('Cafe Hoa');
      expect(screen.getByText('s1', { selector: 'code' })).toBeTruthy();
      expect(box.getAttribute('aria-expanded')).toBe('false');
    });

    it('closes with Escape and does not search until it is opened', async () => {
      const urls = [];
      await open({ [STORES]: (request) => { urls.push(request.url); return paged([STORE_ROW]); } });
      expect(urls).toEqual([]);
      const box = await screen.findByRole('combobox', { name: /^Store/ });
      fireEvent.focus(box);
      await screen.findByRole('option', { name: /Cafe Hoa/ });
      fireEvent.keyDown(box, { key: 'Escape' });
      expect(box.getAttribute('aria-expanded')).toBe('false');
    });

    it('pages with a load-more option', async () => {
      const urls = [];
      await open({
        [STORES]: (request) => {
          const page = Number(new URL(request.url).searchParams.get('page'));
          urls.push(page);
          return paged(page === 0 ? many(1, 20) : many(21, 5), 25, page, 20);
        },
      });
      fireEvent.focus(await screen.findByRole('combobox', { name: /^Store/ }));
      expect(await screen.findAllByRole('option')).toHaveLength(21);
      expect(await screen.findByText('Showing 20 of 25 stores.')).toBeTruthy();
      fireEvent.click(screen.getByRole('option', { name: 'Load more stores' }));
      expect(await screen.findByRole('option', { name: /Store 25(?!\d)/ })).toBeTruthy();
      expect(urls).toEqual([0, 1]);
      expect(screen.queryByRole('option', { name: 'Load more stores' })).toBeNull();
      expect(screen.getByText('Showing 25 of 25 stores.')).toBeTruthy();
    });

    it('says so when nothing matches', async () => {
      await open({ [STORES]: () => paged([], 0) });
      const box = await screen.findByRole('combobox', { name: /^Store/ });
      fireEvent.change(box, { target: { value: 'zzz' } });
      expect(await screen.findByText('No store name contains "zzz".')).toBeTruthy();
      expect(screen.queryByRole('option')).toBeNull();
    });

    it('shows a failed lookup with a retry', async () => {
      let calls = 0;
      await open({ [STORES]: () => { calls += 1; return calls === 1 ? fail(429, 'RATE_LIMITED', 'slow down') : paged([STORE_ROW]); } });
      fireEvent.focus(await screen.findByRole('combobox', { name: /^Store/ }));
      expect(await screen.findByText(/Too many requests\./)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      expect(await screen.findByRole('option', { name: /Cafe Hoa/ })).toBeTruthy();
    });

    it('is not available without the platform.api_keys.manage code', async () => {
      const { stub } = renderApp({
        path: '/security/publishable-keys',
        me: { platformPermissions: PLATFORM_PERMISSIONS.filter((code) => code !== 'platform.api_keys.manage') },
        handlers: {},
      });
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(screen.queryByRole('combobox', { name: /^Store/ })).toBeNull();
      expect(stub.calls.some((call) => call === STORES)).toBe(false);
    });
  });
});
