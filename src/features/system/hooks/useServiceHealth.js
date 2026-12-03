import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { fetchLiveness, healthKey } from '../api/health-api.js';

/**
 * Read when the footer mounts and again on window focus (query default); no polling (user decision 2026-12-04 (follow-up 6)).
 * The query function deliberately does not use the abort signal: under React StrictMode (dev) the footer mounts, unmounts
 * and mounts again, and a consumed signal makes TanStack Query cancel the first read and start a second one. Without
 * it the first read is shared, so there is one `GET /health` per mount (the liveness read is tiny and has no side effect).
 */
export function useServiceHealth() {
  const api = useApiClient();
  return useQuery({
    queryKey: healthKey(),
    queryFn: () => fetchLiveness(api),
    staleTime: 30_000,
    retry: false, // a failed liveness read is the answer, not something to retry quietly
  });
}
