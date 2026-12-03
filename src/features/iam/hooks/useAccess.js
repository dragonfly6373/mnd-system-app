import { useCallback } from 'react';
import { evaluateAccess } from '../utils/access.js';
import { useCurrentIdentity } from './useCurrentIdentity.js';

/**
 * Grants plus `evaluate(rule)`: 'allowed' | 'unverified' | 'denied'. Grants are 'unverified' (unknown) only while
 * /iam/me loads or when it failed; the UI then lets the person through and the backend's 403 decides.
 */
export function useAccess() {
  const { me, grants, isLoading } = useCurrentIdentity();
  const evaluate = useCallback((rule) => evaluateAccess(rule, grants), [grants]);
  return { me, grants, evaluate, isLoading };
}
