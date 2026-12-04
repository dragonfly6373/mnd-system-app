// Administrative MFA reset (SYS-021) over the strict stub backend and the whole app, with the IAM cutover switch on.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, ok } from '@common/testing/stub-backend.js';
import { renderApp } from '../testing/render-app.jsx';

const RESET = 'POST /system/iam/identities/i-9/mfa-reset';
const STEP_UP = 'POST /auth/step-up/totp';
const STEP_UP_REQUIRED = () => fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required');
const noContent = () => new Response(null, { status: 204 });
const dialog = (name) => screen.findByRole('dialog', { name });

async function open(handlers = {}) {
  const rendered = renderApp({ path: '/security/mfa-reset', iamLive: true, handlers });
  await screen.findByRole('button', { name: 'Reset authenticator' });
  return rendered;
}
const askFor = async (id = 'i-9') => {
  fireEvent.change(screen.getByLabelText(/^Identity ID/), { target: { value: id } });
  fireEvent.click(screen.getByRole('button', { name: 'Reset authenticator' }));
  return dialog("Reset this person's authenticator?");
};

describe('MFA reset screen (SYS-021)', () => {
  beforeEach(() => vi.stubEnv('VITE_IAM_ROUTES_LIVE', 'true'));
  afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

  it('is stubbed (no screen, no request) while the IAM routes are not live', async () => {
    vi.stubEnv('VITE_IAM_ROUTES_LIVE', '');
    const { stub } = renderApp({ path: '/security/mfa-reset' });
    await screen.findByRole('heading', { level: 1, name: 'MFA reset' });
    expect(screen.queryByRole('button', { name: 'Reset authenticator' })).toBeNull();
    expect(stub.calls.filter((call) => call.includes('mfa-reset') && call.startsWith('POST'))).toEqual([]);
  });

  it('denies a person without the permission, with no reset request', async () => {
    const { stub } = renderApp({ path: '/security/mfa-reset', iamLive: true, me: { platformPermissions: ['platform.ui.defaults.manage'] } });
    expect(await screen.findByText("You don't have access to this page")).toBeTruthy();
    expect(stub.calls.filter((call) => call.startsWith('POST'))).toEqual([]);
  });

  it('refuses an empty id without a request, confirms naming the person, retries once with the proof for mfa-reset:<id>', async () => {
    const proofs = [];
    const stepUps = [];
    const { stub, container } = await open({
      [RESET]: (request) => { proofs.push(request.headers.get('X-Step-Up-Token')); return proofs.length === 1 ? STEP_UP_REQUIRED() : noContent(); },
      [STEP_UP]: async (request) => { stepUps.push(await request.json()); return ok({ stepUpToken: 'proof-1', action: 'PLATFORM_ROLE_CHANGE', targetRef: 'mfa-reset:i-9', method: 'TOTP', expiresAt: '2099-01-01T00:00:00Z' }); },
    });
    expect(await axeViolations(container)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Reset authenticator' }));
    expect(await screen.findByText('Enter the identity ID of the person.')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();

    const confirm = await askFor(' i-9 ');
    expect(within(confirm).getByText(/identity "i-9"/)).toBeTruthy();
    expect(proofs).toEqual([]);
    fireEvent.click(within(confirm).getByRole('button', { name: 'Reset authenticator' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Use authenticator app' }));
    fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByText('Multi-factor authentication reset')).toBeTruthy();
    expect(proofs).toEqual([null, 'proof-1']);
    expect(stepUps).toEqual([expect.objectContaining({ action: 'PLATFORM_ROLE_CHANGE', targetRef: 'mfa-reset:i-9' })]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByLabelText(/^Identity ID/).value).toBe('');
    expect(stub.unexpected).toEqual([]);
  });

  it.each([
    [409, 'CONFLICT', /this is your own identity.*or the person has no authenticator/],
    [404, 'NOT_FOUND', /No identity has this ID/],
    [403, 'FORBIDDEN', /do not have permission to reset/],
  ])('explains a %i and leaves the id in place', async (status, code, text) => {
    await open({ [RESET]: fail(status, code, 'refused') });
    const confirm = await askFor();
    fireEvent.click(within(confirm).getByRole('button', { name: 'Reset authenticator' }));
    expect(await screen.findByText(text)).toBeTruthy();
    expect(screen.getByLabelText(/^Identity ID/).value).toBe('i-9');
  });

  it('a cancelled verification changes nothing and says so', async () => {
    await open({ [RESET]: STEP_UP_REQUIRED() });
    fireEvent.click(within(await askFor()).getByRole('button', { name: 'Reset authenticator' }));
    await screen.findByRole('heading', { name: "Confirm it's you" });
    fireEvent.click(within(screen.getByRole('dialog', { name: "Confirm it's you" })).getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Verification was cancelled. Nothing was changed.')).toBeTruthy();
  });

  it('a second click while the request is pending sends one request', async () => {
    let count = 0;
    let release;
    await open({ [RESET]: () => { count += 1; return new Promise((resolve) => { release = () => resolve(noContent()); }); } });
    const button = within(await askFor()).getByRole('button', { name: 'Reset authenticator' });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(count).toBe(1));
    release();
    expect(await screen.findByText('Multi-factor authentication reset')).toBeTruthy();
    expect(count).toBe(1);
  });
});
