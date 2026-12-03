# React SPA System Architecture & Page Routing Specification (`system-webapp`)

This document describes the proposed frontend architecture, routing, security boundaries, domain views, and backend API contracts for the `system-webapp` administrative SPA. Code samples and directory trees illustrate the intended structure.

## 1. Architectural Overview & Foundational Principles

### 1.1 SPA Blueprint & Technology Stack

The `system-webapp` platform functions as the enterprise operational engine and administrative control plane for the `com.mnd.store` cloud-native modular monolith. Configured as a Single Page Application (SPA), it provides system operators, security administrators, and IT personnel with operational visibility, transaction governance, and system maintenance capabilities.

The platform architecture is built upon the following technological foundation:

| Component Category | Technology Choice & Specification |
| --- | --- |
| **Core Library** | **React 18+** (Functional Component Paradigm, Hooks, Concurrent Rendering Engine) |
| **Routing** | **React Router v6** (Data Routers, Nested Declarative Route Trees, Code-Splitting via `React.lazy()`) |
| **Server State Management** | **TanStack Query v5** (Async Caching, Structural Sharing, Background Polling, Optimistic Invalidation) |
| **Global Client State** | **Zustand / React Context** (Transient UI Slices: Active Drawers, Theme Tokens, Auth Lifecycle State) |
| **Styling & UI Tokens** | **Tailwind CSS & CSS-in-JS Tokens** (WCAG 2.1 AA Compliant Accessible Tokens, Design System Primitives) |

#### Gateway Interface & Standard Envelope Contracts

The SPA interfaces with the backend API Gateway via administrative REST endpoints rooted at `/api/v1/sys/*`. The client enforces Data Transfer Object (DTO) contracts on all API interactions. Direct access to raw JPA entities is strictly forbidden at the API Gateway boundary. All network payloads adhere to the standard envelope wrapper:

```json
{
  "data": {},
  "meta": {
    "total": 0,
    "page": 0,
    "limit": 0,
    "cursor": "optional_cursor_string"
  },
  "errors": [
    {
      "code": "DOMAIN_ERROR_CODE",
      "message": "Human readable error message"
    }
  ]
}
```

To enforce end-to-end type safety, the core client API interfaces are defined in `/src/types/api.ts`:

```typescript
// /src/types/api.ts

export interface ApiMeta {
  total: number;
  page: number;
  limit: number;
  cursor?: string;
}

export interface ApiError {
  code: string;
  message: string;
  field?: string;
}

export interface ApiResponse<T> {
  data: T;
  meta?: ApiMeta;
  errors?: ApiError[];
}

export interface QueryFilterParams {
  page?: number;
  limit?: number;
  sort?: string;
  order?: 'asc' | 'desc';
  search?: string;
  [key: string]: unknown;
}
```

### 1.2 Security Boundaries & Governance Rules

The platform enforces security boundaries in alignment with backend Identity & Access Management (IAM) specifications:

- **JWT & Secret Key Handling**: Admin users authenticate via bearer JWTs issued by `/auth/login`. Privileged administrative endpoints requiring backend system access inject either valid Admin JWTs or cryptographic secret keys (validated against the `api_key` persistence layer) into the `Authorization` or `X-System-Api-Key` headers.
- **Partial-JWT & MFA Enforcement**: Users with multi-factor authentication enabled receive a restricted partial-JWT (`mfa_pending: true`) upon initial credential validation. Route guards halt navigation and block access to protected `/admin/*` routes while an `auth_mfa_factor` validation step is pending.
- **Super-Admin RBAC Rule**: Mutating HTTP verbs (`POST`, `PUT`, `PATCH`, `DELETE`) across administrative paths are restricted to elevated administrative roles (`SUPER_ADMIN`). Read-only operations (`GET`) are accessible to operational roles (`SYSTEM_OPERATOR`). Channel and tenant isolation boundaries are preserved across all request contexts.

#### Client Authentication State Machine & MFA Lifecycle

The authentication state store (`/src/store/useAuthStore.ts`) manages user access lifecycle transitions across three states: `UNAUTHENTICATED`, `MFA_PENDING`, and `FULLY_AUTHENTICATED`.

```text
  [ User Submits Credentials ]
               │
               ▼
   ┌───────────────────────┐
   │    UNAUTHENTICATED    │
   └───────────┬───────────┘
               │
      Valid Primary Auth
               │
     ┌─────────┴─────────┐
     │                   │
  MFA Required?      No MFA
     │                   │
     ▼                   ▼
┌───────────────┐ ┌────────────────────┐
│  MFA_PENDING  │ │ FULLY_AUTHENTICATED│
└───────┬───────┘ └────────────────────┘
        │                   ▲
 Valid MFA Code             │
        └───────────────────┘
```

```typescript
// /src/store/useAuthStore.ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export type AuthStatus = 'UNAUTHENTICATED' | 'MFA_PENDING' | 'FULLY_AUTHENTICATED';

export interface UserClaims {
  sub: string;
  email: string;
  roles: string[];
  mfaCompleted: boolean;
}

interface AuthState {
  status: AuthStatus;
  token: string | null;
  partialToken: string | null;
  user: UserClaims | null;
  setPartialToken: (token: string) => void;
  setAuthenticated: (token: string, user: UserClaims) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      status: 'UNAUTHENTICATED',
      token: null,
      partialToken: null,
      user: null,

      setPartialToken: (partialToken: string) =>
        set({
          status: 'MFA_PENDING',
          partialToken,
          token: null,
          user: null,
        }),

      setAuthenticated: (token: string, user: UserClaims) =>
        set({
          status: 'FULLY_AUTHENTICATED',
          token,
          partialToken: null,
          user,
        }),

      logout: () =>
        set({
          status: 'UNAUTHENTICATED',
          token: null,
          partialToken: null,
          user: null,
        }),
    }),
    {
      name: 'sys_auth_session',
      storage: createJSONStorage(() => sessionStorage),
    }
  )
);
```

