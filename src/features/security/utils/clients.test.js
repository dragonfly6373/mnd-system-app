import { describe, expect, it } from 'vitest';
import { GRANTABLE_SCOPES, orderScopes, validateClientId, validateScopes } from './clients.js';
import { clientProblem } from './clients-copy.js';

describe('client input rules', () => {
  it('accepts the IAM client id pattern and refuses the rest', () => {
    for (const ok of ['store-api', 'a1b', 'mini.app_1', ` ${'a'.repeat(64)} `]) expect(validateClientId(ok), ok).toBeNull();
    for (const bad of ['', '  ', 'ab', 'Store-API', '-abc', 'a'.repeat(65), 'has space', 'a/b']) expect(validateClientId(bad), bad).toEqual(expect.any(String));
  });

  it('needs at least one scope and orders them as the catalogue', () => {
    expect(validateScopes([])).toEqual(expect.any(String));
    expect(validateScopes(['x'])).toBeNull();
    expect(orderScopes(['iam.zalo_location.resolve', 'iam.store_directory.write'])).toEqual(['iam.store_directory.write', 'iam.zalo_location.resolve']);
    expect(GRANTABLE_SCOPES.map((s) => s.value)).toHaveLength(5);
  });

  it('explains each refusal by its status kind', () => {
    expect(clientProblem({ kind: 'conflict' })).toMatch(/already exists/);
    expect(clientProblem({ kind: 'forbidden' })).toMatch(/permission/);
    expect(clientProblem({ kind: 'validation', message: 'scopes: bad' })).toMatch(/scopes: bad/);
    expect(clientProblem({ kind: 'not-found' }, { rotating: true })).toMatch(/Mini App/);
    expect(clientProblem({ kind: 'server' })).toBeNull();
  });
});
