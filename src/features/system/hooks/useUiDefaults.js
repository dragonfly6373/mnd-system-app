import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { deleteSystemDefault, fetchEffectiveConfiguration, listSystemDefaults, saveSystemDefault, targetKey, uiDefaultsKeys } from '../api/ui-defaults-api.js';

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
  const queryClient = useQueryClient();
  // The list of existing defaults changes with a save or a removal (a different query from the effective read, so no clash).
  const refreshList = () => queryClient.invalidateQueries({ queryKey: uiDefaultsKeys.lists() });
  const save = useMutation({ mutationFn: (configuration) => saveSystemDefault(api, target, configuration), onSuccess: refreshList });
  const remove = useMutation({ mutationFn: () => deleteSystemDefault(api, target), onSuccess: refreshList });
  return { save, remove };
}

/** The zones or entities that have a system default (SR-07), for the chosen kind. Always read fresh. */
export function useSystemDefaultsList(kind) {
  const api = useApiClient();
  return useQuery({
    queryKey: uiDefaultsKeys.list({ kind }),
    queryFn: ({ signal }) => listSystemDefaults(api, kind, { signal }),
    staleTime: 0,
  });
}
