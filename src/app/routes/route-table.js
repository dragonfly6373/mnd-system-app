// The route table (SYS-008): the only list of routes. One entry per route with its layout, access rule,
// availability and navigation placement (RULES.md §8). Navigation, breadcrumbs, page titles and the guards all read it.
//
// Representation of the screens that belong to the admin app (ADR-002 = B): they are NOT declared here, so no route can
// be wired to them by mistake. Only routes this app will host appear: built ones, and the planned ones as `unavailable`
// with the gate that blocks them, so the shell explains instead of showing a blank page.
//
// Access rules use backend permission codes (never role names). A rule naming a code that is not in the IAM
// permission list fails route-table.test.js (typo guard).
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

/** Protected routes. `nav` = the navigation section; null = not listed (states, detail pages). */
export const protectedRoutes = Object.freeze([
  op('/', 'Platform home', Access.SESSION, { icon: 'view-dashboard-outline', nav: 'Overview' }),
  op(IAM_PATHS.accessDenied, 'Access denied', Access.SESSION),
  op(IAM_PATHS.enrollMfa, 'Multi-factor authentication', Access.SESSION),

  // Planned platform operations (ADR-002 = B: workflows, notifications, search and chat reports stay in the admin app).
  op('/ui-defaults', 'UI defaults', Access.platform('platform.ui.defaults.manage'), {
    icon: 'tune-variant',
    nav: 'Platform',
    unavailable: planned('The screen is not built yet. Listing which zones and views have a default needs a backend route that does not exist.', 'SYS-016; SR-07 (store)'),
  }),
  op('/events', 'Event outbox', Access.SESSION, {
    icon: 'tray-full',
    nav: 'Platform',
    unavailable: planned('The backend has no operator route to list or requeue events yet.', 'SR-03 (store); SYS-018'),
  }),
  op('/security/publishable-keys', 'Publishable keys', Access.platform('platform.api_keys.manage'), {
    icon: 'key-outline',
    nav: 'Security',
    unavailable: planned('Choosing a store needs a platform store lookup that does not exist yet.', 'SR-08 (store); SYS-019'),
  }),
  op('/security/mfa-reset', 'MFA reset', Access.platform('platform.iam.mfa.reset'), {
    icon: 'account-key-outline',
    nav: 'Security',
    unavailable: CUTOVER('Administrative MFA reset'),
  }),
  op('/security/clients', 'Client provisioning', Access.platform('platform.iam.clients.manage'), {
    icon: 'application-cog-outline',
    nav: 'Security',
    unavailable: CUTOVER('Machine client provisioning'),
  }),
  op('/security/identities', 'Identity lookup', Access.SESSION, {
    icon: 'account-search-outline',
    nav: 'Security',
    unavailable: planned('The identity service has no operator lookup route yet.', 'SR-05 (IAM); SYS-024'),
  }),
]);

export const allRoutes = Object.freeze([...publicRoutes, ...protectedRoutes]);

/**
 * Navigation entries, grouped by section, for a given access evaluator. Unavailable and denied routes are left out;
 * 'unverified' ones are listed (grants are unknown only while GET /iam/me loads or after it failed).
 * @param {(rule: object) => 'allowed'|'unverified'|'denied'} evaluate
 * @param {string} [layout] limit to one layout
 */
export function navigationFor(evaluate, layout) {
  const sections = new Map();
  for (const entry of protectedRoutes) {
    if (!entry.nav || entry.unavailable || (layout && entry.layout !== layout)) continue;
    if (evaluate(entry.access) === 'denied') continue;
    if (!sections.has(entry.nav)) sections.set(entry.nav, []);
    sections.get(entry.nav).push(entry);
  }
  return [...sections].map(([section, items]) => ({ section, items }));
}
