// The signed-in shell and its states at desktop and phone width (SYS-008, SYS-009). Each case opens the page it wants
// BEFORE signing in (the app returns there), then checks layout, a screenshot and axe. Strict stub: only /iam/me is called.
import { axeViolations, expect, meResponse, noSidewaysScroll, ok, PLATFORM_PERMISSIONS, signInWithDevToken, test } from './support/backend.js';

const CASES = [
  { path: '/', heading: 'Platform home', me: {} },
  { path: '/enroll-mfa', heading: 'Multi-factor authentication', me: { mfaEnabled: false } },
  { path: '/ui-defaults', heading: 'Multi-factor authentication', redirectedTo: '/enroll-mfa', me: { mfaEnabled: false }, h2: 'Set up multi-factor authentication' },
  { path: '/ui-defaults', heading: 'UI defaults', me: { platformPermissions: PLATFORM_PERMISSIONS.filter((c) => c !== 'platform.ui.defaults.manage') }, h2: "You don't have access to this page" },
  { path: '/security/mfa-reset', heading: 'MFA reset', me: {}, h2: 'Not available yet' },
  { path: '/nothing-here', heading: 'Page not found', me: {}, h2: 'Page not found' },
];

for (const { path, heading, me, h2, redirectedTo } of CASES) {
  test(`shell: ${path} as ${me.mfaEnabled === false ? 'a person without MFA' : 'an operator'}`, async ({ page, backend, foreignRequests }, testInfo) => {
    backend.on('GET /iam/me', ok(meResponse(me)));
    await page.goto(path);
    await signInWithDevToken(page);

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(redirectedTo ? 'Multi-factor authentication' : heading);
    if (h2) await expect(page.getByRole('heading', { level: 2, name: h2 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeAttached();
    await expect(page.getByRole('button', { name: 'Account', exact: true })).toBeVisible();

    // The main navigation lists only the routes the grants allow; on a phone it opens through "Menu".
    const menu = page.getByRole('button', { name: 'Menu', exact: true });
    if (await menu.isVisible()) await menu.click();
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav.getByRole('link')).toHaveText(['Platform home']);

    await noSidewaysScroll(page);
    await page.screenshot({ path: testInfo.outputPath('shell.png'), fullPage: true });
    expect(await axeViolations(page), `axe on ${path}`).toEqual([]);
    expect(backend.calls).toEqual(['GET /iam/me']);
    expect(foreignRequests).toEqual([]);
  });
}
