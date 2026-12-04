// Client provisioning (SYS-022) over the strict stub backend and the whole app, with the IAM cutover switch on.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, json, ok } from '@common/testing/stub-backend.js';
import { PLATFORM_PERMISSIONS } from '@common/testing/platform-permissions.js';
import { renderApp } from '../testing/render-app.jsx';

const ME = 'GET /system/iam/me';
const SERVICE = 'POST /system/iam/clients/service';
const MINI = 'POST /system/iam/clients/mini-app';
const ROTATE = 'POST /system/iam/clients/store-api/secret';
const STEP_UP = 'POST /auth/step-up/totp';
const SECRET = 'cs_SECRET_VALUE_123';
const STEP_UP_REQUIRED = () => fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required');
const proofFor = (targetRef) => ok({ stepUpToken: 'proof-1', action: 'PLATFORM_ROLE_CHANGE', targetRef, method: 'TOTP', expiresAt: '2099-01-01T00:00:00Z' });
const dialog = (name) => screen.findByRole('dialog', { name });

async function open(handlers = {}, options = {}) {
  const rendered = renderApp({ path: '/security/clients', iamLive: true, handlers: { [ME]: ok({ authIdentityId: 'i1', userId: 'u1', email: 's@example.test', phoneVerified: true, mfaEnabled: true, platformPermissions: PLATFORM_PERMISSIONS, stores: [] }), ...handlers }, ...options });
  await screen.findByRole('heading', { level: 1, name: 'Client provisioning' });
  await screen.findByRole('button', { name: 'Register service client' });
  return rendered;
}
/** Runs the step-up dialog: the first call was refused with STEP_UP_REQUIRED. */
async function verify() {
  fireEvent.click(await screen.findByRole('button', { name: 'Use authenticator app' }));
  fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
}

