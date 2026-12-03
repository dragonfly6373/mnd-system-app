import { QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@common/components/feedback/ErrorBoundary.jsx';
import { NotificationProvider } from '@common/components/notifications/NotificationProvider.jsx';
import { ApiClientProvider } from '@common/api/ApiClientProvider.jsx';
import { SessionProvider, StepUpProvider } from '@features/iam';

/** App-wide providers: error boundary, server state, the HTTP client, toasts, the session and the step-up dialog. */
export function AppProviders({ services, children }) {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={services.queryClient}>
        <ApiClientProvider client={services.api}>
          <NotificationProvider>
            <SessionProvider store={services.sessionStore}>
              <StepUpProvider>{children}</StepUpProvider>
            </SessionProvider>
          </NotificationProvider>
        </ApiClientProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
