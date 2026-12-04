import { useMutation } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { confirmMfaEnrollment, rotateRecoveryCodes, startMfaEnrollment } from '../api/mfa-api.js';

/**
 * The three MFA setup writes. Secrets never reach a TanStack cache (RULES §8, SYS-019 convention): the setup key and the
 * recovery codes are handed to the component through `onEnrollment` / `onCodes` INSIDE the mutation function, and the
 * result kept by the mutation is stripped of them. `gcTime: 0` drops the mutation as soon as nothing observes it.
 * Mutations never retry (RULES §9).
 */
export function useMfaSetup({ onEnrollment, onCodes }) {
  const api = useApiClient();
  const options = { gcTime: 0, retry: false };

  const start = useMutation({
    ...options,
    mutationFn: async () => {
      const { secret, otpauthUri, ...rest } = await startMfaEnrollment(api);
      onEnrollment({ ...rest, secret, otpauthUri });
      return rest;
    },
  });
  const confirm = useMutation({
    ...options,
    mutationFn: async ({ factorId, code }) => {
      const { codes, factorId: confirmedId } = await confirmMfaEnrollment(api, { factorId, code });
      onCodes({ codes, source: 'enrollment' });
      return { factorId: confirmedId, count: codes.length };
    },
  });
  const rotate = useMutation({
    ...options,
    mutationFn: async () => {
      const { codes, factorId } = await rotateRecoveryCodes(api);
      onCodes({ codes, source: 'rotation' });
      return { factorId, count: codes.length };
    },
  });
  return { start, confirm, rotate };
}