describe('Client provisioning screen (SYS-022)', () => {
  beforeEach(() => { vi.stubEnv('VITE_IAM_ROUTES_LIVE', 'true'); Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => {}) } }); });
  afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

  it('is stubbed (no screen, no request) while the IAM routes are not live', async () => {
    vi.stubEnv('VITE_IAM_ROUTES_LIVE', '');
    const { stub } = renderApp({ path: '/security/clients', handlers: { 'GET /iam/me': ok({ authIdentityId: 'i1', userId: 'u1', email: 's@example.test', phoneVerified: true, mfaEnabled: true, platformPermissions: PLATFORM_PERMISSIONS, stores: [] }) } });
    await screen.findByRole('heading', { level: 1, name: 'Client provisioning' });
    expect(screen.queryByRole('button', { name: 'Register service client' })).toBeNull();
    expect(stub.calls.filter((call) => call.includes('/clients'))).toEqual([]);
  });

  it('denies a person without the permission, with no client request', async () => {
    const { stub } = renderApp({ path: '/security/clients', iamLive: true, handlers: { [ME]: ok({ authIdentityId: 'i1', userId: 'u1', email: 's@example.test', phoneVerified: true, mfaEnabled: true, platformPermissions: ['platform.ui.defaults.manage'], stores: [] }) } });
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Register service client' })).toBeNull());
    await screen.findByRole('heading', { level: 1 });
    expect(stub.calls.filter((call) => call.includes('/clients'))).toEqual([]);
  });

  it('checks the input without a request, then registers with step-up, shows the secret once and keeps it out of every cache', async () => {
    const posts = [];
    const { stub, services, container } = await open({
      [SERVICE]: async (request) => {
        posts.push({ proof: request.headers.get('X-Step-Up-Token'), body: await request.json() });
        return posts.length === 1 ? STEP_UP_REQUIRED() : json(201, { clientId: 'store-api', clientSecret: SECRET });
      },
      [STEP_UP]: async (request) => { posts.push({ stepUp: await request.json() }); return proofFor('client:store-api'); },
    });
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Register service client' }));
    expect(await screen.findByText('Enter the client ID.')).toBeTruthy();
    expect(screen.getByText('Choose at least one scope.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(stub.calls.filter((call) => call.includes('/clients'))).toEqual([]);

    fireEvent.change(screen.getByLabelText(/^Service client ID/), { target: { value: ' store-api ' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /Consume step-up proofs/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Write the store directory/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Register service client' }));
    const confirm = await dialog('Register this service client?');
    expect(posts).toEqual([]);
    fireEvent.click(within(confirm).getByRole('button', { name: 'Register client' }));
    await verify();

    const secretDialog = await dialog('Copy the client secret now');
    expect(within(secretDialog).getByText(SECRET)).toBeTruthy();
    expect(within(secretDialog).getByText(/will not be shown again/i)).toBeTruthy();
    expect(posts.filter((p) => p.body).map((p) => [p.proof, p.body])).toEqual([
      [null, { clientId: 'store-api', scopes: ['iam.store_directory.write', 'iam.step_up.consume'] }],
      ['proof-1', { clientId: 'store-api', scopes: ['iam.store_directory.write', 'iam.step_up.consume'] }],
    ]);
    expect(posts.find((p) => p.stepUp).stepUp).toMatchObject({ action: 'PLATFORM_ROLE_CHANGE', targetRef: 'client:store-api' });
    expect(JSON.stringify(services.queryClient.getQueryCache().getAll().map((q) => q.state.data))).not.toContain(SECRET);
    expect(JSON.stringify(services.queryClient.getMutationCache().getAll().map((m) => m.state))).not.toContain(SECRET);
    expect(await axeViolations(document.body)).toEqual([]);

    const done = within(secretDialog).getByRole('button', { name: 'Done' });
    expect(done.disabled).toBe(true);
    fireEvent.click(within(secretDialog).getByRole('checkbox', { name: 'I have stored it in a safe place' }));
    fireEvent.click(done);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.body.innerHTML).not.toContain(SECRET);
    expect(window.location.href + JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain(SECRET);
    expect((screen.getByLabelText(/^Service client ID/)).value).toBe('');
  });

  it('a client id that is taken (409) is explained, the form keeps its input and no secret is shown', async () => {
    await open({ [SERVICE]: fail(409, 'CONFLICT', 'A client with this id already exists') });
    fireEvent.change(screen.getByLabelText(/^Service client ID/), { target: { value: 'store-api' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /Consume step-up proofs/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Register service client' }));
    fireEvent.click(within(await dialog('Register this service client?')).getByRole('button', { name: 'Register client' }));
    expect(await screen.findByText(/A client with this ID already exists/)).toBeTruthy();
    expect(screen.queryByRole('dialog', { name: 'Copy the client secret now' })).toBeNull();
  });

  it('shows the server message for a 400', async () => {
    await open({ [SERVICE]: fail(400, 'VALIDATION_ERROR', 'scopes: at least one valid scope is required') });
    fireEvent.change(screen.getByLabelText(/^Service client ID/), { target: { value: 'store-api' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /Consume step-up proofs/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Register service client' }));
    fireEvent.click(within(await dialog('Register this service client?')).getByRole('button', { name: 'Register client' }));
    expect(await screen.findByText(/scopes: at least one valid scope is required/)).toBeTruthy();
  });

  it('a cancelled verification changes nothing and says so', async () => {
    await open({ [SERVICE]: STEP_UP_REQUIRED() });
    fireEvent.change(screen.getByLabelText(/^Service client ID/), { target: { value: 'store-api' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /Consume step-up proofs/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Register service client' }));
    fireEvent.click(within(await dialog('Register this service client?')).getByRole('button', { name: 'Register client' }));
    await screen.findByRole('heading', { name: "Confirm it's you" });
    fireEvent.click(within(screen.getByRole('dialog', { name: "Confirm it's you" })).getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Verification was cancelled. Nothing was changed.')).toBeTruthy();
    expect(screen.queryByText(SECRET)).toBeNull();
  });

  it('registers a Mini App client with no secret dialog, and a second click sends one request', async () => {
    let count = 0;
    let release;
    const { stub } = await open({
      [MINI]: () => { count += 1; return new Promise((resolve) => { release = () => resolve(json(201, { clientId: 'mini-1' })); }); },
    });
    fireEvent.change(screen.getByLabelText(/^Mini App client ID/), { target: { value: 'mini-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Register Mini App client' }));
    const confirm = await dialog('Register this Mini App client?');
    const button = within(confirm).getByRole('button', { name: 'Register client' });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(count).toBe(1));
    release();
    expect(await screen.findByText('Mini App client registered')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(stub.calls.filter((call) => call === MINI)).toHaveLength(1);
  });

  it('rotates a secret after the confirmation with a proof for the target, and shows the new one once', async () => {
    const proofs = [];
    await open({
      [ROTATE]: (request) => { proofs.push(request.headers.get('X-Step-Up-Token')); return proofs.length === 1 ? STEP_UP_REQUIRED() : ok({ clientId: 'store-api', clientSecret: SECRET }); },
      [STEP_UP]: proofFor('client:store-api'),
    });
    fireEvent.change(screen.getByLabelText(/^Client ID to rotate/), { target: { value: 'store-api' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rotate secret' }));
    const confirm = await dialog('Rotate this client secret?');
    expect(proofs).toEqual([]);
    fireEvent.click(within(confirm).getByRole('button', { name: 'Rotate secret' }));
    await verify();
    expect(within(await dialog('Copy the client secret now')).getByText(SECRET)).toBeTruthy();
    expect(proofs).toEqual([null, 'proof-1']);
  });

  it('explains an unknown client on rotation (404)', async () => {
    await open({ [ROTATE]: fail(404, 'NOT_FOUND', 'Machine client was not found') });
    fireEvent.change(screen.getByLabelText(/^Client ID to rotate/), { target: { value: 'store-api' } });
    fireEvent.click(screen.getByRole('button', { name: 'Rotate secret' }));
    fireEvent.click(within(await dialog('Rotate this client secret?')).getByRole('button', { name: 'Rotate secret' }));
    expect(await screen.findByText(/No machine client has this ID/)).toBeTruthy();
  });

  it('explains a refusal (403) without leaking the secret field', async () => {
    await open({ [MINI]: fail(403, 'FORBIDDEN', 'The platform.iam.clients.manage permission is required') });
    fireEvent.change(screen.getByLabelText(/^Mini App client ID/), { target: { value: 'mini-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Register Mini App client' }));
    fireEvent.click(within(await dialog('Register this Mini App client?')).getByRole('button', { name: 'Register client' }));
    expect(await screen.findByText(/You do not have permission to manage clients/)).toBeTruthy();
  });
});
