import { useInfiniteQuery } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { listStores, STORE_PAGE_SIZE, storeKeys } from '../api/stores-api.js';

/**
 * Stores matching `q`, loaded a page at a time ("load more"). `enabled` false = nothing requested (the picker is closed).
 * Always read fresh; pages already loaded stay while a new page loads.
 */
export function useStores(q, { enabled = true } = {}) {
  const api = useApiClient();
  return useInfiniteQuery({
    queryKey: storeKeys.list({ q }),
    queryFn: ({ pageParam, signal }) => listStores(api, { q, page: pageParam, limit: STORE_PAGE_SIZE }, { signal }),
    initialPageParam: 0,
    getNextPageParam: (last) => ((last.meta.page + 1) * last.meta.limit < last.meta.total ? last.meta.page + 1 : undefined),
    enabled,
    staleTime: 0,
  });
}
