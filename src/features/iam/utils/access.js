// Route access rules (SYS-008). UI guards decide what to render and where to navigate. They are NOT
// authorization: the backend authorizes every request, and a 403 there is always possible.
// This app is platform-scoped: there are no store rules (RULES.md §1, §8).

export { safeReturnPath } from './return-path.js';

/** The iam feature's own routes. The route table (src/app) and the guards share these paths. */
export const IAM_PATHS = Object.freeze({ signIn: '/login', callback: '/auth/callback', enrollMfa: '/enroll-mfa', accessDenied: '/access-denied' });

/**
 * An access rule, as used in the app's route table:
 *   { kind: 'public' }                          anyone, signed in or not
 *   { kind: 'session' }                         any signed-in person
 *   { kind: 'platform', anyOf: ['code', …] }    signed in, and holds one of these platform permissions (ADR-036)
 *   { kind: 'any', rules: [rule, …] }           any one of the rules passes
 *   { kind: 'all', rules: [rule, …] }           every rule passes
 */
export const Access = Object.freeze({
  PUBLIC: Object.freeze({ kind: 'public' }),
  SESSION: Object.freeze({ kind: 'session' }),
  platform: (...anyOf) => {
    if (anyOf.length === 0 || anyOf.some((code) => typeof code !== 'string' || !code.startsWith('platform.'))) {
      throw new TypeError('Access.platform(...codes) needs one or more "platform.*" permission codes');
    }
    return Object.freeze({ kind: 'platform', anyOf: Object.freeze(anyOf) });
  },
  any: (...rules) => Object.freeze({ kind: 'any', rules: Object.freeze(rules) }),
  all: (...rules) => Object.freeze({ kind: 'all', rules: Object.freeze(rules) }),
});

/** Grants while GET /iam/me is loading or has failed. */
export const UNKNOWN_GRANTS = Object.freeze({ known: false, platform: new Set() });

/**
 * @param {{ kind: string }} rule
 * @param {{ known: boolean, platform: Set<string> }} grants
 * @returns {'allowed' | 'unverified' | 'denied'}
 *   'unverified': the rule needs permissions we cannot see (yet). The UI lets the person through and relies on
 *   the backend's 403 (kept for a failed /iam/me).
 */
export function evaluateAccess(rule, grants = UNKNOWN_GRANTS) {
  if (!rule || rule.kind === 'public' || rule.kind === 'session') return 'allowed';
  if (rule.kind === 'any') {
    const results = rule.rules.map((inner) => evaluateAccess(inner, grants));
    if (results.includes('allowed')) return 'allowed';
    return results.includes('unverified') ? 'unverified' : 'denied';
  }
  if (rule.kind === 'all') {
    const results = rule.rules.map((inner) => evaluateAccess(inner, grants));
    if (results.includes('denied')) return 'denied';
    return results.includes('unverified') ? 'unverified' : 'allowed';
  }
  if (!grants.known) return 'unverified';
  if (rule.kind === 'platform') return rule.anyOf.some((code) => grants.platform.has(code)) ? 'allowed' : 'denied';
  return 'denied'; // unknown rule kinds fail closed
}

/** Whether a rule needs platform permissions (so a person with an empty grant list cannot pass it). */
export function needsPlatformGrant(rule) {
  if (!rule) return false;
  if (rule.kind === 'platform') return true;
  if (rule.kind === 'any') return rule.rules.length > 0 && rule.rules.every(needsPlatformGrant);
  if (rule.kind === 'all') return rule.rules.some(needsPlatformGrant);
  return false;
}
