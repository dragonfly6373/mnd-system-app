import { RouterProvider } from 'react-router';
import { AppProviders } from './AppProviders.jsx';
import { getAppRouter, getAppRuntime, startSession } from './runtime.js';

/**
 * Services and router come from the module-level runtime (created once per page load, see runtime.js), so StrictMode's
 * double initialisation cannot start two sessions. Tests pass their own `services` and usually a `router` (a memory router
 * over buildRoutes()); the session store ignores a repeated `start`, so StrictMode is harmless for them too.
 * @param {object} props
 */
export default function App({ services: provided, router: providedRouter }) {
  const runtime = provided ? { services: provided, router: providedRouter ?? getAppRouter() } : getAppRuntime();
  if (provided) startSession(provided);
  return (
    <AppProviders services={runtime.services}>
      <RouterProvider router={runtime.router} />
    </AppProviders>
  );
}
