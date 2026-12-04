// Runtime configuration read from Vite env (`VITE_*` only; these values are public in the bundle).
// Never put credentials here.

const DEFAULT_API_BASE_URL = '/api'; // same-origin path; vite.config.js proxies it to the backend in dev

/** @param {Record<string, string|undefined>} [env] */
export function readApiConfig(env = import.meta.env) {
  const raw = (env.VITE_API_BASE_URL ?? '').trim();
  const baseUrl = (raw || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
  return { baseUrl };
}

/**
 * OIDC sign-in configuration (SYS-007). The issuer and client id are public values.
 * This app uses its own OIDC client id (ADR-001 D4 = X2); IAM adds the `store-api` audience to person tokens.
 * `enabled` is false when either value is missing; the dev-only ID-token adapter is then used in dev builds.
 * @param {Record<string, string|undefined>} [env]
 * @param {string} [origin]
 */
export function readOidcConfig(env = import.meta.env, origin = globalThis.location?.origin ?? '') {
  const issuer = (env.VITE_OIDC_ISSUER ?? '').trim().replace(/\/+$/, '');
  const clientId = (env.VITE_OIDC_CLIENT_ID ?? '').trim();
  const scope = (env.VITE_OIDC_SCOPE ?? '').trim() || 'openid email profile';
  return {
    enabled: Boolean(issuer && clientId),
    issuer,
    clientId,
    scope,
    redirectUri: `${origin}/auth/callback`,
    // Where the issuer sends the person after the end-session (user decision 2026-12-04 (D6)); must be registered for `system-web`.
    postLogoutRedirectUri: (env.VITE_OIDC_POST_LOGOUT_REDIRECT_URI ?? '').trim() || `${origin}/`,
    devMode: Boolean(env.DEV),
  };
}

/**
 * Whether the mnd-iam-api only routes are reachable (SYS-021/SYS-022: MFA reset, client provisioning). They exist only after the IAM cutover (user decision 25), before it store-api answers 404.
 * `VITE_IAM_ROUTES_LIVE=true` turns the controls on; anything else (default) hides them. Read at call time.
 * @param {Record<string, string|undefined>} [env]
 */
export function iamRoutesLive(env = import.meta.env) {
  return String(env.VITE_IAM_ROUTES_LIVE ?? '').trim().toLowerCase() === 'true';
}

/**
 * Environment label for the shell header (for example "Staging"); empty hides it. A public value, never a secret.
 * @param {Record<string, string|undefined>} [env]
 */
export function readEnvironmentLabel(env = import.meta.env) {
  return (env.VITE_ENVIRONMENT_LABEL ?? '').trim();
}
