import { useMutation, useQuery } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { deleteSystemDefault, fetchEffectiveConfiguration, saveSystemDefault, targetKey } from '../api/ui-defaults-api.js';

/** Reads the caller's effective configuration for a typed zone or entity. `target` null = nothing asked yet. Always read fresh. */
export function useEffectiveConfiguration(target) {
  const api = useApiClient();
  return useQuery({
    queryKey: target ? targetKey(target) : ['system-ui-defaults', 'idle'],
    queryFn: ({ signal }) => fetchEffectiveConfiguration(api, target, { signal }),
    enabled: Boolean(target),
    staleTime: 0,
    gcTime: 0,
  });
}

/**
 * Writes and removals: the answer of the server is what the screen shows afterwards (the saved view, or the removal).
 * They do not refetch: the effective read can be the caller's own configuration, which would replace what was just typed.
 */
export function useSystemDefaultMutations(target) {
  const api = useApiClient();
  const save = useMutation({ mutationFn: (configuration) => saveSystemDefault(api, target, configuration) });
  const remove = useMutation({ mutationFn: () => deleteSystemDefault(api, target) });
  return { save, remove };
}
