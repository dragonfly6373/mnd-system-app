import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { dashboardSummaryKey, fetchDashboardSummary } from '../api/dashboard-api.js';

/** Refetches on window focus (the query default), never polls (user decision 2026-12-04 (follow-up 6)). `enabled` is false while the grants are unknown or empty. */
export function useDashboardSummary({ enabled }) {
  const api = useApiClient();
  return useQuery({
    queryKey: dashboardSummaryKey(),
    queryFn: ({ signal }) => fetchDashboardSummary(api, { signal }),
    enabled,
    staleTime: 30_000,
  });
}
