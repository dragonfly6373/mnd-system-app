import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { fetchCurrentIdentity, toGrants } from '../api/current-identity-api.js';
import { currentIdentityKey } from '../api/identity-keys.js';
import { SessionStatus } from '../utils/session-store.js';
import { useSession } from './session-context.js';

const IDENTITY_STALE_MS = 60_000;
const UNKNOWN_GRANTS = Object.freeze({ known: false, platform: new Set() });

/**
 * The signed-in person's identity from GET /iam/me: `{ me, grants, isLoading, error, refetch }`.
 * `me` is null until it loads, and while signed out. The key includes the session's identity, and the query cache
 * is cleared whenever a session ends (see src/app).
 */
export function useCurrentIdentity() {
  const api = useApiClient();
  const { status, authIdentityId } = useSession();
  const enabled = status === SessionStatus.AUTHENTICATED;
  const query = useQuery({
    queryKey: [...currentIdentityKey(), authIdentityId],
    queryFn: ({ signal }) => fetchCurrentIdentity(api, { signal }),
    enabled,
    staleTime: IDENTITY_STALE_MS,
  });
  const me = enabled ? (query.data ?? null) : null;
  const grants = useMemo(() => (me ? toGrants(me) : UNKNOWN_GRANTS), [me]);
  return {
    me,
    grants,
    isLoading: enabled && query.isPending,
    error: enabled ? query.error : null,
    refetch: query.refetch,
  };
}
