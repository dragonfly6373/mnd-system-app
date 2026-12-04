// Shared HTTP transport over native fetch. Domain-neutral: feature endpoints live in features/<domain>/api/.
// Plain module: no React imports (enforced by eslint.config.js), so it is safe to call from anywhere.
import { ApiRequestError, ErrorKind, kindForStatus } from './api-error.js';

// Never send server-side secrets from the browser (data-and-api spec; backend ApiKeyService issues `sk_<id>_<secret>`).
const SECRET_BEARER = /^sk_/;
const FORBIDDEN_HEADERS = new Set(['x-secret-key', 'x-api-key']);

function buildUrl(baseUrl, path, query) {
  if (typeof path !== 'string' || !path.startsWith('/')) {
    throw new TypeError(`API path must start with "/": ${String(path)}`);
  }
  const url = `${baseUrl.replace(/\/+$/, '')}${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    for (const item of Array.isArray(value) ? value : [value]) params.append(key, String(item));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

async function readEnvelope(response) {
  if (!(response.headers.get('Content-Type') ?? '').includes('json')) return null;
  try {
    const body = await response.json();
    if (body && typeof body === 'object' && ('data' in body || Array.isArray(body.errors))) return body;
  } catch {
    // fall through: unreadable body
  }
  return null;
}

/**
 * @param {object} [options]
 * @param {string} [options.baseUrl]  Prefix for every path, e.g. "/api" (dev proxy) or an absolute gateway URL.
 * @param {() => (string|null|Promise<string|null>)} [options.getAccessToken]  In-memory user token; null when signed out.
 * @param {(error: ApiRequestError, context: { accessToken: string|null, retryable: boolean, retried: boolean }) => (boolean|void|Promise<boolean|void>)} [options.onUnauthorized]
 *   Callback for 401s, with the bearer token the request carried (the session flow owns what it means). If it
 *   resolves to `true` and `retryable`, the request is sent ONCE more with the then-current session token. A request
 *   is not `retryable` when it already is the retry, carries an explicit Authorization header (a challenge token) or an
 *   `X-Step-Up-Token` proof (single use): its 401 is thrown as is.
 * @param {(error: ApiRequestError, context: { method: string, path: string }) => void} [options.onForbidden]
 *   Plain callback for 403s, with the request's method and path (without base URL or query). The app uses it to
 *   refresh the caller's permissions, which may have changed (TASK-020).
 * @param {typeof fetch} [options.fetchImpl]
 * @param {() => string} [options.createRequestId]  Sent as `X-Request-Id`; the backend echoes it for log correlation.
 */
export function createHttpClient({
  baseUrl = '',
  getAccessToken = () => null,
  onUnauthorized,
  onForbidden,
  fetchImpl = (...args) => globalThis.fetch(...args),
  createRequestId = () => globalThis.crypto.randomUUID(),
} = {}) {
  /**
   * @returns {Promise<{ data: any, meta: { total: number, page: number, limit: number, cursor?: string } | null }>}
   * @throws {ApiRequestError} for every non-2xx response and network failure; rethrows aborts unchanged.
   */
  function request(method, path, options) {
    return attempt(method, path, options, false);
  }

  async function attempt(method, path, { query, body, headers, signal, binary = false, text = false, localUnauthorized = false } = {}, isRetry = false) {
    // Programming errors (bad path, secret credential) throw before the network `try`, so they are never
    // mislabelled as network failures (which the query layer would retry).
    const url = buildUrl(baseUrl, path, query);
    const requestHeaders = new Headers(headers);
    for (const name of requestHeaders.keys()) {
      if (FORBIDDEN_HEADERS.has(name)) throw new Error(`Refusing to send secret credential header "${name}" from the browser`);
    }
    // An explicit Authorization header (e.g. a short-lived MFA/device challenge token) wins over the session token.
    const explicitAuth = requestHeaders.get('Authorization');
    // `text` reads are for the public plain-text routes (GET /health): no credential is attached to them.
    const token = text ? null : explicitAuth ? explicitAuth.replace(/^Bearer\s+/i, '') : await getAccessToken();
    if (token) {
      if (SECRET_BEARER.test(token)) throw new Error('Refusing to send a secret API key (sk_) from the browser');
      requestHeaders.set('Authorization', `Bearer ${token}`);
    }
    requestHeaders.set('Accept', text ? 'text/plain' : binary ? '*/*' : 'application/json');
    requestHeaders.set('X-Request-Id', createRequestId());

    const init = { method, headers: requestHeaders, signal };
    if (body !== undefined) {
      if (typeof FormData !== 'undefined' && body instanceof FormData) {
        // Multipart upload: the runtime sets "Content-Type: multipart/form-data; boundary=…" itself, so none is set here.
        init.body = body;
      } else {
        requestHeaders.set('Content-Type', 'application/json');
        init.body = JSON.stringify(body);
      }
    }

    let response;
    try {
      response = await fetchImpl(url, init);
    } catch (cause) {
      if (cause?.name === 'AbortError' || signal?.aborted) throw cause; // let the query layer handle cancellation
      throw new ApiRequestError({ kind: ErrorKind.NETWORK, cause });
    }

    const requestId = response.headers.get('X-Request-Id');
    if (response.status === 204) return { data: null, meta: null };
    // A file download (binary option): a 2xx body is the file itself; a failure still carries the JSON envelope.
    if (binary && response.ok) {
      return { data: await response.blob(), meta: null, headers: response.headers };
    }
    // A plain-text answer (GET /health): the body is the data, there is no envelope.
    if (text) {
      if (!response.ok) throw new ApiRequestError({ kind: kindForStatus(response.status), status: response.status, requestId });
      return { data: (await response.text()).trim(), meta: null };
    }
    const envelope = await readEnvelope(response);

    if (response.ok) {
      if (!envelope) {
        throw new ApiRequestError({ kind: ErrorKind.SERVER, status: response.status, requestId });
      }
      return { data: envelope.data ?? null, meta: envelope.meta ?? null };
    }

    const error = new ApiRequestError({
      kind: kindForStatus(response.status),
      status: response.status,
      errors: envelope?.errors ?? [],
      requestId,
    });
    // `localUnauthorized`: for a route whose 401 is the answer to the request itself (a wrong one-time code), not a dead
    // session: the session flow is not told and nothing is retried (a retry would spend another attempt).
    // The token that was sent lets the session ignore a late 401 from an older session or a challenge step, renew once,
    // and ask for ONE retry with the then-current token (never for a step-up proof, which is single use).
    if (error.kind === ErrorKind.UNAUTHORIZED && !localUnauthorized) {
      const retryable = !isRetry && !explicitAuth && !requestHeaders.has('X-Step-Up-Token') && !signal?.aborted;
      const verdict = await onUnauthorized?.(error, { accessToken: token || null, retryable, retried: isRetry });
      if (verdict === true && retryable) {
        const next = await getAccessToken();
        if (next && next !== token) return attempt(method, path, { query, body, headers, signal, binary, text, localUnauthorized }, true);
      }
    }
    if (error.kind === ErrorKind.FORBIDDEN) onForbidden?.(error, { method, path });
    throw error;
  }

  return {
    request,
    get: (path, options) => request('GET', path, options),
    post: (path, body, options) => request('POST', path, { ...options, body }),
    put: (path, body, options) => request('PUT', path, { ...options, body }),
    patch: (path, body, options) => request('PATCH', path, { ...options, body }),
    delete: (path, options) => request('DELETE', path, options),
  };
}
