import { Badge } from '@common/components/ui/Badge.jsx';
import { useServiceHealth } from '../hooks/useServiceHealth.js';

/**
 * Footer chip for the backend's liveness (SYS-017). The text carries the state; the tone only reinforces it.
 * "Reachable" means the service process answers `ok`: it says nothing about the database or other services.
 */
export function ServiceStatusChip() {
  const { data, isPending, isError, isFetching } = useServiceHealth();
  let tone = 'neutral';
  let text = 'Checking the service…';
  if (!isPending && data === true) {
    tone = 'success';
    text = 'Service reachable';
  } else if (!isPending && (isError || data === false)) {
    tone = 'danger';
    text = 'Service not responding';
  }
  return (
    <span role="status" aria-live="polite" aria-busy={isFetching && isPending}>
      <Badge tone={tone}>{text}</Badge>
    </span>
  );
}
