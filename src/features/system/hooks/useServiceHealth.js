import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { fetchLiveness, healthKey } from '../api/health-api.js';

/** Read when the footer mounts and again on window focus (query default); no polling (user decision 2026-12-04 (follow-up 6)). */
export function useServiceHealth() {
  const api = useApiClient();
  return useQuery({
    queryKey: healthKey(),
    queryFn: ({ signal }) => fetchLiveness(api, { signal }),
    staleTime: 30_000,
    retry: false, // a failed liveness read is the answer, not something to retry quietly
  });
}
