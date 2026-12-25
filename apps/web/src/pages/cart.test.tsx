import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CartProvider } from '../context/CartContext';
import CartPage from './CartPage';

const cartWithItem = {
  id: 'cart-1',
  items: [
    {
      id: 'item-1',
      productId: 'prod-1',
      variantId: null,
      productName: 'Test Chair',
      productSlug: 'test-chair',
      productType: 'SIMPLE',
      variantName: null,
      sku: 'CH-1',
      imagePublicId: null,
      quantity: 1,
      unitPriceCents: 50000,
      lineTotalCents: 50000,
      available: true,
      availability: 'IN_STOCK',
    },
  ],
  itemCount: 1,
  subtotalCents: 50000,
  currency: 'USD',
};

describe('cart page and provider', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows the empty cart state', async () => {
    (fetch as any).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: null, items: [], itemCount: 0, subtotalCents: 0, currency: 'USD' }),
    });
    render(
      <MemoryRouter>
        <CartProvider>
          <CartPage />
        </CartProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByText('Your bag is empty.')).toBeInTheDocument();
  });

  it('loads cart items and updates quantity through the API', async () => {
    const updated = {
      ...cartWithItem,
      items: [{ ...cartWithItem.items[0], quantity: 2, lineTotalCents: 100000 }],
      itemCount: 2,
      subtotalCents: 100000,
    };
    (fetch as any).mockImplementation(async (url: string, init?: RequestInit) => {
      if (String(url).includes('/auth/csrf')) {
        return { ok: true, status: 200, json: async () => ({ csrfToken: 'csrf-123' }) };
      }
      if (init?.method === 'PATCH') {
        return { ok: true, status: 200, json: async () => updated };
      }
      return { ok: true, status: 200, json: async () => cartWithItem };
    });

    render(
      <MemoryRouter>
        <CartProvider>
          <CartPage />
        </CartProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Test Chair')).toBeInTheDocument();
    expect(screen.getByTestId('cart-qty-item-1')).toHaveTextContent('1');

    fireEvent.click(screen.getByRole('button', { name: 'Increase quantity of Test Chair' }));
    await waitFor(() => expect(screen.getByTestId('cart-qty-item-1')).toHaveTextContent('2'));
    const patchCall = (fetch as any).mock.calls.find(
      (call: unknown[]) => (call[1] as RequestInit | undefined)?.method === 'PATCH',
    );
    expect(patchCall).toBeTruthy();
    expect((patchCall![1] as RequestInit).headers).toMatchObject({ 'X-CSRF-Token': 'csrf-123' });
  });
});
