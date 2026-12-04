import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { StepUpAction, useStepUp } from '@features/iam';
import {
  createPublishableKey,
  listPublishableKeys,
  publishableKeyKeys,
  revokePublishableKey,
  updatePublishableKeyChannels,
} from '../api/publishable-keys-api.js';

/** The keys of one typed store. `storeId` null = nothing asked yet. Always read fresh. */
export function usePublishableKeys(storeId) {
  const api = useApiClient();
  return useQuery({
    queryKey: storeId ? publishableKeyKeys.list({ storeId }) : [...publishableKeyKeys.all, 'idle'],
    queryFn: ({ signal }) => listPublishableKeys(api, storeId, { signal }),
    enabled: Boolean(storeId),
    staleTime: 0,
    gcTime: 0,
  });
}

/**
 * The three guarded writes. Each runs through step-up (STORE_SETTINGS_CHANGE, target = the store id) and refreshes the
 * list when it succeeds. `onToken` receives the one-time token; the mutation result handed to TanStack (and kept in its
 * mutation cache) has the token removed, so the secret lives only in the state of the component that shows it.
 */
export function usePublishableKeyMutations(storeId, { onToken }) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const { withStepUp } = useStepUp();
  const scope = { action: StepUpAction.STORE_SETTINGS_CHANGE, targetRef: storeId };
  const refresh = () => queryClient.invalidateQueries({ queryKey: publishableKeyKeys.lists() });

  const create = useMutation({
    mutationFn: async (input) => {
      const { token, ...rest } = await withStepUp((headers) => createPublishableKey(api, storeId, input, { headers }), scope);
      onToken({ token, redacted: rest.redacted, title: rest.title });
      return rest;
    },
    onSuccess: refresh,
  });
  const update = useMutation({
    mutationFn: ({ keyId, ...change }) => withStepUp((headers) => updatePublishableKeyChannels(api, storeId, keyId, change, { headers }), scope),
    onSuccess: refresh,
  });
  const revoke = useMutation({
    mutationFn: (keyId) => withStepUp((headers) => revokePublishableKey(api, storeId, keyId, { headers }), scope),
    onSuccess: refresh,
  });
  return { create, update, revoke };
}
