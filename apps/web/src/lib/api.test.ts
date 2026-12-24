import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, ApiRequestError } from './api';

describe('apiRequest', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns parsed JSON on success', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ items: [1, 2] }),
    }));
    const result = await apiRequest<{ items: number[] }>('/products');
    expect(result.items).toEqual([1, 2]);
  });

  it('throws ApiRequestError with backend error details', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      json: async () => ({ error: { code: 'UNAUTHORIZED', message: 'Missing bearer token.' } }),
    }));
    await expect(apiRequest('/admin/products')).rejects.toBeInstanceOf(ApiRequestError);
    try {
      await apiRequest('/admin/products');
    } catch (error) {
      expect((error as ApiRequestError).status).toBe(401);
      expect((error as ApiRequestError).code).toBe('UNAUTHORIZED');
    }
  });
});
