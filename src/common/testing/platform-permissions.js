// Test fixture: every platform permission code mnd-iam-api's `PlatformPermission` knows (23 codes, 2026-12-03).
// mnd-store-api serves 21 of them; `platform.iam.mfa.reset` and `platform.iam.clients.manage` exist only in IAM,
// so they are inert before the IAM cutover (ADR-001 D5). platform-permissions.test.js compares this list with the
// IAM source when it is readable. Never imported by app code.
export const PLATFORM_PERMISSIONS = Object.freeze([
  'platform.api_keys.manage', 'platform.catalog.manage', 'platform.catalog.read', 'platform.chat.moderate',
  'platform.customer.field_policy.manage', 'platform.devtools.use', 'platform.feedback.ideas.manage',
  'platform.feedback.surveys.manage', 'platform.iam.clients.manage', 'platform.iam.mfa.reset',
  'platform.inventory.manage', 'platform.inventory.read', 'platform.localmarket.manage',
  'platform.notifications.read', 'platform.pricing.manage', 'platform.promotion.manage', 'platform.roles.grant',
  'platform.roles.manage', 'platform.sales_channels.manage', 'platform.search.read', 'platform.ui.defaults.manage',
  'platform.workflows.operate', 'platform.workflows.read',
]);

/** The two codes only IAM serves. */
export const IAM_ONLY_PLATFORM_PERMISSIONS = Object.freeze(['platform.iam.mfa.reset', 'platform.iam.clients.manage']);
