import { useMutation } from '@tanstack/react-query';
import { useApiClient } from '@common/api/ApiClientProvider.jsx';
import { StepUpAction, useStepUp } from '@features/iam';
import { clientStepUpTarget, registerMiniAppClient, registerServiceClient, rotateClientSecret } from '../api/clients-api.js';

/**
 * The three guarded client writes. Each mints its own single-use proof (PLATFORM_ROLE_CHANGE, target `client:<id>`) through
 * `withStepUp`. `onSecret` receives `{ clientId, secret }`; the result handed to TanStack (and kept in its mutation cache)
 * has the secret removed, so the secret lives only in the state of the component that shows it. There is no list to refresh.
 */
export function useClientMutations({ onSecret }) {
  const api = useApiClient();
  const { withStepUp } = useStepUp();
  const scope = (clientId) => ({ action: StepUpAction.PLATFORM_ROLE_CHANGE, targetRef: clientStepUpTarget(clientId) });
  const handOver = ({ clientSecret, ...rest }) => {
    onSecret({ clientId: rest.clientId, secret: clientSecret });
    return rest;
  };

  const registerService = useMutation({
    mutationFn: async (input) => handOver(await withStepUp((headers) => registerServiceClient(api, input, { headers }), scope(input.clientId))),
  });
  const registerMiniApp = useMutation({
    mutationFn: (input) => withStepUp((headers) => registerMiniAppClient(api, input, { headers }), scope(input.clientId)),
  });
  const rotate = useMutation({
    mutationFn: async (clientId) => handOver(await withStepUp((headers) => rotateClientSecret(api, clientId, { headers }), scope(clientId))),
  });
  return { registerService, registerMiniApp, rotate };
}
