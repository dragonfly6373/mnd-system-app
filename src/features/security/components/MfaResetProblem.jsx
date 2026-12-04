import { Alert } from '@common/components/ui/Alert.jsx';
import { ErrorState } from '@common/components/feedback/ErrorState.jsx';
import { isApiRequestError } from '@common/api/api-error.js';
import { resetProblem } from '../utils/mfa-reset.js';

/** Why the reset did not happen. A cancelled verification is not an error of the server. */
export function MfaResetProblem({ error }) {
  if (!error) return null;
  if (error.name === 'StepUpCancelledError') return <Alert tone="warning">Verification was cancelled. Nothing was changed.</Alert>;
  const hint = isApiRequestError(error) ? resetProblem(error) : null;
  if (hint) return <Alert tone="danger" live="assertive"><p>{hint}</p></Alert>;
  return <ErrorState error={error} />;
}
