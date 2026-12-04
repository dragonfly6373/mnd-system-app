import { useMutation } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { StepUpAction, useStepUp } from '@features/iam';
import { mfaResetStepUpTarget, resetMfa } from '../api/mfa-reset-api.js';

/** The guarded reset: one single-use proof (PLATFORM_ROLE_CHANGE, target `mfa-reset:<id>`) per call. */
export function useMfaReset() {
  const api = useApiClient();
  const { withStepUp } = useStepUp();
  return useMutation({
    mutationFn: (identityId) => withStepUp((headers) => resetMfa(api, identityId, { headers }), {
      action: StepUpAction.PLATFORM_ROLE_CHANGE,
      targetRef: mfaResetStepUpTarget(identityId),
    }),
  });
}