## 2. Directory Structure & Modular Project Layout

### 2.1 Feature-Sliced SPA Directory Blueprint

The frontend codebase is organized using a feature-sliced modular layout under `/src`, mapping to backend domain ownership (`modules/iam`, `modules/system`, `modules/storeconfig`, `modules/payment`, `modules/oms`).

```text
system-webapp/
├── public/
│   └── favicon.ico
├── src/
│   ├── app/
│   │   ├── providers/
│   │   │   ├── AuthProvider.tsx
│   │   │   ├── QueryProvider.tsx
│   │   │   └── ThemeProvider.tsx
│   │   ├── router/
│   │   │   ├── AppRouter.tsx
│   │   │   └── routes.tsx
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── assets/
│   │   ├── icons/
│   │   └── styles/
│   │       └── globals.css
│   ├── components/
│   │   ├── auth/
│   │   │   ├── RequireAuth.tsx
│   │   │   ├── RequireMfa.tsx
│   │   │   └── RequireRole.tsx
│   │   ├── data-display/
│   │   │   ├── Badge.tsx
│   │   │   ├── DataTable.tsx
│   │   │   ├── JSONViewer.tsx
│   │   │   └── StatusPill.tsx
│   │   ├── feedback/
│   │   │   ├── ErrorState.tsx
│   │   │   ├── ForbiddenPage.tsx
│   │   │   ├── LoadingSpinner.tsx
│   │   │   ├── NotFoundPage.tsx
│   │   │   └── ToastContainer.tsx
│   │   ├── inputs/
│   │   │   ├── Button.tsx
│   │   │   ├── Input.tsx
│   │   │   └── Select.tsx
│   │   └── layout/
│   │       ├── Drawer.tsx
│   │       ├── Modal.tsx
│   │       └── PageHeader.tsx
│   ├── features/
│   │   ├── global-settings/
│   │   │   ├── api/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── pages/
│   │   │   │   ├── NotificationsPage.tsx
│   │   │   │   ├── PaymentProvidersPage.tsx
│   │   │   │   └── TaxProvidersPage.tsx
│   │   │   └── types/
│   │   ├── iam/
│   │   │   ├── api/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── pages/
│   │   │   │   ├── ApiKeysPage.tsx
│   │   │   │   ├── InvitesPage.tsx
│   │   │   │   ├── LoginPage.tsx
│   │   │   │   ├── MfaChallengePage.tsx
│   │   │   │   ├── MfaEnforcementPage.tsx
│   │   │   │   ├── RolesPage.tsx
│   │   │   │   └── UsersPage.tsx
│   │   │   └── types/
│   │   ├── indexing-migrations/
│   │   │   ├── api/
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── pages/
│   │   │   │   ├── MigrationsPage.tsx
│   │   │   │   └── SearchIndexSyncPage.tsx
│   │   │   └── types/
│   │   └── workflows/
│   │       ├── api/
│   │       ├── components/
│   │       │   └── SagaStepTimeline.tsx
│   │       ├── hooks/
│   │       ├── pages/
│   │       │   ├── WorkflowDetailPage.tsx
│   │       │   └── WorkflowsDashboardPage.tsx
│   │       └── types/
│   ├── layouts/
│   │   ├── AdminConsoleLayout.tsx
│   │   ├── AuthLayout.tsx
│   │   └── DrawerLayoutShell.tsx
│   ├── services/
│   │   ├── api/
│   │   │   ├── client.ts
│   │   │   ├── endpoints.ts
│   │   │   └── interceptors.ts
│   │   └── auth/
│   │       └── tokenService.ts
│   ├── store/
│   │   ├── useAuthStore.ts
│   │   ├── useToastStore.ts
│   │   └── useUIStore.ts
│   └── types/
│       ├── api.ts
│       ├── auth.ts
│       └── models.ts
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## 3. State Management & API Integration Strategy

### 3.1 Server State & Async Polling Paradigm

Server state management is implemented via TanStack Query v5 to streamline background data synchronization, client-side caching, and optimistic mutations.

#### Query Key Factory Standard

To maintain deterministic cache invalidation boundaries across backend domains, all query keys are structured hierarchically:

```typescript
// /src/services/api/queryKeys.ts

