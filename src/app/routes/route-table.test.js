import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { matchRoutes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { PLATFORM_PERMISSIONS } from '@common/testing/platform-permissions.js';
import { allRoutes, buildProtectedRoutes, Layout, navigationFor, protectedRoutes, publicRoutes } from './route-table.js';
import { breadcrumbsFor } from './breadcrumbs.js';
import { buildRoutes } from './router.jsx';

const routes = buildRoutes();
const sample = (path) => path.replace(/:\w+/g, 'x_1');

/** Every platform code a rule names. */
function codesOf(rule) {
  if (rule.kind === 'platform') return [...rule.anyOf];
  if (rule.kind === 'any' || rule.kind === 'all') return rule.rules.flatMap(codesOf);
  return [];
}

describe('route table', () => {
  it('every route has an explicit access rule and layout, and paths are unique', () => {
    for (const entry of allRoutes) {
      expect(entry.access?.kind, entry.path).toMatch(/^(public|session|platform|any|all)$/);
      expect(Object.values(Layout), entry.path).toContain(entry.layout);
      expect(entry.title, entry.path).toBeTruthy();
    }
    expect(new Set(allRoutes.map((r) => r.path)).size).toBe(allRoutes.length);
    expect(publicRoutes.every((r) => r.access.kind === 'public' && r.layout === Layout.PUBLIC)).toBe(true);
    expect(protectedRoutes.every((r) => r.access.kind !== 'public' && r.layout === Layout.OPERATIONAL)).toBe(true);
  });

  it('typo guard: every code in a rule is one of the platform permission codes of the IAM source', () => {
    const used = protectedRoutes.flatMap((r) => codesOf(r.access));
    expect(used.length).toBeGreaterThan(0);
    for (const code of used) expect(PLATFORM_PERMISSIONS, code).toContain(code);
  });

  it('screens hosted by the admin app are not declared here (ADR-002 = B)', () => {
    const paths = allRoutes.map((r) => r.path).join(' ');
    for (const hosted of ['workflows', 'notifications', 'search-indexes', 'chat-reports', 'roles', 'local-market', 'feedback']) {
      expect(paths, hosted).not.toContain(hosted);
    }
    expect(JSON.stringify(allRoutes)).not.toMatch(/SUPER_ADMIN|SYSTEM_OPERATOR/);
  });

  it('every protected route is registered behind RequireSession and the operational layout; public ones are not', () => {
    for (const entry of protectedRoutes) {
      const matches = matchRoutes(routes, sample(entry.path));
      expect(matches?.at(-1)?.route.handle?.route, entry.path).toBe(entry);
      const chain = matches.map((m) => m.route.element?.type?.name).filter(Boolean);
      expect(chain, entry.path).toContain('RequireSession');
      expect(chain, entry.path).toContain('OperationalLayout');
    }
    for (const entry of publicRoutes) {
      const matches = matchRoutes(routes, entry.path);
      expect(matches, entry.path).not.toBeNull();
      expect(matches.map((m) => m.route.element?.type?.name)).not.toContain('RequireSession');
    }
  });

  it('planned routes are unavailable and say what tracks them', () => {
    const tracking = Object.fromEntries(protectedRoutes.filter((r) => r.unavailable).map((r) => [r.path, r.unavailable.request]));
    expect(tracking).toEqual({
      '/events': 'SR-03 (store); SYS-018',
      '/security/mfa-reset': 'SYS-021/SYS-022 [CUTOVER]',
      '/security/clients': 'SYS-021/SYS-022 [CUTOVER]',
      '/security/identities': 'SR-05 (IAM); SYS-024',
    });
    for (const entry of protectedRoutes.filter((r) => r.unavailable)) expect(entry.unavailable.reason.length, entry.path).toBeGreaterThan(20);
  });

  it('navigation icons exist in the icon set', () => {
    const icons = readFileSync('src/styles/icons.scss', 'utf8');
    for (const entry of protectedRoutes.filter((r) => r.icon)) expect(icons, entry.path).toContain(`"${entry.icon}"`);
  });
});

describe('cutover switch (D5, iamRoutesLive)', () => {
  const IAM_ONLY = ['/security/mfa-reset', '/security/clients'];
  const find = (routes, path) => routes.find((r) => r.path === path);

  it('off: IAM-only routes are unavailable with the cutover reason', () => {
    const off = buildProtectedRoutes(false);
    for (const path of IAM_ONLY) {
      expect(find(off, path).unavailable.request, path).toBe('SYS-021/SYS-022 [CUTOVER]');
      expect(find(off, path).unavailable.reason, path).toContain('/api/system/iam/**');
    }
  });

  it('on: IAM-only routes are available; every other route keeps its own state', () => {
    const on = buildProtectedRoutes(true);
    const off = buildProtectedRoutes(false);
    for (const path of IAM_ONLY) expect(find(on, path).unavailable, path).toBeNull();
    for (const entry of off.filter((r) => !IAM_ONLY.includes(r.path))) expect(find(on, entry.path).unavailable, entry.path).toEqual(entry.unavailable);
  });

  it('navigation lists the IAM-only routes only when the switch is on', () => {
    const paths = (routes) => navigationFor(() => 'allowed', undefined, routes).flatMap((s) => s.items.map((i) => i.path));
    expect(paths(buildProtectedRoutes(false))).toEqual(['/', '/ui-defaults', '/security/publishable-keys']);
    expect(paths(buildProtectedRoutes(true))).toEqual(['/', '/ui-defaults', '/security/publishable-keys', ...IAM_ONLY]);
  });

  it('the exported table follows the build-time switch (off in tests)', () => {
    expect(protectedRoutes.filter((r) => r.unavailable).map((r) => r.path)).toEqual(expect.arrayContaining(IAM_ONLY));
  });
});

describe('navigationFor', () => {
  const paths = (sections) => sections.flatMap((s) => s.items.map((i) => i.path));

  it('lists the built route and leaves out unavailable and state routes', () => {
    expect(paths(navigationFor(() => 'allowed'))).toEqual(['/', '/ui-defaults', '/security/publishable-keys']);
  });

  it('drops denied routes, and empty sections disappear', () => {
    expect(navigationFor((rule) => (rule.kind === 'session' ? 'allowed' : 'denied')).every((s) => s.items.length > 0)).toBe(true);
    expect(navigationFor(() => 'denied')).toEqual([]);
  });
});

describe('breadcrumbs', () => {
  it('a top-level page has none', () => {
    expect(breadcrumbsFor(protectedRoutes[0])).toEqual([]);
  });
});

describe('navigation comes only from the route table', () => {
  function* sources(dir) {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) yield* sources(path);
      else if (/\.jsx?$/.test(name) && !/\.test\./.test(name) && !path.includes('route-table.js')) yield path;
    }
  }

  it('no component hard-codes an in-app link other than the home page', () => {
    const offenders = [];
    for (const file of sources('src')) {
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(/\b(?:to|href)=(?:"|\{["'`])(\/[^"'`}]*)/g)) {
        if (match[1] !== '/') offenders.push(`${file}: ${match[1]}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
