import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, ApiRequestError } from '../lib/api';
import { clearAdminToken, getAdminToken } from '../lib/auth';
import type { AdminProduct } from '../types/admin';

function handleUnauthorized(error: unknown, navigate: (path: string) => void): boolean {
  if (error instanceof ApiRequestError && error.status === 401) {
    clearAdminToken();
    navigate('/admin/login');
    return true;
  }
  return false;
}

export default function AdminProductsPage() {
  const navigate = useNavigate();
  const token = getAdminToken();
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const [name, setName] = useState('');
  const [type, setType] = useState<'SIMPLE' | 'VARIANT'>('SIMPLE');
  const [categoryId, setCategoryId] = useState('');
  const [sku, setSku] = useState('');
  const [priceCents, setPriceCents] = useState('50000');

  useEffect(() => {
    if (!token) navigate('/admin/login');
  }, [token, navigate]);

  if (!token) return null;

  async function load() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const result = await apiRequest<{ items: AdminProduct[]; total: number; page: number; limit: number }>(
        '/admin/products',
        { token, query: { page: 1, limit: 100, q: query || undefined, status: statusFilter || undefined, type: typeFilter || undefined } },
      );
      setProducts(result.items);
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Could not load products.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createProduct() {
    setError(null);
    setMessage(null);
    try {
      await apiRequest('/admin/products', {
        method: 'POST',
        token,
        body: {
          name,
          type,
          categoryId,
          ...(type === 'SIMPLE' ? { sku, priceCents: Number(priceCents) } : {}),
        },
      });
      setMessage('Product created.');
      setName('');
      setCategoryId('');
      await load();
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Could not create product.');
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="type-display text-3xl">Products</h1>
        <div className="flex gap-2">
          <button type="button" onClick={() => navigate('/admin')} className="rounded border border-sand px-4 py-2">Dashboard</button>
          <button type="button" onClick={() => { clearAdminToken(); navigate('/admin/login'); }} className="rounded border border-sand px-4 py-2">Sign out</button>
        </div>
      </div>
      {message && <p className="mb-4 text-green-700">{message}</p>}
      {error && <p className="mb-4 text-red-700">{error}</p>}

      <section className="mb-8 rounded border border-sand p-6">
        <h2 className="mb-4 text-lg font-medium">Filters</h2>
        <div className="grid gap-3 md:grid-cols-4">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" className="rounded border border-sand px-3 py-2" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded border border-sand px-3 py-2">
            <option value="">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ARCHIVED">Archived</option>
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded border border-sand px-3 py-2">
            <option value="">All types</option>
            <option value="SIMPLE">Simple</option>
            <option value="VARIANT">Variant</option>
          </select>
          <button type="button" onClick={() => void load()} className="rounded bg-charcoal px-4 py-2 text-warm-white">Apply</button>
        </div>
      </section>

      <section className="mb-8 rounded border border-sand p-6">
        <h2 className="mb-4 text-lg font-medium">Create product</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="rounded border border-sand px-3 py-2" />
          <select value={type} onChange={(e) => setType(e.target.value as 'SIMPLE' | 'VARIANT')} className="rounded border border-sand px-3 py-2">
            <option value="SIMPLE">Simple</option>
            <option value="VARIANT">Variant</option>
          </select>
          <input value={categoryId} onChange={(e) => setCategoryId(e.target.value)} placeholder="Category ID" className="rounded border border-sand px-3 py-2" />
          {type === 'SIMPLE' && (
            <>
              <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="SKU" className="rounded border border-sand px-3 py-2" />
              <input value={priceCents} onChange={(e) => setPriceCents(e.target.value)} placeholder="Price cents" className="rounded border border-sand px-3 py-2" />
            </>
          )}
          <button type="button" onClick={() => void createProduct()} className="rounded bg-charcoal px-4 py-2 text-warm-white md:col-span-2">Create product</button>
        </div>
      </section>

      <section className="rounded border border-sand p-6">
        <h2 className="mb-4 text-lg font-medium">Product list</h2>
        {loading && <p>Loading products…</p>}
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-sand text-left">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Type</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Featured</th>
                <th className="py-2 pr-4">ID</th>
                <th className="py-2 pr-4">Action</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} className="border-b border-sand">
                  <td className="py-2 pr-4">{product.name}</td>
                  <td className="py-2 pr-4">{product.type}</td>
                  <td className="py-2 pr-4">{product.status}</td>
                  <td className="py-2 pr-4">{product.isFeatured ? 'Yes' : 'No'}</td>
                  <td className="py-2 pr-4 font-mono text-xs">{product.id}</td>
                  <td className="py-2 pr-4">
                    <button type="button" onClick={() => navigate(`/admin/products/${product.id}`)} className="rounded border border-sand px-3 py-1">Edit</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
