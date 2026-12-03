// Operator-facing text of the "no platform permissions" state (RULES.md §6 "UI language").
export const ENROLL_COPY = Object.freeze({
  enroll: {
    title: 'Set up multi-factor authentication',
    body: [
      'Platform operations need a second sign-in factor. Your account has none enabled, so no platform permissions apply to it yet.',
      'After you enable an authenticator app, sign out and sign in again so the new factor counts for this session.',
    ],
  },
  noPermissions: {
    title: 'No platform permissions',
    body: [
      'Your account has multi-factor authentication, but no platform permission applies to this session.',
      'Ask a platform security administrator to grant you a role. If you were just granted one, sign out and sign in again.',
    ],
  },
  unknown: {
    title: 'Your access is not known yet',
    body: ['Your access could not be loaded, so this app cannot tell what you may open. Go back and try again.'],
  },
});
