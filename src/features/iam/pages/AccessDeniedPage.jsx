import { EmptyState } from '@common/components/feedback/EmptyState.jsx';
import { LinkButton } from '@common/components/ui/Button.jsx';

/**
 * Insufficient permission. In the shell it renders under the page title (level 2); at /access-denied it can stand
 * alone. The wording never suggests a sign-in problem.
 */
export function AccessDeniedPage({ standalone = false }) {
  return (
    <EmptyState
      level={standalone ? 1 : 2}
      title="You don't have access to this page"
      actions={<LinkButton to="/">Go to the home page</LinkButton>}
    >
      <p className="text-muted">Your account does not have the platform permission this page needs. If you think it should, ask a platform security administrator to review your role.</p>
    </EmptyState>
  );
}
