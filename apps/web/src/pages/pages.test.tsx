import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import ProductsPage from './ProductsPage';
import ProductDetailPage from './ProductDetailPage';
import AdminLoginPage from './AdminLoginPage';
import AdminProductsPage from './AdminProductsPage';

describe('storefront and admin pages', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders product listing data', async () => {
    (fetch as any).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        items: [{ id: 'p1', name: 'Test Chair', slug: 'chair', shortDescription: null, type: 'SIMPLE', priceRange: { minCents: 10000, maxCents: 10000 }, availability: 'IN_STOCK', isFeatured: false, primaryImage: null, category: { id: 'c1', name: 'Living', slug: 'living' }, createdAt: '2026-01-01T00:00:00.000Z' }],
        total: 1,
        page: 1,
        limit: 12,
      }),
    });
    render(<MemoryRouter><ProductsPage /></MemoryRouter>);
    expect(await screen.findByText('Test Chair')).toBeInTheDocument();
  });

  it('shows an API error state', async () => {
    (fetch as any).mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Server Error',
      json: async () => ({ error: { code: 'SERVER_ERROR', message: 'Catalogue unavailable.' } }),
    });
    render(<MemoryRouter><ProductsPage /></MemoryRouter>);
    expect(await screen.findByText('Catalogue unavailable.')).toBeInTheDocument();
  });

  it('selects a product variant', async () => {
    (fetch as any).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        id: 'p1',
        name: 'Test Sofa',
        slug: 'sofa',
        shortDescription: null,
        type: 'VARIANT',
        priceRange: { minCents: 20000, maxCents: 30000 },
        availability: 'IN_STOCK',
        isFeatured: false,
        primaryImage: null,
        category: { id: 'c1', name: 'Living', slug: 'living' },
        createdAt: '2026-01-01T00:00:00.000Z',
        description: null,
        images: [],
        variants: [
          { id: 'v1', sku: 'SKU-1', name: 'Small', priceCents: 20000, salePriceCents: null, effectivePriceCents: 20000, stock: { availability: 'IN_STOCK', availableQuantity: 2, reservedQuantity: 0 }, isActive: true, sortOrder: 0, optionValues: [] },
          { id: 'v2', sku: 'SKU-2', name: 'Large', priceCents: 30000, salePriceCents: null, effectivePriceCents: 30000, stock: { availability: 'IN_STOCK', availableQuantity: 1, reservedQuantity: 0 }, isActive: true, sortOrder: 1, optionValues: [] },
        ],
        attributes: [],
        updatedAt: '2026-01-01T00:00:00.000Z',
      }),
    });
    render(<MemoryRouter initialEntries={['/products/sofa']}><Routes><Route path="/products/:slug" element={<ProductDetailPage />} /></Routes></MemoryRouter>);
    expect(await screen.findByText('Test Sofa')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Large' }));
    expect(screen.getByText(/SKU SKU-2/)).toBeInTheDocument();
  });

  it('logs in with a cookie session and navigates to the admin dashboard', async () => {
    (fetch as any).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ admin: { email: 'admin@example.com' }, csrfToken: 'csrf-token' }),
    });
    render(<MemoryRouter initialEntries={['/admin/login']}><Routes><Route path="/admin/login" element={<AdminLoginPage />} /><Route path="/admin" element={<div>Dashboard</div>} /></Routes></MemoryRouter>);
    fireEvent.change(screen.getByPlaceholderText('Email'), { target: { value: 'admin@example.com' } });
    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'secret' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Dashboard')).toBeInTheDocument();
    expect(localStorage.getItem('arafat_admin_token')).toBeNull();
  });

  it('redirects protected admin routes when the API returns 401', async () => {
    (fetch as any).mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      json: async () => ({ error: { code: 'UNAUTHORIZED', message: 'Admin session required.' } }),
    });
    render(<MemoryRouter initialEntries={['/admin/products']}><Routes><Route path="/admin/products" element={<AdminProductsPage />} /><Route path="/admin/login" element={<div>Login page</div>} /></Routes></MemoryRouter>);
    expect(await screen.findByText('Login page')).toBeInTheDocument();
  });
});
