import { Alert } from '@common/components/ui/Alert.jsx';
import { ErrorState } from '@common/components/feedback/ErrorState.jsx';
import { isApiRequestError } from '@common/api/api-error.js';
import { clientProblem } from '../utils/clients-copy.js';

/** Why a guarded client write did not happen. A cancelled verification is not an error of the server. */
export function ClientProblem({ error, rotating = false }) {
  if (!error) return null;
  if (error.name === 'StepUpCancelledError') return <Alert tone="warning">Verification was cancelled. Nothing was changed.</Alert>;
  const hint = isApiRequestError(error) ? clientProblem(error, { rotating }) : null;
  if (hint) return <Alert tone="danger" live="assertive"><p>{hint}</p></Alert>;
  return <ErrorState error={error} />;
}
