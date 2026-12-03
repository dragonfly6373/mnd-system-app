import { useState } from 'react';
import { RouterProvider } from 'react-router';
import { AppProviders } from './AppProviders.jsx';
import { createAppRouter } from './routes/router.jsx';
import { createAppServices } from './services.js';

/**
 * @param {object} props  Tests pass their own `services` and `router` (a memory router over buildRoutes()).
 */
export default function App({ services: provided, router: providedRouter }) {
  const [state] = useState(() => {
    const services = provided ?? createAppServices();
    // The issuer redirect must be processed before the first render, or the guards would send /auth/callback to sign-in.
    services.sessionStore.start({
      url: new URL(globalThis.location.href),
      replaceUrl: (path) => globalThis.history.replaceState(null, '', path),
    });
    return { services, router: providedRouter ?? createAppRouter() };
  });
  return (
    <AppProviders services={state.services}>
      <RouterProvider router={state.router} />
    </AppProviders>
  );
}
