import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { eventKeys, listEvents, requeueEvent } from '../api/events-api.js';

/** One page of the outbox. Always read fresh; the previous page stays visible while the next one loads. */
export function useEventList(params) {
  const api = useApiClient();
  return useQuery({
    queryKey: eventKeys.list(params),
    queryFn: ({ signal }) => listEvents(api, params, { signal }),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
}

/** Requeue one dead event. Whatever the answer (also 404 and 409), the list is reloaded so it shows the server's state. */
export function useRequeueEvent() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => requeueEvent(api, id),
    onSettled: () => queryClient.invalidateQueries({ queryKey: eventKeys.lists() }),
  });
}
