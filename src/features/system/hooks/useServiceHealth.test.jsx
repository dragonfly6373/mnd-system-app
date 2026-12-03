import { StrictMode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiClientProvider } from '@common/api/ApiClientProvider.jsx';
import { createQueryClient } from '@common/query/query-client.js';
import { useServiceHealth } from './useServiceHealth.js';

describe('useServiceHealth (SYS-017)', () => {
  it('reads GET /health once per mount, also under StrictMode (no cancelled first read)', async () => {
    const get = vi.fn(async () => ({ data: 'ok' }));
    const wrapper = ({ children }) => (
      <StrictMode>
        <ApiClientProvider client={{ get }}>
          <QueryClientProvider client={createQueryClient()}>{children}</QueryClientProvider>
        </ApiClientProvider>
      </StrictMode>
    );
    const { result } = renderHook(() => useServiceHealth(), { wrapper });
    await waitFor(() => expect(result.current.data).toBe(true));
    expect(get).toHaveBeenCalledTimes(1);
  });
});
