import { Outlet, useMatches } from 'react-router';

/** Stand-in for the application shell (SYS-009 replaces it): renders the page title from the route table. */
export function OperationalLayout() {
  const route = useMatches().map((m) => m.handle?.route).findLast(Boolean);
  return (
    <main id="main-content">
      <h1>{route?.title ?? 'MND System'}</h1>
      <Outlet />
    </main>
  );
}
