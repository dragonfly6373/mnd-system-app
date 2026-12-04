// Event outbox operations (SYS-018) at desktop and phone width: list, filter, requeue a dead event, the 409
// "already handled" path and the person without a workflows permission. Open the page before signing in; never goto or
// reload afterwards. The backend is a strict stub: the list answer depends on the query it receives.
import { axeViolations, expect, fail, meResponse, noSidewaysScroll, ok, paged, signInWithDevToken, test } from './support/backend.js';

const event = (over = {}) => ({
  id: 'e-1', eventType: 'order.placed', payloadVersion: 1, aggregateType: 'Order', aggregateId: 'o-9', state: 'dead', attempts: 8,
  nextAttemptAt: null, lastError: 'ConnectException: <b>refused</b>', createdAt: '2026-12-03T10:00:00Z', processedAt: null, ...over,
});
const PROCESSED = event({ id: 'e-2', eventType: 'invoice.issued', state: 'processed', attempts: 1, lastError: null, processedAt: '2026-12-03T10:01:00Z' });
const noContent = { status: 204, contentType: 'application/json', body: '' };

async function insideViewport(page, locator, what) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  const viewport = page.viewportSize();
  expect(box, `${what} has a box`).not.toBeNull();
  expect(box.x >= 0 && box.x + box.width <= viewport.width, `${what} is inside the viewport horizontally`).toBe(true);
  expect(box.y >= 0 && box.y + box.height <= viewport.height, `${what} is inside the viewport vertically`).toBe(true);
}

/** The list stub: filters by the `state` and `type` it receives and records every query string. */
function listStub(backend, store) {
  backend.on('GET /system/events', (request) => {
    const url = new URL(request.url());
    store.queries.push(url.search);
    const state = url.searchParams.get('state');
    const type = url.searchParams.get('type');
    const rows = store.rows.filter((row) => (!state || row.state === state) && (!type || row.eventType === type));
    return paged(rows, rows.length, 0, 20);
  });
}

test('event outbox: list, filter, requeue a dead event', async ({ page, backend, foreignRequests }, testInfo) => {
  const store = { rows: [event(), PROCESSED], queries: [] };
  const requeues = [];
  backend.on('GET /iam/me', ok(meResponse()));
  listStub(backend, store);
  backend.on('POST /system/events/e-1/requeue', () => {
    requeues.push('e-1');
    store.rows = [event({ state: 'pending', attempts: 0, lastError: null, nextAttemptAt: '2026-12-04T09:00:00Z' }), PROCESSED];
    return noContent;
  });
  await page.goto('/events');
  await signInWithDevToken(page);

  await expect(page.getByRole('heading', { level: 1, name: 'Event outbox', exact: true })).toBeVisible();
  const table = page.getByRole('table', { name: 'Outbox events, newest first', exact: true });
  await expect(table.getByText('invoice.issued', { exact: true })).toBeVisible();
  // The last error is plain text: the markup in it is shown, never interpreted.
  await expect(table.getByText('ConnectException: <b>refused</b>', { exact: true })).toBeVisible();
  await expect(table.locator('b')).toHaveCount(0);
  await expect(table.getByRole('button', { name: /^Requeue / })).toHaveCount(1);
  await noSidewaysScroll(page);
  expect(await axeViolations(page), 'axe on the event list').toEqual([]);
  await page.screenshot({ path: testInfo.outputPath('events-list.png'), fullPage: true });

  // Filter by state, then by type.
  await page.getByRole('combobox', { name: 'State', exact: true }).selectOption('processed');
  await expect(table.getByText('order.placed', { exact: true })).toHaveCount(0);
  await expect(table.getByText('invoice.issued', { exact: true })).toBeVisible();
  await page.getByRole('combobox', { name: 'State', exact: true }).selectOption('dead');
  await expect(table.getByText('order.placed', { exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'Event type', exact: true }).fill('order.placed');
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect.poll(() => store.queries.at(-1), { message: 'the filtered list is requested' }).toBe('?page=0&limit=20&state=dead&type=order.placed');
  await expect(page.getByText('Active filters:')).toBeVisible();

  // Requeue: a confirmation first, then the call, a toast and the reloaded list.
  const requeue = table.getByRole('button', { name: 'Requeue order.placed e-1', exact: true });
  await insideViewport(page, requeue, 'the requeue button');
  await requeue.click();
  const dialog = page.getByRole('dialog', { name: 'Requeue this event?', exact: true });
  expect(requeues, 'nothing is sent before the confirmation').toEqual([]);
  const confirm = dialog.getByRole('button', { name: 'Requeue event', exact: true });
  await insideViewport(page, confirm, 'the requeue confirm button');
  await confirm.click();
  await expect(page.getByText('Event requeued', { exact: true })).toBeVisible();
  await expect.poll(() => requeues, { message: 'the requeue is sent once' }).toEqual(['e-1']);
  await expect(dialog).toHaveCount(0);
  // The reloaded list has no dead event left under this filter.
  await expect(page.getByText('No events match these filters.')).toBeVisible();
  await noSidewaysScroll(page);
  expect(foreignRequests).toEqual([]);
});

test('event outbox: 409 means already handled, the list reloads', async ({ page, backend, foreignRequests }) => {
  const store = { rows: [event()], queries: [] };
  backend.on('GET /iam/me', ok(meResponse()));
  listStub(backend, store);
  backend.on('POST /system/events/e-1/requeue', () => {
    // Someone else requeued it first: it is pending now.
    store.rows = [event({ state: 'pending', attempts: 0, lastError: null })];
    return fail(409, 'DOMAIN_CONFLICT', 'eventNotDead: e-1');
  });
  await page.goto('/events');
  await signInWithDevToken(page);

  const requeue = page.getByRole('button', { name: 'Requeue order.placed e-1', exact: true });
  await insideViewport(page, requeue, 'the requeue button');
  await requeue.click();
  const confirm = page.getByRole('dialog', { name: 'Requeue this event?', exact: true }).getByRole('button', { name: 'Requeue event', exact: true });
  await insideViewport(page, confirm, 'the requeue confirm button');
  await confirm.click();
  await expect(page.getByText('Already handled', { exact: true })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Requeue / })).toHaveCount(0);
  await expect(page.getByRole('table', { name: 'Outbox events, newest first', exact: true }).getByText('Pending', { exact: true })).toBeVisible();
  await noSidewaysScroll(page);
  expect(foreignRequests).toEqual([]);
});

test('event outbox: reading without operate shows the list and no requeue button', async ({ page, backend, foreignRequests }) => {
  const store = { rows: [event()], queries: [] };
  backend.on('GET /iam/me', ok(meResponse({ platformPermissions: ['platform.workflows.read'] })));
  listStub(backend, store);
  await page.goto('/events');
  await signInWithDevToken(page);
  await expect(page.getByRole('table', { name: 'Outbox events, newest first', exact: true }).getByText('order.placed', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Requeue / })).toHaveCount(0);
  expect(foreignRequests).toEqual([]);
});

test('event outbox: a person without a workflows permission sees access denied and no request', async ({ page, backend, foreignRequests }) => {
  backend.on('GET /iam/me', ok(meResponse({ platformPermissions: ['platform.ui.defaults.manage'] })));
  await page.goto('/events');
  await signInWithDevToken(page);
  await expect(page.getByText("You don't have access to this page")).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  expect(backend.calls.filter((call) => call.includes('/system/events'))).toEqual([]);
  expect(foreignRequests).toEqual([]);
});
