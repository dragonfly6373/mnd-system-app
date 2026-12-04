import { Suspense } from 'react';
import { createBrowserRouter, Outlet } from 'react-router';
import { LoadingState } from '@common/components/feedback/LoadingState.jsx';
import {
  AccessDeniedPage,
  CallbackRoute,
  EnrollMfaPage,
  IAM_PATHS,
  RequireAccess,
  RequireSession,
  SignInPage,
  SignInRoute,
} from '@features/iam';
import { OperationalLayout } from '../layouts/OperationalLayout.jsx';
import { ClientsPage, MfaResetPage, PublishableKeysPage } from '@features/security';
import { EventsPage, UiDefaultsPage } from '@features/system';
import { HomePage } from '../pages/HomePage.jsx';
import { NotFoundPage } from '../pages/NotFoundPage.jsx';
import { RootErrorPage, RouteErrorPage } from '../pages/RouteErrorPage.jsx';
import { UnavailablePage } from '../pages/UnavailablePage.jsx';
import { protectedRoutes } from './route-table.js';

// A feature delivers a page by exporting it from its index.js and registering it here by path, lazily
// (`'/workflows': lazy(() => import('@features/system').then((m) => ({ default: m.WorkflowsPage})))`).
const pageComponents = {
  '/': HomePage,
  '/ui-defaults': UiDefaultsPage,
  '/events': EventsPage,
  '/security/publishable-keys': PublishableKeysPage,
  '/security/clients': ClientsPage,
  '/security/mfa-reset': MfaResetPage,
  [IAM_PATHS.accessDenied]: AccessDeniedPage,
  [IAM_PATHS.enrollMfa]: EnrollMfaPage,
};

// A route that is reachable (its switch is on) but whose screen is not built yet shows this, not a blank or broken page.
const PLANNED_SCREEN = Object.freeze({ reason: 'This screen is planned and not built yet.', request: 'planned task (see the roadmap)' });

function toChild(entry) {
  const Page = entry.unavailable ? null : pageComponents[entry.path];
  const body = entry.unavailable ? <UnavailablePage route={entry} /> : Page ? <Page /> : <UnavailablePage route={{ unavailable: PLANNED_SCREEN }} />;
  return {
    path: entry.path === '/' ? undefined : entry.path.slice(1),
    index: entry.path === '/' ? true : undefined,
    element: (
      <RequireAccess rule={entry.access}>
        <Suspense fallback={<LoadingState />}>{body}</Suspense>
      </RequireAccess>
    ),
    handle: { route: entry, title: entry.title },
  };
}

/** The route tree. Exported so tests can build a memory router from the same definition. */
export function buildRoutes(routeList = protectedRoutes) {
  return [
    {
      element: <Outlet />,
      errorElement: <RootErrorPage />,
      children: [
        { path: IAM_PATHS.signIn.slice(1), element: <SignInRoute><SignInPage /></SignInRoute> },
        { path: IAM_PATHS.callback.slice(1), element: <CallbackRoute /> },
        {
          element: <RequireSession />,
          children: [
            {
              element: <OperationalLayout />,
              children: [
                {
                  // Pathless boundary: a failing page renders its error inside the shell, so navigation stays usable.
                  errorElement: <RouteErrorPage />,
                  children: [
                    ...routeList.map(toChild),
                    { path: '*', element: <NotFoundPage />, handle: { title: 'Page not found' } },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  ];
}

export function createAppRouter() {
  return createBrowserRouter(buildRoutes());
}
