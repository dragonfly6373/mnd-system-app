import { EmptyState } from '@common/components/feedback/EmptyState.jsx';
import { LinkButton } from '@common/components/ui/Button.jsx';

export function NotFoundPage() {
  return (
    <EmptyState title="Page not found" actions={<LinkButton to="/">Go to the home page</LinkButton>}>
      <p className="text-muted">This address does not match a page of this app.</p>
    </EmptyState>
  );
}
