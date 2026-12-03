// Operator-facing text of the sign-in screen (RULES.md §6 "UI language").
export const SIGN_IN_COPY = Object.freeze({
  title: 'Sign in',
  description: 'Use your organization account to open the platform operations console. Multi-factor verification happens at the identity provider.',
  continue: 'Continue to sign in',
  redirecting: 'Redirecting…',
  expired: 'Your session expired. Sign in again to continue.',
  loggedOut: 'You signed out of this app. Your identity provider session may still be active.',
  unavailable: 'Sign-in is not configured for this deployment. Set VITE_OIDC_ISSUER and VITE_OIDC_CLIENT_ID and rebuild.',
});
