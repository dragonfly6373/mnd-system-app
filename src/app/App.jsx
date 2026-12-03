import { useState } from 'react';
import { AppProviders } from './AppProviders.jsx';
import { AuthGate } from './AuthGate.jsx';
import { createAppServices } from './services.js';

/** @param {{ services?: ReturnType<typeof createAppServices> }} props  Tests pass their own services. */
export default function App({ services: provided }) {
  const [services] = useState(() => provided ?? createAppServices());
  return (
    <AppProviders services={services}>
      <AuthGate />
    </AppProviders>
  );
}
