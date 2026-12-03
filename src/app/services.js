// Builds the app-wide services (session store, HTTP client, query client) and wires them together.
// Plain module so tests can build the same wiring with a stubbed `fetchImpl` and token source.
import { createHttpClient } from '@common/api/http-client.js';
import { createQueryClient } from '@common/query/query-client.js';
import { readApiConfig, readOidcConfig } from '@common/config/env.js';
import { createSessionStore, createTokenSource, invalidateIdentityOnForbidden, SessionStatus } from '@features/iam';

/**
 * @param {object} [options]
 * @param {Record<string, string|undefined>} [options.env]  Vite env (defaults to import.meta.env).
 * @param {typeof fetch} [options.fetchImpl]
 * @param {ReturnType<typeof createTokenSource>} [options.tokenSource]
 */
export function createAppServices({ env, fetchImpl, tokenSource } = {}) {
  const queryClient = createQueryClient();
  const sessionStore = createSessionStore({
    tokenSource: tokenSource ?? createTokenSource(env ? readOidcConfig(env) : readOidcConfig()),
  });
  const api = createHttpClient({
    baseUrl: (env ? readApiConfig(env) : readApiConfig()).baseUrl,
    getAccessToken: sessionStore.getAccessToken,
    onUnauthorized: sessionStore.handleUnauthorized,
    onForbidden: invalidateIdentityOnForbidden(queryClient),
    ...(fetchImpl ? { fetchImpl } : {}),
  });
  // A session end must not leave the previous person's data in the cache.
  let wasAuthenticated = false;
  sessionStore.subscribe(() => {
    const authenticated = sessionStore.getSnapshot().status === SessionStatus.AUTHENTICATED;
    if (wasAuthenticated && !authenticated) queryClient.clear();
    wasAuthenticated = authenticated;
  });
  return { queryClient, sessionStore, api };
}
