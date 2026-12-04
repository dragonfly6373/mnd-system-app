// Operator MFA setup (SYS-045, user decision 2026-12-04 (I1)) over the strict stub backend and the whole app.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { fail, json, ok } from '@common/testing/stub-backend.js';
// The encoder is mocked: the unit test checks what is handed to it and that the image is shown, not the matrix.
const toDataURL = vi.hoisted(() => vi.fn(async () => 'data:image/png;base64,QR'));
vi.mock('qrcode', () => ({ default: { toDataURL } }));
import { renderApp } from '../testing/render-app.jsx';

const ENROLL = 'POST /auth/mfa/enrollment';
const CONFIRM = 'POST /auth/mfa/enrollment/confirmation';
const ROTATE = 'POST /auth/mfa/recovery-codes/rotation';
const SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
const URI = `otpauth://totp/i1?secret=${SECRET}&issuer=MND`;
const CODES = ['aaaa-1111', 'bbbb-2222', 'cccc-3333'];
const enrollment = (over = {}) => ({ factorId: 'f1', secret: SECRET, otpauthUri: URI, expiresAt: '2099-01-01T00:10:00Z', ...over });
const wrong = () => fail(401, 'UNAUTHORIZED', 'MFA verification failed');

/** Handlers that also record the JSON body of each request, by key. */
function recorded(table) {
  const bodies = [];
  const handlers = Object.fromEntries(Object.entries(table).map(([key, response]) => [key, async (request) => {
    const text = await request.clone().text();
    bodies.push({ key, body: text ? JSON.parse(text) : null, auth: request.headers.get('Authorization') });
    return (typeof response === 'function' ? response() : response).clone();
  }]));
  return { handlers, bodies };
}

async function open({ me = { mfaEnabled: false }, table = {}, ...rest } = {}) {
  const rec = recorded(table);
  const rendered = renderApp({ path: '/enroll-mfa', me, handlers: rec.handlers, ...rest });
  await screen.findByRole('heading', { level: 1, name: 'Multi-factor authentication' });
  return { ...rendered, bodies: rec.bodies };
}
const start = async () => { fireEvent.click(await screen.findByRole('button', { name: 'Start setup' })); await screen.findByText('Add the account to your authenticator app'); };
const typeCode = (value) => fireEvent.change(screen.getByLabelText(/^Code from your authenticator app/), { target: { value } });
const confirmCode = (value = '123456') => { typeCode(value); fireEvent.click(screen.getByRole('button', { name: 'Confirm code' })); };

