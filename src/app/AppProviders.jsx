import { QueryClientProvider } from '@tanstack/react-query';
import { ApiClientProvider } from '@common/api/ApiClientProvider.jsx';
import { SessionProvider } from '@features/iam';

/** App-wide providers: server state, the HTTP client and the session. */
export function AppProviders({ services, children }) {
  return (
    <QueryClientProvider client={services.queryClient}>
      <ApiClientProvider client={services.api}>
        <SessionProvider store={services.sessionStore}>{children}</SessionProvider>
      </ApiClientProvider>
    </QueryClientProvider>
  );
}
