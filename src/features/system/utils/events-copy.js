// Operator-facing wording of the event outbox screen (kept out of the JSX so a translation is a data change).
export const COPY = Object.freeze({
  intro:
    'Events are the platform’s outgoing messages to its own consumers. A dead event ran out of delivery attempts. Requeueing puts it back in line with its attempts reset; consumers that already handled it are not called again.',
  stateLabels: { pending: 'Pending', processed: 'Processed', dead: 'Dead' },
  empty: 'No events match these filters.',
  requeueTitle: 'Requeue this event?',
  requeueBody: 'The event goes back to pending with its attempts reset and is delivered again soon. Consumers that already handled it are not called again. The requeue is recorded in the audit log.',
  requeued: { title: 'Event requeued', body: 'It is pending again.' },
  alreadyHandled: { title: 'Already handled', body: 'This event is no longer dead, so nothing was changed. The list was reloaded.' },
  notFound: { title: 'Event not found', body: 'It no longer exists. The list was reloaded.' },
  forbidden: 'You do not have permission to requeue events.',
});
