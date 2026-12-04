// Renders nginx/default.conf.template into the site config of the production image (SYS-033).
// Runs in the Docker build stage with the same public VITE_* build arguments as `npm run build`, so the
// Content-Security-Policy always matches the bundle that was just built. Usage:
//   node scripts/render-nginx-conf.mjs [output-path]        (default: dist-nginx/default.conf, gitignored)
// The functions are exported for tests/nginx-conf.test.js.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const TEMPLATE = new URL('../nginx/default.conf.template', import.meta.url);

/**
 * The origin of a configured URL for a CSP source list, or '' when the value is empty.
 * Throws on anything that is not an http(s) URL, so a typo or an injected `;` fails the build instead of widening the policy.
 * @param {string|undefined} value
 * @param {string} name  the build argument, for the error message
 */
export function originOf(value, name) {
  const raw = (value ?? '').trim();
  if (!raw) return '';
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`${name} is not an absolute URL: ${JSON.stringify(raw)}`);
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error(`${name} must be http(s): ${JSON.stringify(raw)}`);
  return url.origin;
}

/**
 * The Content-Security-Policy value. `connect-src` allows: 'self' (the same-origin `/api`), the API origin when
 * VITE_API_BASE_URL is an absolute URL, and the OIDC issuer origin (discovery, token and revocation calls of oidc-client-ts).
 * Scripts and styles are 'self' only: no 'unsafe-inline', no 'unsafe-eval' (the build has no inline script).
 * @param {Record<string, string|undefined>} env
 */
export function buildCsp(env) {
  const apiRaw = (env.VITE_API_BASE_URL ?? '').trim();
  const apiOrigin = /^[a-z][a-z0-9+.-]*:/i.test(apiRaw) ? originOf(apiRaw, 'VITE_API_BASE_URL') : '';
  const issuerOrigin = originOf(env.VITE_OIDC_ISSUER, 'VITE_OIDC_ISSUER');
  const connect = [...new Set(["'self'", apiOrigin, issuerOrigin].filter(Boolean))];
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src ${connect.join(' ')}`,
    "manifest-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
  ].join('; ');
}

export const PERMISSIONS_POLICY = 'accelerometer=(), camera=(), geolocation=(), gyroscope=(), microphone=(), payment=(), usb=()';

/** The add_header lines shared by every location that serves content (an add_header in a location replaces the server-level ones). */
export function securityHeaders(env) {
  return [
    `add_header Content-Security-Policy "${buildCsp(env)}" always;`,
    'add_header X-Content-Type-Options "nosniff" always;',
    'add_header Referrer-Policy "strict-origin-when-cross-origin" always;',
    'add_header X-Frame-Options "DENY" always;',
    `add_header Permissions-Policy "${PERMISSIONS_POLICY}" always;`,
  ];
}

/** @param {string} template @param {Record<string, string|undefined>} env */
export function renderConf(template, env) {
  const lines = securityHeaders(env);
  return template.replace(/^([ \t]*)@@SECURITY_HEADERS@@[ \t]*$/gm, (_, indent) => lines.map((l) => `${indent}${l}`).join('\n'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = process.argv[2] ?? fileURLToPath(new URL('../dist-nginx/default.conf', import.meta.url));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, renderConf(readFileSync(TEMPLATE, 'utf8'), process.env));
  console.log(`render-nginx-conf: wrote ${out}`);
}
