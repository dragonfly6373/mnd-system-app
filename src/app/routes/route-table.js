// The route table (SYS-008): the only list of routes. One entry per route with its layout, access rule,
// availability and navigation placement (RULES.md §8). Navigation, breadcrumbs, page titles and the guards all read it.
//
// Representation of the screens that belong to the admin app (ADR-002 = B): they are NOT declared here, so no route can
// be wired to them by mistake. Only routes this app will host appear: built ones, and the planned ones as `unavailable`
// with the gate that blocks them, so the shell explains instead of showing a blank page.
//
// Access rules use backend permission codes (never role names). A rule naming a code that is not in the IAM
// permission list fails route-table.test.js (typo guard).
import { iamRoutesLive } from '@common/config/env.js';
import { Access, IAM_PATHS } from '@features/iam';

export const Layout = Object.freeze({ PUBLIC: 'public', OPERATIONAL: 'operational' });

/** `icon`: a Material Design Icons name listed in src/styles/icons.scss (navigation entries only). */
const route = (path, title, layout, access, extra = {}) => Object.freeze({ path, title, layout, access, unavailable: null, nav: null, icon: null, ...extra });
const op = (path, title, access, extra) => route(path, title, Layout.OPERATIONAL, access, extra);
/** @param {string} reason what the person is told  @param {string} request what tracks it (a SYSTEM-REQ id, a gate or a task) */
const planned = (reason, request) => Object.freeze({ reason, request });

/** Public auth steps. The pages live in the iam feature; see router.jsx. MFA and device steps are issuer pages. */
export const publicRoutes = Object.freeze([
  route(IAM_PATHS.signIn, 'Sign in', Layout.PUBLIC, Access.PUBLIC),
  route(IAM_PATHS.callback, 'Signing in', Layout.PUBLIC, Access.PUBLIC),
]);

const CUTOVER = (what) => planned(`${what} is served by the identity service and becomes reachable after the identity cutover, when the gateway routes /api/system/iam/** there.`, 'SYS-021/SYS-022 [CUTOVER]');

/**
 * The cutover switch (user decision 2026-12-04 (D5)): an IAM-only route is `unavailable` until `VITE_IAM_ROUTES_LIVE=true`.
 * Every IAM-only route uses this one helper. When the switch is on but the screen is not built, router.jsx renders the
 * "planned" state, never a broken page.
 */
const iamOnly = (live, what) => (live ? null : CUTOVER(what));

/**
 * Protected routes. `nav` = the navigation section; null = not listed (states, detail pages).
 * @param {boolean} live whether the IAM routes are reachable (`iamRoutesLive()`); a parameter so tests cover both states
 */
export const buildProtectedRoutes = (live) => Object.freeze([
  op('/', 'Platform home', Access.SESSION, { icon: 'view-dashboard-outline', nav: 'Overview' }),
  op(IAM_PATHS.accessDenied, 'Access denied', Access.SESSION),
  op(IAM_PATHS.enrollMfa, 'Multi-factor authentication', Access.SESSION),

  // Planned platform operations (ADR-002 = B: workflows, notifications, search and chat reports stay in the admin app).
  op('/ui-defaults', 'UI defaults', Access.platform('platform.ui.defaults.manage'), { icon: 'tune-variant', nav: 'Platform' }),
  // SR-03 answered (store ADR-090): the list needs workflows read or operate; the requeue button needs operate (in the page).
  op('/events', 'Event outbox', Access.platform('platform.workflows.read', 'platform.workflows.operate'), { icon: 'tray-full', nav: 'Platform' }),
  op('/security/publishable-keys', 'Publishable keys', Access.platform('platform.api_keys.manage'), {
    icon: 'key-outline',
    nav: 'Security',
  }),
  op('/security/mfa-reset', 'MFA reset', Access.platform('platform.iam.mfa.reset'), {
    icon: 'account-key-outline',
    nav: 'Security',
    unavailable: iamOnly(live, 'Administrative MFA reset'),
  }),
  op('/security/clients', 'Client provisioning', Access.platform('platform.iam.clients.manage'), {
    icon: 'application-cog-outline',
    nav: 'Security',
    unavailable: iamOnly(live, 'Machine client provisioning'),
  }),
  op('/security/identities', 'Identity lookup', Access.SESSION, {
    icon: 'account-search-outline',
    nav: 'Security',
    unavailable: planned('The identity service has no operator lookup route yet.', 'SR-05 (IAM); SYS-024'),
  }),
]);

export const protectedRoutes = buildProtectedRoutes(iamRoutesLive());

export const allRoutes = Object.freeze([...publicRoutes, ...protectedRoutes]);

/**
 * Navigation entries, grouped by section, for a given access evaluator. Unavailable and denied routes are left out;
 * 'unverified' ones are listed (grants are unknown only while GET /iam/me loads or after it failed).
 * @param {(rule: object) => 'allowed'|'unverified'|'denied'} evaluate
 * @param {string} [layout] limit to one layout
 * @param {readonly object[]} [routes] defaults to the table built from the build-time switch
 */
export function navigationFor(evaluate, layout, routes = protectedRoutes) {
  const sections = new Map();
  for (const entry of routes) {
    if (!entry.nav || entry.unavailable || (layout && entry.layout !== layout)) continue;
    if (evaluate(entry.access) === 'denied') continue;
    if (!sections.has(entry.nav)) sections.set(entry.nav, []);
    sections.get(entry.nav).push(entry);
  }
  return [...sections].map(([section, items]) => ({ section, items }));
}
