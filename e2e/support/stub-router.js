// Pure matcher behind the Playwright fake backend (e2e/support/backend.js), kept free of Playwright so a Vitest
// test can prove the strict rule: a call without an answer is recorded and the test fixture fails it.
export function createStubRouter() {
  const handlers = new Map();
  const calls = [];
  const unexpected = [];
  return {
    calls,
    unexpected,
    set(key, handler) {
      handlers.set(key, handler);
    },
    /** @returns the registered handler for "METHOD /path", or undefined (the call is then recorded as unexpected). */
    match(method, path) {
      const key = `${method.toUpperCase()} ${path}`;
      calls.push(key);
      const handler = handlers.get(key);
      if (!handler) unexpected.push(key);
      return handler;
    },
  };
}
