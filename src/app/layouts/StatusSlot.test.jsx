import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { axeViolations } from '@common/testing/a11y.js';
import { text } from '@common/testing/stub-backend.js';
import { renderApp } from '../testing/render-app.jsx';

const footer = () => screen.findByRole('contentinfo', { name: 'Application status' });

describe('footer service status chip (SYS-017)', () => {
  afterEach(cleanup);

  it('says the service is reachable when GET /health answers ok, reads it once without a bearer token, and is accessible', async () => {
    const seen = [];
    const { stub, container } = renderApp({ handlers: { 'GET /health': (request) => { seen.push(request.headers.get('Authorization')); return text('ok\n'); } } });
    expect(await within(await footer()).findByText('Service reachable')).toBeTruthy();
    expect(seen).toEqual([null]);
    expect(stub.allCalls.filter((call) => call === 'GET /health')).toHaveLength(1);
    expect(await axeViolations(container)).toEqual([]);
  });

  it('says the service is not responding for a 503, in words and not only colour', async () => {
    renderApp({ handlers: { 'GET /health': text('unhealthy', 503) } });
    expect(await within(await footer()).findByText('Service not responding')).toBeTruthy();
  });

  it('says it for a lost connection as well, and treats an unexpected body as not responding', async () => {
    renderApp({ handlers: { 'GET /health': () => { throw new TypeError('Failed to fetch'); } } });
    expect(await within(await footer()).findByText('Service not responding')).toBeTruthy();
    cleanup();
    renderApp({ handlers: { 'GET /health': text('maintenance') } });
    expect(await within(await footer()).findByText('Service not responding')).toBeTruthy();
  });
});
