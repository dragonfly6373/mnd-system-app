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
import { PublishableKeysPage } from '@features/security';
import { UiDefaultsPage } from '@features/system';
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
  '/security/publishable-keys': PublishableKeysPage,
  [IAM_PATHS.accessDenied]: AccessDeniedPage,
  [IAM_PATHS.enrollMfa]: EnrollMfaPage,
};

function toChild(entry) {
  const Page = entry.unavailable ? null : pageComponents[entry.path];
  const body = entry.unavailable ? <UnavailablePage route={entry} /> : Page ? <Page /> : <UnavailablePage route={{ unavailable: { reason: 'This page is not built yet.', request: 'planned task' } }} />;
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
export function buildRoutes() {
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
                    ...protectedRoutes.map(toChild),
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