export const queryKeys = {
  sys: {
    all: ['sys'] as const,
    iam: {
      users: (filters?: Record<string, unknown>) => ['sys', 'iam', 'users', filters] as const,
      user: (id: string) => ['sys', 'iam', 'users', id] as const,
      roles: () => ['sys', 'iam', 'roles'] as const,
      invites: () => ['sys', 'iam', 'invites'] as const,
      keys: () => ['sys', 'iam', 'api-keys'] as const,
      mfa: () => ['sys', 'iam', 'mfa'] as const,
    },
    workflows: {
      list: (filters?: Record<string, unknown>) => ['sys', 'workflows', 'list', filters] as const,
      detail: (id: string) => ['sys', 'workflows', 'detail', id] as const,
    },
    system: {
      searchIndex: () => ['sys', 'system', 'search-index'] as const,
      migrations: () => ['sys', 'system', 'migrations'] as const,
    },
    settings: {
      paymentProviders: () => ['sys', 'settings', 'payment-providers'] as const,
      notifications: () => ['sys', 'settings', 'notifications'] as const,
      taxProviders: () => ['sys', 'settings', 'tax-providers'] as const,
    },
  },
};
```

#### Custom Hook Implementations & Async Orchestration Hooks

The platform uses custom React hooks wrapping TanStack Query functionality for specialized domain operations.

##### 1. Workflow Execution Retry Hook (`useWorkflowRetry`)

Initiates manual execution retries for failed sagas targeting `/api/v1/sys/workflows/{id}/retry`.

```typescript
// /src/features/workflows/hooks/useWorkflowRetry.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/api/client';
import { queryKeys } from '@/services/api/queryKeys';
import { useToastStore } from '@/store/useToastStore';
import { ApiResponse } from '@/types/api';

export const useWorkflowRetry = () => {
  const queryClient = useQueryClient();
  const addToast = useToastStore((state) => state.addToast);

  return useMutation({
    mutationFn: async (workflowId: string) => {
      const response = await apiClient.post<ApiResponse<{ id: string; status: string }>>(
        `/api/v1/sys/workflows/${workflowId}/retry`
      );
      return response.data;
    },
    onSuccess: (_, workflowId) => {
      addToast({ type: 'success', message: `Workflow ${workflowId} retry initiated successfully.` });
      queryClient.invalidateQueries({ queryKey: queryKeys.sys.workflows.detail(workflowId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.sys.workflows.list() });
    },
    onError: (error: Error) => {
      addToast({ type: 'error', message: `Retry failed: ${error.message}` });
    },
  });
};
```

##### 2. Dynamic Polling Saga Trace Hook (`useSagaTrace`)

Polls the backend `workflow_execution` state container dynamically. Polling executes every 2000ms while status is `PENDING` or `RUNNING`, and terminates upon reaching `COMPLETED` or `FAILED`.

```typescript
// /src/features/workflows/hooks/useSagaTrace.ts
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/api/client';
import { queryKeys } from '@/services/api/queryKeys';
import { ApiResponse } from '@/types/api';

export interface SagaExecutionStep {
  stepId: string;
  domain: string;
  action: string;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'COMPENSATED';
  payload: Record<string, unknown>;
  errorDetails?: string;
  timestamp: string;
}

export interface WorkflowExecutionDetail {
  id: string;
  transactionType: string;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  currentStep: string;
  steps: SagaExecutionStep[];
  createdAt: string;
  updatedAt: string;
}

export const useSagaTrace = (workflowId: string) => {
  return useQuery({
    queryKey: queryKeys.sys.workflows.detail(workflowId),
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<WorkflowExecutionDetail>>(
        `/api/v1/sys/workflows/${workflowId}`
      );
      return response.data.data;
    },
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'PENDING' || status === 'RUNNING' ? 2000 : false;
    },
    refetchIntervalInBackground: false,
    gcTime: 1000 * 60 * 5,
  });
};
```

##### 3. Outbox Search Index Sync Hook (`useSearchIndexSync`)

Monitors `search_index_sync` outbox processing metrics and provides manual re-index trigger capabilities.

```typescript
// /src/features/indexing-migrations/hooks/useSearchIndexSync.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/api/client';
import { queryKeys } from '@/services/api/queryKeys';
import { useToastStore } from '@/store/useToastStore';
import { ApiResponse } from '@/types/api';

export interface SearchSyncMetrics {
  pendingOutboxCount: number;
  processedCount: number;
  failedCount: number;
  lastSyncedVersion: string;
  syncStatus: 'HEALTHY' | 'LAGGING' | 'CRITICAL';
}

