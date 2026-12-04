// The default app runtime (services + router), created ONCE per page load.
//
// React StrictMode runs `useState` initialisers twice in development. Creating the services (and starting the session
// store, which exchanges the single-use `/auth/callback` code) inside such an initialiser started two session stores,
// so the code could be exchanged twice and the kept store might be the failed one. Creating them here, outside React,
// and starting them from the cached runtime makes the callback processing happen exactly once per page load, with
// StrictMode left on (review finding, run 8).
import { createAppRouter } from './routes/router.jsx';
import { createAppServices } from './services.js';

let runtime = null;
let browserRouter = null;

/** The browser router, created once per page load (a test that injects only services gets this one). */
export function getAppRouter() {
  browserRouter ??= createAppRouter();
  return browserRouter;
}

/** @returns {{ services: ReturnType<typeof createAppServices>, router: ReturnType<typeof createAppRouter> }} */
export function getAppRuntime() {
  if (!runtime) {
    const services = createAppServices();
    // The issuer redirect must be processed before the first render, or the guards would send /auth/callback to sign-in.
    startSession(services);
    runtime = { services, router: getAppRouter() };
  }
  return runtime;
}

/** Starts the session store for the current page URL. The store itself ignores a second call. */
export function startSession(services) {
  void services.sessionStore.start({
    url: new URL(globalThis.location.href),
    replaceUrl: (path) => globalThis.history.replaceState(null, '', path),
  });
}

/** Test only: forget the cached runtime. */
export function resetAppRuntimeForTests() {
  runtime = null;
  browserRouter = null;
}
