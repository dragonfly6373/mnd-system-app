// Step-up flow (SYS-010) over the strict stub backend: the shared HTTP client, the real provider and dialog.
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiClientProvider, useApiClient } from '@common/api/ApiClientProvider.jsx';
import { createHttpClient } from '@common/api/http-client.js';
import { NotificationProvider } from '@common/components/notifications/NotificationProvider.jsx';
import { createStubBackend, fail, ok } from '@common/testing/stub-backend.js';
import { StepUpAction, StepUpProvider, useStepUp } from '../index.js';

const LATER = '2099-01-01T00:00:00Z';
const proofOf = (token, method = 'TOTP') => ok({ stepUpToken: token, action: 'PLATFORM_ROLE_CHANGE', targetRef: 'role-1', method, expiresAt: LATER });
const STEP_UP_REQUIRED = () => fail(403, 'STEP_UP_REQUIRED', 'Step-up verification is required');

function GuardedSave() {
  const api = useApiClient();
  const { withStepUp } = useStepUp();
  const [result, setResult] = useState('');
  const save = async () => {
    try {
      await withStepUp((headers) => api.put('/system/demo', { name: 'x' }, { headers }), {
        action: StepUpAction.PLATFORM_ROLE_CHANGE,
        targetRef: 'role-1',
      });
      setResult('saved');
    } catch (error) {
      setResult(error.name === 'StepUpCancelledError' ? error.name : `failed:${error.status ?? error.name}`);
    }
  };
  return (
    <>
      <button type="button" onClick={save}>Save</button>
      <p>result: {result}</p>
    </>
  );
}

// The stub records only keys; this wrapper also records headers and JSON bodies of each request.
function recordingBackend(handlers) {
  const requests = [];
  const wrap = (key, response) => async (request) => {
    const text = await request.clone().text();
    requests.push({ key, headers: request.headers, body: text ? JSON.parse(text) : null });
    return response.clone();
  };
  const stub = createStubBackend(Object.fromEntries(Object.entries(handlers).map(([key, response]) => [key, wrap(key, response)])));
  return {
    fetchImpl: stub.fetchImpl,
    calls: requests,
    unexpected: stub.unexpected,
    on: (key, response) => stub.on(key, wrap(key, response)),
    last: (key) => requests.findLast((request) => request.key === key),
  };
}

function setup(handlers) {
  const stub = recordingBackend(handlers);
  const client = createHttpClient({ baseUrl: '/api', fetchImpl: stub.fetchImpl, createRequestId: () => 'r' });
  const queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <ApiClientProvider client={client}>
        <NotificationProvider>
          <StepUpProvider>
            <GuardedSave />
          </StepUpProvider>
        </NotificationProvider>
      </ApiClientProvider>
    </QueryClientProvider>,
  );
  return { stub, queryClient };
}

const dialogTitle = () => screen.findByRole('heading', { name: "Confirm it's you" });
const demoCalls = (stub) => stub.calls.filter((c) => c.key === 'PUT /system/demo');

afterEach(cleanup);

describe('step-up (ADR-029)', () => {
  it('a mutation that is not guarded never opens the dialog', async () => {
    const { stub } = setup({ 'PUT /system/demo': ok({}) });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('result: saved')).toBeTruthy();
    expect(demoCalls(stub)[0].headers.get('X-Step-Up-Token')).toBeNull();
  });

  it('403 STEP_UP_REQUIRED, an authenticator code, then the mutation is retried once with the proof', async () => {
    const { stub, queryClient } = setup({ 'PUT /system/demo': STEP_UP_REQUIRED() });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await dialogTitle();
    fireEvent.click(screen.getByRole('button', { name: 'Use authenticator app' }));
    fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
    stub.on('POST /auth/step-up/totp', proofOf('proof-1'));
    stub.on('PUT /system/demo', ok({}));
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));

    expect(await screen.findByText('result: saved')).toBeTruthy();
    expect(stub.last('POST /auth/step-up/totp').body).toEqual({ action: 'PLATFORM_ROLE_CHANGE', targetRef: 'role-1', code: '123456' });
    expect(demoCalls(stub)).toHaveLength(2);
    expect(demoCalls(stub)[1].headers.get('X-Step-Up-Token')).toBe('proof-1');

    // Neither the code nor the proof is kept after the dialog closes.
    expect(screen.queryByRole('heading', { name: "Confirm it's you" })).toBeNull();
    expect(document.body.innerHTML).not.toContain('123456');
    expect(document.body.innerHTML).not.toContain('proof-1');
    expect(queryClient.getQueryCache().getAll()).toEqual([]);
    expect(queryClient.getMutationCache().getAll()).toEqual([]);
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toMatch(/proof-1|123456/);
  });

  it('phone path: a wrong code is explained in the dialog; a new code can be requested', async () => {
    const { stub } = setup({ 'PUT /system/demo': STEP_UP_REQUIRED() });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await dialogTitle();
    stub.on('POST /auth/step-up', ok({ challengeId: 'su-1', maskedPhone: '*******678', expiresAt: LATER }));
    fireEvent.click(screen.getByRole('button', { name: 'Text me a code' }));
    expect(await screen.findByText(/sent to \*{7}678/)).toBeTruthy();
    expect(stub.last('POST /auth/step-up').body).toEqual({ action: 'PLATFORM_ROLE_CHANGE', targetRef: 'role-1' });
    stub.on('POST /auth/step-up/completion', fail(400, 'VALIDATION_ERROR', 'Invalid code'));
    fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '111111' } });
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/code is not correct/);
    expect(stub.last('POST /auth/step-up/completion').body).toEqual({ challengeId: 'su-1', code: '111111' });
    expect(screen.getByRole('button', { name: 'Send a new code' })).toBeTruthy();
  });

  it('phone path: the rate limit (429) names the limits', async () => {
    const { stub } = setup({ 'PUT /system/demo': STEP_UP_REQUIRED() });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await dialogTitle();
    stub.on('POST /auth/step-up', fail(429, 'RATE_LIMITED', 'Too many requests'));
    fireEvent.click(screen.getByRole('button', { name: 'Text me a code' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/2 per 5 minutes and 5 per day/);
  });

  it('cancel rejects with StepUpCancelledError and the mutation is not retried', async () => {
    const { stub } = setup({ 'PUT /system/demo': STEP_UP_REQUIRED() });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await dialogTitle();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('result: StepUpCancelledError')).toBeTruthy();
    expect(demoCalls(stub)).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy(); // the form stays usable
  });

  it('a second STEP_UP_REQUIRED after the retry is an error, not a loop', async () => {
    const { stub } = setup({ 'PUT /system/demo': STEP_UP_REQUIRED() });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await dialogTitle();
    fireEvent.click(screen.getByRole('button', { name: 'Use authenticator app' }));
    fireEvent.change(screen.getByLabelText('Verification code'), { target: { value: '123456' } });
    stub.on('POST /auth/step-up/totp', proofOf('proof-2'));
    fireEvent.click(screen.getByRole('button', { name: 'Verify' }));
    await waitFor(() => expect(screen.getByText('result: failed:403')).toBeTruthy());
    expect(demoCalls(stub)).toHaveLength(2);
    expect(screen.queryByRole('heading', { name: "Confirm it's you" })).toBeNull();
  });

  it('another failure of the mutation is not a step-up and does not open the dialog', async () => {
    setup({ 'PUT /system/demo': fail(409, 'DOMAIN_CONFLICT', 'Conflict') });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('result: failed:409')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: "Confirm it's you" })).toBeNull();
  });
});