export const useSearchIndexSync = () => {
  const queryClient = useQueryClient();
  const addToast = useToastStore((state) => state.addToast);

  const metricsQuery = useQuery({
    queryKey: queryKeys.sys.system.searchIndex(),
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<SearchSyncMetrics>>('/api/v1/sys/search/sync');
      return response.data.data;
    },
    refetchInterval: 5000,
  });

  const triggerSyncMutation = useMutation({
    mutationFn: async () => {
      const response = await apiClient.post<ApiResponse<{ initiated: boolean }>>('/api/v1/sys/search/sync');
      return response.data;
    },
    onSuccess: () => {
      addToast({ type: 'success', message: 'Manual search index re-synchronization triggered.' });
      queryClient.invalidateQueries({ queryKey: queryKeys.sys.system.searchIndex() });
    },
  });

  return { metricsQuery, triggerSyncMutation };
};
```

### 3.2 Standardized API Client & Response Handling

The HTTP client layer (`/src/services/api/client.ts`) is implemented using Axios configured for `/api/v1/sys/*`.

```typescript
// /src/services/api/client.ts
import axios from 'axios';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_GATEWAY_URL || '',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});
```

Interceptors (`/src/services/api/interceptors.ts`) handle token injection, partial-JWT restrictions, payload unwrapping, error parsing, and automated error toast triggers.

```typescript
// /src/services/api/interceptors.ts
import { AxiosError, InternalAxiosRequestConfig, AxiosResponse } from 'axios';
import { apiClient } from './client';
import { useAuthStore } from '@/store/useAuthStore';
import { useToastStore } from '@/store/useToastStore';
import { ApiResponse } from '@/types/api';

export const setupInterceptors = () => {
  // Request Interceptor: Auth Token Injection & Partial-JWT Gate
  apiClient.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      const { status, token, partialToken } = useAuthStore.getState();

      if (status === 'FULLY_AUTHENTICATED' && token) {
        config.headers.Authorization = `Bearer ${token}`;
      } else if (status === 'MFA_PENDING' && partialToken) {
        // Enforce partial-JWT usage exclusively for MFA endpoints
        config.headers.Authorization = `Bearer ${partialToken}`;
      }

      return config;
    },
    (error: AxiosError) => Promise.reject(error)
  );

  // Response Interceptor: Standard Envelope Parsing & Error Dispatch
  apiClient.interceptors.response.use(
    (response: AxiosResponse<ApiResponse<unknown>>) => {
      return response;
    },
    (error: AxiosError<ApiResponse<unknown>>) => {
      const addToast = useToastStore.getState().addToast;
      const logout = useAuthStore.getState().logout;

      if (error.response) {
        const { status, data } = error.response;

        if (status === 401) {
          logout();
          window.location.href = '/auth/login?reason=session_expired';
          return Promise.reject(error);
        }

        if (status === 403) {
          window.location.href = '/403';
          return Promise.reject(error);
        }

        // Process standard errors array
        if (data && data.errors && data.errors.length > 0) {
          data.errors.forEach((err) => {
            addToast({
              type: 'error',
              message: `[${err.code}] ${err.message}`,
            });
          });
        } else {
          addToast({
            type: 'error',
            message: `HTTP ${status}: Dynamic Gateway Request Failed.`,
          });
        }
      } else {
        addToast({
          type: 'error',
          message: 'Network error or Gateway unreachable.',
        });
      }

      return Promise.reject(error);
    }
  );
};
```

## 4. React Router v6 Configuration & Auth Guards

### 4.1 Route Tree & Code-Splitting Architecture

The router uses `createBrowserRouter` with lazy loading via `React.lazy()` for dynamic code splitting across administrative domains.

```tsx
// /src/app/router/routes.tsx
import React, { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import AdminConsoleLayout from '@/layouts/AdminConsoleLayout';
import AuthLayout from '@/layouts/AuthLayout';
import RequireAuth from '@/components/auth/RequireAuth';
import RequireMfa from '@/components/auth/RequireMfa';
import RequireRole from '@/components/auth/RequireRole';
import LoadingSpinner from '@/components/feedback/LoadingSpinner';

const LoginPage = lazy(() => import('@/features/iam/pages/LoginPage'));
const MfaChallengePage = lazy(() => import('@/features/iam/pages/MfaChallengePage'));
const UsersPage = lazy(() => import('@/features/iam/pages/UsersPage'));
const RolesPage = lazy(() => import('@/features/iam/pages/RolesPage'));
const MfaEnforcementPage = lazy(() => import('@/features/iam/pages/MfaEnforcementPage'));
const InvitesPage = lazy(() => import('@/features/iam/pages/InvitesPage'));
const ApiKeysPage = lazy(() => import('@/features/iam/pages/ApiKeysPage'));
const WorkflowsDashboardPage = lazy(() => import('@/features/workflows/pages/WorkflowsDashboardPage'));
const WorkflowDetailPage = lazy(() => import('@/features/workflows/pages/WorkflowDetailPage'));
const SearchIndexSyncPage = lazy(() => import('@/features/indexing-migrations/pages/SearchIndexSyncPage'));
const MigrationsPage = lazy(() => import('@/features/indexing-migrations/pages/MigrationsPage'));
const PaymentProvidersPage = lazy(() => import('@/features/global-settings/pages/PaymentProvidersPage'));
const NotificationsPage = lazy(() => import('@/features/global-settings/pages/NotificationsPage'));
const TaxProvidersPage = lazy(() => import('@/features/global-settings/pages/TaxProvidersPage'));
const ForbiddenPage = lazy(() => import('@/components/feedback/ForbiddenPage'));
const NotFoundPage = lazy(() => import('@/components/feedback/NotFoundPage'));

export const router = createBrowserRouter([
  {
    path: '/auth',
    element: <AuthLayout />,
    children: [
      { path: 'login', element: <Suspense fallback={<LoadingSpinner />}><LoginPage /></Suspense> },
      { path: 'mfa', element: <Suspense fallback={<LoadingSpinner />}><MfaChallengePage /></Suspense> },
    ],
  },
  {
    path: '/admin',
    element: (
      <RequireAuth>
        <RequireMfa>
          <AdminConsoleLayout />
        </RequireMfa>
      </RequireAuth>
    ),
    children: [
      { index: true, element: <Navigate to="/admin/workflows" replace /> },
      {
        path: 'iam',
        children: [
          { path: 'users', element: <RequireRole allowed={['SUPER_ADMIN']}><Suspense fallback={<LoadingSpinner />}><UsersPage /></Suspense></RequireRole> },
          { path: 'roles', element: <RequireRole allowed={['SUPER_ADMIN']}><Suspense fallback={<LoadingSpinner />}><RolesPage /></Suspense></RequireRole> },
          { path: 'mfa', element: <RequireRole allowed={['SUPER_ADMIN']}><Suspense fallback={<LoadingSpinner />}><MfaEnforcementPage /></Suspense></RequireRole> },
          { path: 'invites', element: <RequireRole allowed={['SUPER_ADMIN']}><Suspense fallback={<LoadingSpinner />}><InvitesPage /></Suspense></RequireRole> },
          { path: 'api-keys', element: <RequireRole allowed={['SUPER_ADMIN']}><Suspense fallback={<LoadingSpinner />}><ApiKeysPage /></Suspense></RequireRole> },
        ],
      },
      {
        path: 'workflows',
        children: [
          { index: true, element: <RequireRole allowed={['SUPER_ADMIN', 'SYSTEM_OPERATOR']}><Suspense fallback={<LoadingSpinner />}><WorkflowsDashboardPage /></Suspense></RequireRole> },
          { path: ':id', element: <RequireRole allowed={['SUPER_ADMIN', 'SYSTEM_OPERATOR']}><Suspense fallback={<LoadingSpinner />}><WorkflowDetailPage /></Suspense></RequireRole> },
        ],
      },
      {
        path: 'system',
        children: [
          { path: 'search-index', element: <RequireRole allowed={['SUPER_ADMIN', 'SYSTEM_OPERATOR']}><Suspense fallback={<LoadingSpinner />}><SearchIndexSyncPage /></Suspense></RequireRole> },
          { path: 'migrations', element: <RequireRole allowed={['SUPER_ADMIN']}><Suspense fallback={<LoadingSpinner />}><MigrationsPage /></Suspense></RequireRole> },
        ],
      },
      {
        path: 'settings',
        children: [
          { path: 'payment-providers', element: <RequireRole allowed={['SUPER_ADMIN']}><Suspense fallback={<LoadingSpinner />}><PaymentProvidersPage /></Suspense></RequireRole> },
          { path: 'notifications', element: <RequireRole allowed={['SUPER_ADMIN']}><Suspense fallback={<LoadingSpinner />}><NotificationsPage /></Suspense></RequireRole> },
          { path: 'tax-providers', element: <RequireRole allowed={['SUPER_ADMIN']}><Suspense fallback={<LoadingSpinner />}><TaxProvidersPage /></Suspense></RequireRole> },
        ],
      },
    ],
  },
  { path: '/403', element: <Suspense fallback={<LoadingSpinner />}><ForbiddenPage /></Suspense> },
  { path: '*', element: <Suspense fallback={<LoadingSpinner />}><NotFoundPage /></Suspense> },
]);
```

### 4.2 Auth Guard & RBAC Middleware Component Hierarchy

Protected routes execute guard validation through layout wrappers:

```text
[ Incoming Navigation Request ]
               │
               ▼
      <RequireAuth Guard>
        │ Status === 'UNAUTHENTICATED'?
        ├── YES ──► <Navigate to="/auth/login" />
        └── NO
             │
             ▼
      <RequireMfa Guard>
        │ Status === 'MFA_PENDING'?
        ├── YES ──► <Navigate to="/auth/mfa" />
        └── NO
             │
             ▼
     <RequireRole Guard>
        │ Allowed roles intersect user claims?
        ├── NO  ──► <Navigate to="/403" />
        └── YES
             │
             ▼
   [ Render Route Target / <Outlet /> ]
```

#### TypeScript Guard Implementations

##### 1. Authentication Guard (`RequireAuth`)

```tsx
// /src/components/auth/RequireAuth.tsx
import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';

export const RequireAuth: React.FC<{ children: JSX.Element }> = ({ children }) => {
  const status = useAuthStore((state) => state.status);
  const location = useLocation();

  if (status === 'UNAUTHENTICATED') {
    return <Navigate to="/auth/login" state={{ from: location }} replace />;
  }

  return children;
};

export default RequireAuth;
```

##### 2. MFA Enforcement Guard (`RequireMfa`)

```tsx
// /src/components/auth/RequireMfa.tsx
import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';

export const RequireMfa: React.FC<{ children: JSX.Element }> = ({ children }) => {
  const status = useAuthStore((state) => state.status);
  const location = useLocation();

  if (status === 'MFA_PENDING') {
    return <Navigate to="/auth/mfa" state={{ from: location }} replace />;
  }

  return children;
};

export default RequireMfa;
```

##### 3. RBAC Privilege Guard (`RequireRole`)

```tsx
// /src/components/auth/RequireRole.tsx
import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';

interface RequireRoleProps {
  allowed: string[];
  children: JSX.Element;
}

export const RequireRole: React.FC<RequireRoleProps> = ({ allowed, children }) => {
  const user = useAuthStore((state) => state.user);

  if (!user || !user.roles.some((role) => allowed.includes(role))) {
    return <Navigate to="/403" replace />;
  }

  return children;
};

export default RequireRole;
```

## 5. Layout Templates & Shell Architecture

### 5.1 Layout Component Hierarchy & Slots

- `AuthLayout`: Minimal container for `/auth/login` and `/auth/mfa`. Excludes primary navigation chrome.
- `AdminConsoleLayout`: The main administrative shell consisting of:
    - *Top Navigation Bar*: Environment flag, global operational search trigger, notification center bell, user profile card, and logout action.
    - *Collapsible Side Navigation*: Domain routing links grouped by subsystem (IAM, Workflows, Infrastructure, Global Settings) featuring active failure counter badges.
    - *Main Content Viewport*: Dynamic `<Outlet />` slot surrounded by automated breadcrumb tracking, action toolbars, and system alert banners.
    - *System Status Footer*: Platform health baseline check (pinging `/health` backed by Spring Boot `HealthController` in `com.mnd.store.health`) and active Flyway schema version tracking (`script_migrations`).

#### Structural Drawer Shell (`DrawerLayoutShell`)

Slide-over drawer shell for reviewing raw execution logs and payload inspection.

```tsx
// /src/layouts/DrawerLayoutShell.tsx
import React from 'react';

interface DrawerLayoutShellProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footerActions?: React.ReactNode;
}

export const DrawerLayoutShell: React.FC<DrawerLayoutShellProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footerActions,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/50 backdrop-blur-sm">
      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-2xl bg-slate-900 border-l border-slate-800 text-slate-100 flex flex-col shadow-2xl">
          {/* Header Slot */}
          <div className="p-6 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-100">{title}</h2>
              {subtitle && <p className="text-sm text-slate-400 mt-1">{subtitle}</p>}
            </div>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-100 rounded-lg hover:bg-slate-800 transition-colors"
            >
              ✕
            </button>
          </div>

          {/* Scrollable Body Slot */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4 font-mono text-xs">
            {children}
          </div>

          {/* Pinned Footer Action Slot */}
          {footerActions && (
            <div className="p-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-end gap-3">
              {footerActions}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DrawerLayoutShell;
```

## 6. Specialized Domain Views & Page Component Hierarchy

### 6.1 System Security & IAM Governance Subsystem

#### 6.1.1 Admin User Management (`/admin/iam/users`)

1.  **Route & Layout Context**: `/admin/iam/users` within `AdminConsoleLayout`. Requires `SUPER_ADMIN` role.
2.  **Target Domain Entities & DTOs**: `user`, `account_holder`, `auth_identity`, `provider_identity`, `auth_verification`, `user_rbac_role`.
3.  **Key UI Components & Sub-views**: User directory data table, status filters, dynamic search input, drawer for user details.
4.  **State & Custom Hooks**: `useQuery` fetching `queryKeys.sys.iam.users(filters)`, `useMutation` for role revocation.
5.  **User Actions & API Mutation Triggers**:
    - *Disable Account*: Sends `PATCH /api/v1/sys/iam/users/{id}/status`.
    - *Role Reassignment*: Triggers `PUT /api/v1/sys/iam/roles`.

#### 6.1.2 RBAC Role Assignment (`/admin/iam/roles`)

1.  **Route & Layout Context**: `/admin/iam/roles` within `AdminConsoleLayout`.
2.  **Target Domain Entities & DTOs**: `user_rbac_role`, `invite_rbac_role`.
3.  **Key UI Components & Sub-views**: Role matrix grid mapping roles (`SUPER_ADMIN`, `SYSTEM_OPERATOR`) to permissions.
4.  **State & Custom Hooks**: `useQuery` fetching `queryKeys.sys.iam.roles()`.
5.  **User Actions & API Mutation Triggers**:
    - *Update Role Permissions*: Sends `PUT /api/v1/sys/iam/roles`.

#### 6.1.3 MFA Enforcement Panel (`/admin/iam/mfa`)

1.  **Route & Layout Context**: `/admin/iam/mfa` within `AdminConsoleLayout`.
2.  **Target Domain Entities & DTOs**: `auth_mfa_factor`, `auth_mfa_recovery_code`.
3.  **Key UI Components & Sub-views**: MFA enrollment metric card, active factor table, factor reset confirmation modal.
4.  **State & Custom Hooks**: `useQuery` fetching `queryKeys.sys.iam.mfa()`.
5.  **User Actions & API Mutation Triggers**:
    - *Reset User MFA Factor*: Triggers `DELETE /api/v1/sys/iam/mfa/factors/{factorId}`.

#### 6.1.4 User Invites & Onboarding (`/admin/iam/invites`)

1.  **Route & Layout Context**: `/admin/iam/invites` within `AdminConsoleLayout`.
2.  **Target Domain Entities & DTOs**: `invite`, `invite_rbac_role`.
3.  **Key UI Components & Sub-views**: Pending invite ledger, "Invite User" modal, expiration status badges.
4.  **State & Custom Hooks**: `useQuery` fetching `queryKeys.sys.iam.invites()`.
5.  **User Actions & API Mutation Triggers**:
    - *Dispatch Invite*: Sends `POST /api/v1/sys/iam/invites`.
    - *Revoke Invite*: Sends `DELETE /api/v1/sys/iam/invites/{id}`.

#### 6.1.5 API Key Rotation & Management (`/admin/iam/api-keys`)

1.  **Route & Layout Context**: `/admin/iam/api-keys` within `AdminConsoleLayout`.
2.  **Target Domain Entities & DTOs**: `api_key`, `publishable_api_key_sales_channel`.
3.  **Key UI Components & Sub-views**: Cryptographic key management table, secret generator drawer.
4.  **State & Custom Hooks**: `useQuery` fetching `queryKeys.sys.iam.keys()`.
5.  **User Actions & API Mutation Triggers**:
    - *Generate API Key*: Sends `POST /api/v1/sys/iam/keys`.
    - *Revoke Key*: Sends `DELETE /api/v1/sys/iam/keys/{id}`.

### 6.2 Async Workflow & Saga Execution Monitoring Subsystem

#### 6.2.1 Workflow Execution Dashboard (`/admin/workflows`)

1.  **Route & Layout Context**: `/admin/workflows` within `AdminConsoleLayout`. Requires `SUPER_ADMIN` or `SYSTEM_OPERATOR` role.
2.  **Target Domain Entities & DTOs**: `workflow_execution`.
3.  **Key UI Components & Sub-views**: Execution table with status pills (`PENDING`, `RUNNING`, `COMPLETED`, `FAILED`).
4.  **State & Custom Hooks**: `useQuery` fetching `queryKeys.sys.workflows.list(filters)` with background polling.
5.  **User Actions & API Mutation Triggers**:
    - *Select Workflow*: Navigates to `/admin/workflows/:id`.

#### 6.2.2 Saga Trace Visualizer (`/admin/workflows/:id`)

1.  **Route & Layout Context**: `/admin/workflows/:id` within `AdminConsoleLayout`.
2.  **Target Domain Entities & DTOs**: `workflow_execution`.
3. **Key UI Components & Sub-views**: Visual timeline rendering cross-domain transaction steps: Payment (Module VII) → Catalog Inventory (Module III) → OMS Order Generation (Module VI).
4.  **State & Custom Hooks**: `useSagaTrace(id)` custom hook with automatic polling termination.
5.  **User Actions & API Mutation Triggers**:
    - *Trigger Step Retry*: Calls `useWorkflowRetry()` to initiate re-execution at the failed step via `POST /api/v1/sys/workflows/{id}/retry`.

```text
[ Payment Session Initiated ] ──► [ Inventory Reserved ] ──► [ Order Summary Created ]
          (COMPLETED)                     (FAILED)                  (PENDING)
                                             │
                                             ▼
                                  [ Compensation Flagged ]
                                  [ Retry Action Trigger ]
```

#### 6.2.3 Execution Logs & Retry Control Drawer

1.  **Route & Layout Context**: Embedded drawer view within `/admin/workflows/:id`.
2.  **Target Domain Entities & DTOs**: `workflow_execution`.
3.  **Key UI Components & Sub-views**: `DrawerLayoutShell` displaying raw JSON payloads, exception stack traces, and step timing.
4.  **State & Custom Hooks**: Active drawer state from local view state.
5.  **User Actions & API Mutation Triggers**:
    - *Copy Error Payload*: Copies raw error trace to clipboard.
    - *Execute Retry*: Triggers `/api/v1/sys/workflows/{id}/retry`.

### 6.3 Search Indexing & Migration Tracking Subsystem

#### 6.3.1 Postgres Search Index Synchronization (`/admin/system/search-index`)

1.  **Route & Layout Context**: `/admin/system/search-index` within `AdminConsoleLayout`.
2.  **Target Domain Entities & DTOs**: `search_index`, `search_postgres_index`, `search_index_sync`, `search_index_version`.
3.  **Key UI Components & Sub-views**: Outbox monitoring dashboard reflecting real-time queue processing metrics (`search_index_sync`).
4.  **State & Custom Hooks**: `useSearchIndexSync()` providing polling query metrics and re-sync mutation hooks.
5.  **User Actions & API Mutation Triggers**:
    - *Trigger Full Sync*: Sends `POST /api/v1/sys/search/sync`.

#### 6.3.2 Flyway Schema & Migration Audit Log (`/admin/system/migrations`)

1.  **Route & Layout Context**: `/admin/system/migrations` within `AdminConsoleLayout`. Requires `SUPER_ADMIN`.
2.  **Target Domain Entities & DTOs**: `script_migrations`, `link_module_migrations`.
3.  **Key UI Components & Sub-views**: Read-only database migration ledger displaying applied Flyway scripts, migration timestamps, execution checksums, and cross-module linkage records.
4.  **State & Custom Hooks**: `useQuery` fetching `queryKeys.sys.system.migrations()`.
5.  **User Actions & API Mutation Triggers**:
    - *Inspect Migration Meta*: Opens JSON viewer drawer with checksum data.

### 6.4 Global Provider & Channel Settings Subsystem

#### 6.4.1 Payment Gateway Providers (`/admin/settings/payment-providers`)

1.  **Route & Layout Context**: `/admin/settings/payment-providers` within `AdminConsoleLayout`.
2.  **Target Domain Entities & DTOs**: `payment_provider`, `region_payment_provider`, `payment_collection_payment_providers`, `blockchain_deposit_address`, `blockchain_transaction`.
3.  **Key UI Components & Sub-views**: Form panels for traditional card gateways alongside cryptographic chain parameters (`chain_id`, `network_type`, `wallet_address`).
4.  **State & Custom Hooks**: `useQuery` fetching `queryKeys.sys.settings.paymentProviders()`.
5.  **User Actions & API Mutation Triggers**:
    - *Save Configuration*: Sends `PUT /api/v1/sys/settings/payment-providers`.

#### 6.4.2 Notification Routes & Dispatches (`/admin/settings/notifications`)

1.  **Route & Layout Context**: `/admin/settings/notifications` within `AdminConsoleLayout`.
2.  **Target Domain Entities & DTOs**: `notification_provider`, `notification`.
3.  **Key UI Components & Sub-views**: Dispatch provider routing table, template editor, test event trigger modal.
4.  **State & Custom Hooks**: `useQuery` fetching `queryKeys.sys.settings.notifications()`.
5.  **User Actions & API Mutation Triggers**:
    - *Update Template*: Sends `POST /api/v1/sys/settings/notifications`.

#### 6.4.3 Tax Providers & Regional Overrides (`/admin/settings/tax-providers`)

1.  **Route & Layout Context**: `/admin/settings/tax-providers` within `AdminConsoleLayout`.
2.  **Target Domain Entities & DTOs**: `tax_provider`, `tax_region`, `tax_rate`, `tax_rate_rule`.
3.  **Key UI Components & Sub-views**: Regional tax calculation table, rate override forms, provider fallback toggles.
4.  **State & Custom Hooks**: `useQuery` fetching `queryKeys.sys.settings.taxProviders()`.
5.  **User Actions & API Mutation Triggers**:
    - *Update Tax Rules*: Sends `PUT /api/v1/sys/settings/tax-providers`.

## 7. Backend API Mapping & Operational Matrix

### 7.1 SPA View to Backend Endpoint & Table Cross-Reference

| Frontend SPA View / Route | Primary Domain Feature | Backend API Endpoint (`/api/v1/sys/*`) | HTTP Method & Auth Requirement | Target Persistence Tables |
| --- | --- | --- | --- | --- |
| **User Management**<br>`/admin/iam/users` | IAM User Administration | `/api/v1/sys/iam/users` | `GET`, `POST`, `PATCH`<br>**Auth**: JWT / Secret Key (`SUPER_ADMIN`) | `user`<br>`account_holder`<br>`auth_identity`<br>`provider_identity`<br>`auth_verification`<br>`user_rbac_role` |
| **RBAC Roles**<br>`/admin/iam/roles` | RBAC Policy Management | `/api/v1/sys/iam/roles` | `GET`, `PUT`<br>**Auth**: JWT / Secret Key (`SUPER_ADMIN`) | `user_rbac_role`<br>`invite_rbac_role` |
| **MFA Panel**<br>`/admin/iam/mfa` | MFA Security Governance | `/api/v1/sys/iam/mfa/factors` | `GET`, `DELETE`<br>**Auth**: JWT / Secret Key (`SUPER_ADMIN`) | `auth_mfa_factor`<br>`auth_mfa_recovery_code` |
| **Invites**<br>`/admin/iam/invites` | User Invites & Onboarding | `/api/v1/sys/iam/invites` | `GET`, `POST`, `DELETE`<br>**Auth**: Secret Key (`SUPER_ADMIN`) | `invite`<br>`invite_rbac_role` |
| **API Keys**<br>`/admin/iam/api-keys` | Cryptographic Key Lifecycle | `/api/v1/sys/iam/keys` | `GET`, `POST`, `DELETE`<br>**Auth**: Secret Key (`SUPER_ADMIN`) | `api_key`<br>`publishable_api_key_sales_channel` |
| **Workflows Dashboard**<br>`/admin/workflows` | Saga Execution Monitoring | `/api/v1/sys/workflows` | `GET`<br>**Auth**: JWT / Secret Key (`SUPER_ADMIN`, `SYSTEM_OPERATOR`) | `workflow_execution` |
| **Workflow Detail & Retry**<br>`/admin/workflows/:id` | Saga Tracing & Manual Recovery | `/api/v1/sys/workflows/{id}/retry` | `GET`, `POST`<br>**Auth**: Secret Key (`SUPER_ADMIN`) | `workflow_execution` |
| **Search Indexing**<br>`/admin/system/search-index` | Search Sync Monitoring | `/api/v1/sys/search/sync` | `GET`, `POST`<br>**Auth**: JWT / Secret Key (`SUPER_ADMIN`, `SYSTEM_OPERATOR`) | `search_index`<br>`search_postgres_index`<br>`search_index_sync`<br>`search_index_version` |
| **Schema Migrations**<br>`/admin/system/migrations` | Flyway Audit Ledger | `/api/v1/sys/migrations` | `GET`<br>**Auth**: Secret Key (`SUPER_ADMIN`) | `script_migrations`<br>`link_module_migrations` |
| **Payment Settings**<br>`/admin/settings/payment-providers` | Gateway & Chain Management | `/api/v1/sys/settings/payment-providers` | `GET`, `POST`, `PUT`<br>**Auth**: Secret Key (`SUPER_ADMIN`) | `payment_provider`<br>`region_payment_provider`<br>`payment_collection_payment_providers`<br>`blockchain_deposit_address`<br>`blockchain_transaction` |
| **Notification Settings**<br>`/admin/settings/notifications` | Dispatch Route Routing | `/api/v1/sys/settings/notifications` | `GET`, `POST`<br>**Auth**: Secret Key (`SUPER_ADMIN`) | `notification_provider`<br>`notification` |
| **Tax Settings**<br>`/admin/settings/tax-providers` | Regional Tax Overrides | `/api/v1/sys/settings/tax-providers` | `GET`, `POST`, `PUT`<br>**Auth**: Secret Key (`SUPER_ADMIN`) | `tax_provider`<br>`tax_region`<br>`tax_rate`<br>`tax_rate_rule` |
| **System Health** *(Footer)* | Baseline Readiness/Liveness | `/health` | `GET`<br>**Auth**: Public / Unauthenticated | Infrastructure Runtime State<br>(`com.mnd.store.health.HealthController`) |