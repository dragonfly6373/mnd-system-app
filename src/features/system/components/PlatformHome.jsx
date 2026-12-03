import { EmptyState } from '@common/components/feedback/EmptyState.jsx';
import { ErrorState } from '@common/components/feedback/ErrorState.jsx';
import { LoadingState } from '@common/components/feedback/LoadingState.jsx';
import { Badge } from '@common/components/ui/Badge.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { Card } from '@common/components/ui/Card.jsx';
import { KeyValueList } from '@common/components/ui/KeyValueList.jsx';
import { formatDate, formatQuantity, UI_LOCALE } from '@common/utils/format.js';
import { hasDashboardAccess } from '../api/dashboard-api.js';
import { useDashboardSummary } from '../hooks/useDashboardSummary.js';

const dateTime = (value) => (value ? formatDate(value, { locale: UI_LOCALE, timeStyle: 'short' }) : 'Never');
const count = (value) => formatQuantity(value, { locale: UI_LOCALE });

function WorkflowsCard({ section }) {
  return (
    <Card title="Workflows">
      <KeyValueList
        items={[
          { term: 'Failed runs', value: <>{count(section.failed)} {section.failed > 0 && <Badge tone="danger">Needs attention</Badge>}</> },
          { term: 'Running', value: count(section.running) },
          { term: 'Oldest failed run', value: section.oldestFailedAt ? dateTime(section.oldestFailedAt) : 'None' },
        ]}
      />
    </Card>
  );
}

function NotificationsCard({ section }) {
  return (
    <Card title="Notification delivery">
      <KeyValueList
        items={[
          { term: 'Failed in the last 24 hours', value: <>{count(section.failedLast24h)} {section.failedLast24h > 0 && <Badge tone="danger">Needs attention</Badge>}</> },
          { term: 'Pending for more than 1 hour', value: <>{count(section.pendingOlderThan1h)} {section.pendingOlderThan1h > 0 && <Badge tone="warning">Delayed</Badge>}</> },
        ]}
      />
    </Card>
  );
}

function SearchCard({ section }) {
  return (
    <Card title="Search">
      <KeyValueList
        items={[
          { term: 'Active index version', value: section.activeVersionStatus ?? 'None' },
          { term: 'Last synchronisation', value: dateTime(section.lastSyncAt) },
          { term: 'Last synchronisation error', value: section.lastSyncError ? <Badge tone="danger">{section.lastSyncError}</Badge> : 'None' },
        ]}
      />
    </Card>
  );
}

/**
 * The platform home body: one card per section the backend returned (it omits the sections the caller may not read).
 * The cards are information only: the workflow, notification and search screens live in the admin app (ADR-002 = B).
 * `grants` is the `{ known, platform }` set from the identity feature.
 */
export function PlatformHome({ grants }) {
  const allowed = grants.known && hasDashboardAccess(grants.platform);
  const query = useDashboardSummary({ enabled: allowed });

  if (!grants.known) return null; // the identity is loading or failed; the page shows that state
  if (!allowed) {
    return (
      <EmptyState title="No operational summary for your access" level={2}>
        <p className="text-muted">Your permissions do not include workflow, notification or search status, so there is nothing to summarise here.</p>
      </EmptyState>
    );
  }
  if (query.isPending) return <LoadingState label="Loading the platform summary…" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;

  const summary = query.data;
  const sections = [
    summary.workflows && <WorkflowsCard key="workflows" section={summary.workflows} />,
    summary.notifications && <NotificationsCard key="notifications" section={summary.notifications} />,
    summary.search && <SearchCard key="search" section={summary.search} />,
  ].filter(Boolean);

  return (
    <div className="stack">
      <p className="inline text-small text-muted">
        <span>Updated at {dateTime(summary.generatedAt)}</span>
        <Button icon="refresh" onClick={() => query.refetch()} pending={query.isFetching}>Refresh</Button>
      </p>
      {sections.length === 0 ? (
        <EmptyState title="Nothing to show" level={2}><p className="text-muted">The server returned no sections for your access.</p></EmptyState>
      ) : sections}
    </div>
  );
}
