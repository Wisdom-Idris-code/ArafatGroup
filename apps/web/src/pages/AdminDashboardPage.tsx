import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { getAdminToken, signOutAdmin } from '../lib/auth';

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const token = getAdminToken();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [products, setProducts] = useState<Array<{ id: string; name: string; status: string; type: string }>>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const [productName, setProductName] = useState('');
  const [productType, setProductType] = useState<'SIMPLE' | 'VARIANT'>('SIMPLE');
  const [categoryId, setCategoryId] = useState('');
  const [sku, setSku] = useState('');
  const [priceCents, setPriceCents] = useState('50000');
  const [productId, setProductId] = useState('');
  const [status, setStatus] = useState('PUBLISHED');
  const [stockTarget, setStockTarget] = useState<'product' | 'variant'>('product');
  const [stockId, setStockId] = useState('');
  const [delta, setDelta] = useState('1');
  const [reason, setReason] = useState('RESTOCK');

  useEffect(() => {
    if (!token) navigate('/admin/login');
  }, [token, navigate]);

  if (!token) return null;

  useEffect(() => {
    void loadProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadProducts() {
    if (!token) return;
    setLoadingProducts(true);
    try {
      const result = await apiRequest<{ items: Array<{ id: string; name: string; status: string; type: string }> }>('/admin/products', { token, query: { page: 1, limit: 50 } });
      setProducts(result.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load products.');
    } finally {
      setLoadingProducts(false);
    }
  }

  async function run(action: () => Promise<unknown>, success: string) {
    setError(null);
    setMessage(null);
    try {
      await action();
      setMessage(success);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="type-display text-3xl">Admin dashboard</h1>
        <button
          type="button"
          onClick={() => { void signOutAdmin().finally(() => navigate('/admin/login')); }}
          className="rounded border border-sand px-4 py-2"
        >
          Sign out
        </button>
      </div>

      {message && <p className="mb-4 text-green-700">{message}</p>}
      {error && <p className="mb-4 text-red-700">{error}</p>}

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="rounded border border-sand p-6">
          <h2 className="mb-4 text-lg font-medium">Create product</h2>
          <div className="grid gap-3">
            <input value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="Name" className="rounded border border-sand px-3 py-2" />
            <select value={productType} onChange={(e) => setProductType(e.target.value as 'SIMPLE' | 'VARIANT')} className="rounded border border-sand px-3 py-2">
              <option value="SIMPLE">Simple</option>
              <option value="VARIANT">Variant</option>
            </select>
            <input value={categoryId} onChange={(e) => setCategoryId(e.target.value)} placeholder="Category ID" className="rounded border border-sand px-3 py-2" />
            {productType === 'SIMPLE' && (
              <>
                <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="SKU" className="rounded border border-sand px-3 py-2" />
                <input value={priceCents} onChange={(e) => setPriceCents(e.target.value)} placeholder="Price cents" className="rounded border border-sand px-3 py-2" />
              </>
            )}
            <button
              type="button"
              onClick={() =>
                run(
                  () =>
                    apiRequest('/admin/products', {
                      method: 'POST',
                      token,
                      body: {
                        name: productName,
                        type: productType,
                        categoryId,
                        ...(productType === 'SIMPLE' ? { sku, priceCents: Number(priceCents) } : {}),
                      },
                    }),
                  'Product created.',
                )
              }
              className="rounded bg-charcoal px-4 py-2 text-warm-white"
            >
              Create product
            </button>
          </div>
        </section>

        <section className="rounded border border-sand p-6">
          <h2 className="mb-4 text-lg font-medium">Change product status</h2>
          <div className="grid gap-3">
            <input value={productId} onChange={(e) => setProductId(e.target.value)} placeholder="Product ID" className="rounded border border-sand px-3 py-2" />
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded border border-sand px-3 py-2">
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="ARCHIVED">Archived</option>
            </select>
            <button
              type="button"
              onClick={() =>
                run(
                  () =>
                    apiRequest(`/admin/products/${productId}/status`, {
                      method: 'PATCH',
                      token,
                      body: { status },
                    }),
                  'Status updated.',
                )
              }
              className="rounded bg-charcoal px-4 py-2 text-warm-white"
            >
              Update status
            </button>
          </div>
        </section>

        <section className="rounded border border-sand p-6">
          <h2 className="mb-4 text-lg font-medium">Stock adjustment</h2>
          <div className="grid gap-3">
            <select value={stockTarget} onChange={(e) => setStockTarget(e.target.value as 'product' | 'variant')} className="rounded border border-sand px-3 py-2">
              <option value="product">Simple product</option>
              <option value="variant">Variant</option>
            </select>
            <input value={stockId} onChange={(e) => setStockId(e.target.value)} placeholder={stockTarget === 'product' ? 'Product ID' : 'Variant ID'} className="rounded border border-sand px-3 py-2" />
            <input value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="Delta" className="rounded border border-sand px-3 py-2" />
            <select value={reason} onChange={(e) => setReason(e.target.value)} className="rounded border border-sand px-3 py-2">
              <option value="RESTOCK">Restock</option>
              <option value="ADJUSTMENT">Adjustment</option>
              <option value="CORRECTION">Correction</option>
            </select>
            <button
              type="button"
              onClick={() =>
                run(
                  () =>
                    apiRequest(stockTarget === 'product' ? `/admin/products/${stockId}/inventory` : `/admin/inventory/${stockId}`, {
                      method: 'PATCH',
                      token,
                      body: { delta: Number(delta), reason },
                    }),
                  'Stock adjusted.',
                )
              }
              className="rounded bg-charcoal px-4 py-2 text-warm-white"
            >
              Adjust stock
            </button>
          </div>
        </section>

        <section className="rounded border border-sand p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-medium">Products</h2>
            <button type="button" onClick={() => void loadProducts()} className="rounded border border-sand px-3 py-1 text-sm">Refresh</button>
          </div>
          {loadingProducts && <p>Loading products…</p>}
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-sand text-left">
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">ID</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id} className="border-b border-sand">
                    <td className="py-2 pr-4">{product.name}</td>
                    <td className="py-2 pr-4">{product.type}</td>
                    <td className="py-2 pr-4">{product.status}</td>
                    <td className="py-2 pr-4 font-mono text-xs">{product.id}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded border border-sand p-6 lg:col-span-2">
          <h2 className="mb-4 text-lg font-medium">Management</h2>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => navigate('/admin/products')} className="rounded bg-charcoal px-4 py-2 text-warm-white">Products</button>
            <button type="button" onClick={() => navigate('/admin/orders')} className="rounded border border-sand px-4 py-2">Orders</button>
            <button type="button" onClick={() => navigate('/admin/categories')} className="rounded border border-sand px-4 py-2">Categories</button>
            <button type="button" onClick={() => navigate('/admin/collections')} className="rounded border border-sand px-4 py-2">Collections</button>
            <button type="button" onClick={() => navigate('/admin/attributes')} className="rounded border border-sand px-4 py-2">Attributes</button>
            <button type="button" onClick={() => navigate('/admin/inventory')} className="rounded border border-sand px-4 py-2">Inventory</button>
          </div>
        </section>
      </div>
    </main>
  );
}