describe('MFA setup screen (SYS-045)', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_IAM_ROUTES_LIVE', 'true');
    Object.assign(navigator, { clipboard: { writeText: vi.fn(async () => {}) } });
  });
  afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

  it('keeps the guidance text, and calls nothing on /auth/mfa, while the IAM routes are not live', async () => {
    vi.stubEnv('VITE_IAM_ROUTES_LIVE', '');
    const { stub } = await open();
    expect(await screen.findByRole('heading', { level: 2, name: 'Set up multi-factor authentication' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start setup' })).toBeNull();
    expect(stub.calls.filter((call) => call.includes('/auth/mfa'))).toEqual([]);
  });

  it('runs the whole enrollment: setup key, code, recovery codes once, sign in again with the full sign-out', async () => {
    const { stub, bodies, services, tokenSource, container } = await open({ table: { [ENROLL]: json(201, enrollment()), [CONFIRM]: ok({ factorId: 'f1', codes: CODES }) } });
    await start();

    expect(screen.getByLabelText('Setup key').textContent).toBe('JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP');
    expect(screen.getByRole('link', { name: 'Open in authenticator app' }).getAttribute('href')).toBe(URI);
    const qr = await screen.findByRole('img', { name: 'QR code for the authenticator app setup' });
    expect(qr.getAttribute('src')).toBe('data:image/png;base64,QR');
    expect(toDataURL).toHaveBeenCalledWith(URI, expect.objectContaining({ errorCorrectionLevel: 'M' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy setup key' }));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith(SECRET));
    const input = screen.getByLabelText(/^Code from your authenticator app/);
    expect(input.getAttribute('autocomplete')).toBe('one-time-code');
    expect(input.getAttribute('inputmode')).toBe('numeric');
    expect(await axeViolations(container)).toEqual([]);

    typeCode('12345'); // five digits: not sent
    expect(screen.getByRole('button', { name: 'Confirm code' }).disabled).toBe(true);
    confirmCode('123456');

    expect(await screen.findByRole('heading', { level: 2, name: 'Save your recovery codes' })).toBeTruthy();
    for (const code of CODES) expect(screen.getByText(code)).toBeTruthy();
    expect(screen.queryByLabelText('Setup key')).toBeNull(); // the key is gone from the page once confirmed
    const next = screen.getByRole('button', { name: 'Continue' });
    expect(next.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Copy recovery codes' }));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenLastCalledWith(CODES.join('\n')));

    // client-side download only
    const create = vi.fn(() => 'blob:codes');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const clicked = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    fireEvent.click(screen.getByRole('button', { name: 'Download as .txt' }));
    expect(create).toHaveBeenCalledTimes(1);
    expect(await create.mock.calls[0][0].text()).toContain('aaaa-1111\nbbbb-2222\ncccc-3333');
    expect(clicked).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith('blob:codes');
    clicked.mockRestore();

    fireEvent.click(screen.getByRole('checkbox', { name: 'I have saved them' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Multi-factor authentication is on' })).toBeTruthy();
    expect(screen.queryByText('aaaa-1111')).toBeNull(); // the codes are dropped from the page
    expect(screen.getByText('Sign in again. Sign out of this app first, then sign in; you will be asked for your authenticator code.')).toBeTruthy();

    // requests: exact bodies, the person token, no retry
    expect(bodies.map((entry) => [entry.key, entry.body])).toEqual([[ENROLL, null], [CONFIRM, { factorId: 'f1', code: '123456' }]]);
    expect(bodies.every((entry) => entry.auth === 'Bearer AT-1')).toBe(true);
    // nothing secret in a cache, storage, the URL, or the mutation cache
    const dump = JSON.stringify([
      services.queryClient.getQueryCache().getAll().map((query) => query.state.data),
      services.queryClient.getMutationCache().getAll().map((mutation) => [mutation.state.data, mutation.state.variables]),
      { ...localStorage }, { ...sessionStorage }, location.href,
    ]);
    for (const secret of [SECRET, 'aaaa-1111', '123456']) expect(dump).not.toContain(secret);

    fireEvent.click(screen.getByRole('button', { name: 'Sign out and sign in again' }));
    await waitFor(() => expect(tokenSource.endSession).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeTruthy();
    expect(stub.unexpected).toEqual([]);
  });

  it('a wrong code: one request, an explanation, the code cleared, the session untouched, the key still shown', async () => {
    const { bodies, services } = await open({ table: { [ENROLL]: json(201, enrollment()), [CONFIRM]: wrong() } });
    await start();
    confirmCode('000000');
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('That code was not accepted')).toBeTruthy();
    expect(alert.textContent).not.toMatch(/attempts? (is|are) left/);
    expect(bodies.filter((entry) => entry.key === CONFIRM)).toHaveLength(1);
    expect(screen.getByLabelText(/^Code from your authenticator app/).value).toBe('');
    expect(screen.getByLabelText('Setup key')).toBeTruthy();
    expect(services.sessionStore.getSnapshot().status).toBe('authenticated');
  });

  it('shows the attempts left when the API says so, and the lock when none are left', async () => {
    const left = (n) => json(401, null, [{ code: 'UNAUTHORIZED', message: 'MFA verification failed', attemptsRemaining: n }]);
    await open({ table: { [ENROLL]: json(201, enrollment()), [CONFIRM]: left(1) } });
    await start();
    confirmCode();
    expect(await screen.findByText('1 attempt is left before the setup is locked for 15 minutes.')).toBeTruthy();
    cleanup();

    await open({ table: { [ENROLL]: json(201, enrollment()), [CONFIRM]: left(0) } });
    await start();
    confirmCode();
    expect(await screen.findByText('Too many attempts')).toBeTruthy();
    expect(screen.queryByLabelText(/^Code from your authenticator app/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Start again' })).toBeTruthy();
  });

  it('a 429 is the lock too', async () => {
    await open({ table: { [ENROLL]: json(201, enrollment()), [CONFIRM]: fail(429, 'RATE_LIMITED', 'slow down') } });
    await start();
    confirmCode();
    expect(await screen.findByText('Too many attempts')).toBeTruthy();
  });

  it('an expired setup (410) offers to start again and gets a new key', async () => {
    let enrolls = 0;
    const { bodies } = await open({ table: {
      [ENROLL]: () => json(201, enrollment(++enrolls === 1 ? {} : { factorId: 'f2', secret: 'NEWSECRETNEWSECR' })),
      [CONFIRM]: fail(410, 'GONE', 'MFA enrollment has expired'),
    } });
    await start();
    confirmCode();
    expect(await screen.findByText('This setup has expired')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start again' }));
    await waitFor(() => expect(screen.getByLabelText('Setup key').textContent).toBe('NEWS ECRE TNEW SECR'));
    expect(bodies.filter((entry) => entry.key === ENROLL)).toHaveLength(2);
    expect(screen.queryByText('This setup has expired')).toBeNull();
  });

  it('409 on start: explains that a factor is enabled and offers the sign-in again step, without the setup form', async () => {
    await open({ table: { [ENROLL]: fail(409, 'DOMAIN_CONFLICT', 'An MFA factor is already enabled') } });
    fireEvent.click(await screen.findByRole('button', { name: 'Start setup' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Multi-factor authentication is already enabled' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign out and sign in again' })).toBeTruthy();
    expect(screen.queryByLabelText(/^Code from your authenticator app/)).toBeNull();
  });

  it('409 on confirm (enabled elsewhere in the meantime) lands on the same state and drops the key', async () => {
    await open({ table: { [ENROLL]: json(201, enrollment()), [CONFIRM]: fail(409, 'DOMAIN_CONFLICT', 'already') } });
    await start();
    confirmCode();
    expect(await screen.findByRole('heading', { level: 2, name: 'Multi-factor authentication is already enabled' })).toBeTruthy();
    expect(screen.queryByLabelText('Setup key')).toBeNull();
  });

  it('a network error on start says nothing changed and can be retried; a server error shows the request reference', async () => {
    const { stub } = await open({ table: {} }); // ENROLL unanswered: the strict stub answers with a network failure
    fireEvent.click(await screen.findByRole('button', { name: 'Start setup' }));
    expect(await screen.findByText('The service could not be reached')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start setup' })).toBeTruthy();
    stub.unexpected.length = 0;
    stub.on(ENROLL, new Response(JSON.stringify({ data: null, meta: null, errors: [{ code: 'INTERNAL_ERROR', message: 'x' }] }), { status: 500, headers: { 'Content-Type': 'application/json', 'X-Request-Id': 'req-9' } }));
    fireEvent.click(screen.getByRole('button', { name: 'Start setup' }));
    expect(await screen.findByText(/Request reference: req-9\./)).toBeTruthy();
  });

  it('a 404 (gateway rule missing) says it is not available yet', async () => {
    await open({ table: { [ENROLL]: fail(404, 'NOT_FOUND', 'nope') } });
    fireEvent.click(await screen.findByRole('button', { name: 'Start setup' }));
    expect(await screen.findByText('Not available yet')).toBeTruthy();
  });

  it('starts only one enrollment on a double click', async () => {
    const { bodies } = await open({ table: { [ENROLL]: json(201, enrollment()) } });
    const button = await screen.findByRole('button', { name: 'Start setup' });
    fireEvent.click(button);
    fireEvent.click(button);
    await screen.findByText('Add the account to your authenticator app');
    expect(bodies.filter((entry) => entry.key === ENROLL)).toHaveLength(1);
  });

  it('refuses a non-otpauth URI as a link', async () => {
    await open({ table: { [ENROLL]: json(201, enrollment({ otpauthUri: 'javascript:alert(1)' })) } });
    await start();
    expect(screen.queryByRole('link', { name: 'Open in authenticator app' })).toBeNull();
    expect(screen.getByLabelText('Setup key')).toBeTruthy();
  });

  it('an identity with a factor sees the sign-in again step and the recovery-code rotation, behind a confirm', async () => {
    const { bodies, container } = await open({ me: { mfaEnabled: true, platformPermissions: [] }, table: { [ROTATE]: ok({ factorId: 'f1', codes: ['new-1', 'new-2'] }) } });
    expect(await screen.findByRole('heading', { level: 2, name: 'Multi-factor authentication is already enabled' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start setup' })).toBeNull();
    expect(await axeViolations(container)).toEqual([]);

    fireEvent.click(screen.getByRole('button', { name: 'Replace recovery codes' }));
    const dialog = await screen.findByRole('dialog', { name: 'Replace your recovery codes?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(bodies).toEqual([]); // cancelling sends nothing

    fireEvent.click(screen.getByRole('button', { name: 'Replace recovery codes' }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Replace your recovery codes?' })).getByRole('button', { name: 'Replace codes' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Your new recovery codes' })).toBeTruthy();
    expect(screen.getByText('new-1')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Done' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox', { name: 'I have saved them' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(await screen.findByRole('button', { name: 'Replace recovery codes' })).toBeTruthy();
    expect(screen.queryByText('new-1')).toBeNull();
    expect(bodies.map((entry) => entry.key)).toEqual([ROTATE]);
  });

  it('a rotation without a factor (401) explains it, and does not end the session', async () => {
    const { services } = await open({ me: { mfaEnabled: true, platformPermissions: [] }, table: { [ROTATE]: wrong() } });
    fireEvent.click(await screen.findByRole('button', { name: 'Replace recovery codes' }));
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Replace codes' }));
    expect(await screen.findByText('No factor to rotate')).toBeTruthy();
    expect(services.sessionStore.getSnapshot().status).toBe('authenticated');
  });

  it('asks before leaving a page that still shows unsaved recovery codes', async () => {
    await open({ table: { [ENROLL]: json(201, enrollment()), [CONFIRM]: ok({ factorId: 'f1', codes: CODES }) } });
    await start();
    confirmCode();
    await screen.findByText('aaaa-1111');
    fireEvent.click(screen.getByRole('link', { name: 'Platform home' }));
    expect(await screen.findByRole('dialog', { name: 'Leave without saving the recovery codes?' })).toBeTruthy();
  });

  it('says so when the identity cannot be loaded, and offers no setup', async () => {
    renderApp({ path: '/enroll-mfa', handlers: { 'GET /iam/me': fail(404, 'NOT_FOUND', 'x') } });
    expect(await screen.findByText(/Your access could not be loaded/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start setup' })).toBeNull();
  });
});
