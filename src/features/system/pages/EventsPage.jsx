import { useRef, useState } from 'react';
import { Badge } from '@common/components/ui/Badge.jsx';
import { Button } from '@common/components/ui/Button.jsx';
import { ConfirmDialog } from '@common/components/ui/ConfirmDialog.jsx';
import { DataTable } from '@common/components/ui/DataTable.jsx';
import { Alert } from '@common/components/ui/Alert.jsx';
import { Select, TextInput } from '@common/components/ui/Field.jsx';
import { FilterBar } from '@common/components/ui/FilterBar.jsx';
import { Pagination } from '@common/components/ui/Pagination.jsx';
import { useNotify } from '@common/components/notifications/NotificationProvider.jsx';
import { ErrorState } from '@common/components/feedback/ErrorState.jsx';
import { useUrlFilters } from '@common/hooks/useUrlFilters.js';
import { formatDate, UI_LOCALE } from '@common/utils/format.js';
import { Access, useAccess } from '@features/iam';
import { useEventList, useRequeueEvent } from '../hooks/useEvents.js';
import { COPY } from '../utils/events-copy.js';
import { EVENT_FILTER_DEFAULTS, EVENT_STATES, LIMIT_OPTIONS, requeueOutcome, toListParams, validateType } from '../utils/events.js';

const OPERATE = Access.platform('platform.workflows.operate');
const TONES = { pending: 'info', processed: 'success', dead: 'danger' };
const when = (value) => (value ? formatDate(value, { locale: UI_LOCALE, timeStyle: 'short' }) : '—');
const STATE_OPTIONS = [{ value: '', label: 'All states' }, ...EVENT_STATES.map((state) => ({ value: state, label: COPY.stateLabels[state] }))];

/**
 * Event outbox operations (SYS-018): list the platform's outbox events (state and type filters, offset paging) and
 * requeue a dead one after a confirmation. The screen needs `platform.workflows.read` or `operate` (route table); the
 * requeue button needs `operate` (store ADR-090 D4, ASSUMPTION). `lastError` is rendered as plain text only.
 */
export function EventsPage() {
  const { notify } = useNotify();
  const { evaluate } = useAccess();
  const { filters, setFilters, reset, isDefault } = useUrlFilters(EVENT_FILTER_DEFAULTS);
  const params = toListParams(filters);
  const list = useEventList(params);
  const requeue = useRequeueEvent();
  const [typeText, setTypeText] = useState(params.type);
  const [typeError, setTypeError] = useState(null);
  const [asking, setAsking] = useState(null);
  const busy = useRef(false); // `isPending` is one tick late: a fast double click needs its own guard
  const canRequeue = evaluate(OPERATE) !== 'denied'; // 'unverified' lets the backend's 403 decide

  const applyType = (event) => {
    event.preventDefault();
    const problem = validateType(typeText);
    setTypeError(problem);
    if (!problem) setFilters({ type: typeText.trim() });
  };
  const clearAll = () => { setTypeText(''); setTypeError(null); reset(); };

  const close = () => { busy.current = false; setAsking(null); requeue.reset(); };
  const confirm = () => {
    if (busy.current) return;
    busy.current = true;
    requeue.mutate(asking.id, {
      onSettled: (_data, error) => {
        busy.current = false;
        const outcome = requeueOutcome(error);
        if (outcome === 'requeued') notify({ ...COPY.requeued, tone: 'success' });
        else if (outcome === 'already-handled') notify({ ...COPY.alreadyHandled, tone: 'info' });
        else if (outcome === 'not-found') notify({ ...COPY.notFound, tone: 'warning' });
        if (outcome !== 'forbidden' && outcome !== 'failed') { setAsking(null); requeue.reset(); }
      },
    });
  };

  const columns = [
    { id: 'eventType', header: 'Event type', rowHeader: true, cell: (row) => <span className="text-mono">{row.eventType}</span> },
    { id: 'state', header: 'State', cell: (row) => <Badge tone={TONES[row.state]}>{COPY.stateLabels[row.state] ?? row.state}</Badge> },
    { id: 'aggregate', header: 'Record', cell: (row) => <span className="text-mono">{row.aggregateType} {row.aggregateId}</span> },
    { id: 'attempts', header: 'Attempts', align: 'end', cell: (row) => row.attempts },
    { id: 'lastError', header: 'Last error', cell: (row) => (row.lastError ? <span>{row.lastError}</span> : '—') },
    { id: 'nextAttemptAt', header: 'Next attempt', cell: (row) => when(row.nextAttemptAt) },
    { id: 'createdAt', header: 'Created', cell: (row) => when(row.createdAt) },
    ...(canRequeue
      ? [{
        id: 'actions',
        header: 'Actions',
        cell: (row) => (row.state === 'dead'
          ? <Button aria-label={`Requeue ${row.eventType} ${row.id}`} onClick={() => { requeue.reset(); setAsking(row); }}>Requeue</Button>
          : null),
      }]
      : []),
  ];

  const active = [
    params.state && { key: 'state', label: `State: ${COPY.stateLabels[params.state]}`, onRemove: () => setFilters({ state: '' }) },
    params.type && { key: 'type', label: `Type: ${params.type}`, onRemove: () => { setTypeText(''); setFilters({ type: '' }); } },
  ].filter(Boolean);
  const meta = list.data?.meta;
  const problem = requeueOutcome(requeue.error);

  return (
    <div className="stack">
      <p className="text-muted">{COPY.intro}</p>
      <FilterBar label="Event filters" active={active} onClearAll={isDefault ? undefined : clearAll}>
        <Select label="State" value={params.state} onChange={(event) => setFilters({ state: event.target.value })} options={STATE_OPTIONS} />
        <form className="inline" onSubmit={applyType} noValidate>
          <TextInput label="Event type" help="Exact type, for example order.placed." value={typeText} onChange={(event) => setTypeText(event.target.value)} error={typeError} autoComplete="off" spellCheck={false} />
          <Button type="submit">Apply</Button>
        </form>
        <Button icon="refresh" onClick={() => list.refetch()} pending={list.isFetching && !list.isPending} pendingLabel="Refreshing…">Refresh</Button>
      </FilterBar>

      <DataTable
        caption="Outbox events, newest first"
        columns={columns}
        rows={list.data?.items ?? []}
        getRowLabel={(row) => `${row.eventType} ${row.id}`}
        loading={list.isPending}
        error={list.error}
        onRetry={() => list.refetch()}
        empty={COPY.empty}
      />
      {meta && (
        <Pagination
          label="Event pages"
          page={meta.page}
          limit={meta.limit}
          total={meta.total}
          limitOptions={LIMIT_OPTIONS}
          disabled={list.isFetching}
          onPageChange={(page) => setFilters({ page })}
          onLimitChange={(limit) => setFilters({ limit })}
        />
      )}

      <ConfirmDialog
        open={Boolean(asking)}
        title={COPY.requeueTitle}
        tone="primary"
        confirmLabel="Requeue event"
        pendingLabel="Requeueing…"
        pending={requeue.isPending}
        onConfirm={confirm}
        onCancel={close}
      >
        <div className="stack">
          <p>{asking?.eventType} <span className="text-mono">{asking?.id}</span></p>
          <p>{COPY.requeueBody}</p>
          {problem === 'forbidden' && <Alert tone="danger" live="assertive">{COPY.forbidden}</Alert>}
          {problem === "failed" && <ErrorState error={requeue.error} />}
        </div>
      </ConfirmDialog>
    </div>
  );
}
