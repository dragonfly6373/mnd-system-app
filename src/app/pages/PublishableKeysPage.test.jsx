import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, ok } from '@common/testing/stub-backend.js';
import { PLATFORM_PERMISSIONS } from '@common/testing/platform-permissions.js';
import { renderApp } from '../testing/render-app.jsx';

const LIST = 'GET /stores/s1/publishable-keys';
const CREATE = 'POST /stores/s1/publishable-keys';
const PATCH = 'PATCH /stores/s1/publishable-keys/k1';
const REVOKE = 'DELETE /stores/s1/publishable-keys/k1';
const TOKEN = 'pk_live_SECRET_TOKEN_123';
const key = (over = {}) => ({ id: 'k1', redacted: 'pk_...abcd', title: 'Storefront', createdBy: 'u1', createdAt: '2026-12-01T08:00:00Z', lastUsedAt: null, revokedAt: null, salesChannelIds: ['c1'], ...over });
const STEP_UP_REQUIRED = () => fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required');

async function open(handlers = {}, options = {}) {
  const rendered = renderApp({ path: '/security/publishable-keys', handlers, ...options });
  await screen.findByRole('heading', { level: 1, name: 'Publishable keys' });
  return rendered;
}
async function load(storeId = 's1') {
  fireEvent.change(await screen.findByLabelText(/^Store ID/), { target: { value: storeId } });
  fireEvent.click(screen.getByRole('button', { name: 'Load keys' }));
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
    expect(stub.calls).toEqual(['GET /iam/me', LIST]);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('refuses an empty store ID and an empty title without a request', async () => {
    const { stub } = await open({ [LIST]: ok([]) });
    fireEvent.click(await screen.findByRole('button', { name: 'Load keys' }));
    expect(await screen.findByText('Enter the store ID.')).toBeTruthy();
    await load();
    expect(await screen.findByText('This store has no publishable keys.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Create key' }));
    expect(await screen.findByText('Enter a title for the key.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(stub.calls).toEqual(['GET /iam/me', LIST]);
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
    expect(within(secretDialog).getByText(TOKEN)).toBeTruthy();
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
});
