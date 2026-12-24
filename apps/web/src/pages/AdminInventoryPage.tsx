import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, ApiRequestError } from '../lib/api';
import { clearAdminToken, getAdminToken } from '../lib/auth';

function handleUnauthorized(error: unknown, navigate: (path: string) => void): boolean {
  if (error instanceof ApiRequestError && error.status === 401) {
    clearAdminToken();
    navigate('/admin/login');
    return true;
  }
  return false;
}

export default function AdminInventoryPage() {
  const navigate = useNavigate();
  const token = getAdminToken();
  const [lowStock, setLowStock] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [target, setTarget] = useState<'product' | 'variant'>('product');
  const [targetId, setTargetId] = useState('');
  const [delta, setDelta] = useState('1');
  const [reason, setReason] = useState('RESTOCK');
  const [correctsMovementId, setCorrectsMovementId] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) navigate('/admin/login');
  }, [token, navigate]);

  if (!token) return null;

  async function loadLowStock() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const result = await apiRequest<any[]>('/admin/low-stock', { token });
      setLowStock(result);
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Could not load low stock.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadLowStock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function run(action: () => Promise<unknown>, success: string) {
    setError(null);
    setMessage(null);
    try {
      await action();
      setMessage(success);
      await loadLowStock();
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Request failed.');
    }
  }

  async function adjustStock() {
    const path = target === 'product' ? `/admin/products/${targetId}/inventory` : `/admin/inventory/${targetId}`;
    const body: Record<string, unknown> = { delta: Number(delta), reason };
    if (reason === 'CORRECTION') body.correctsMovementId = correctsMovementId;
    if (note) body.note = note;
    await run(() => apiRequest(path, { method: 'PATCH', token, body }), 'Stock adjusted.');
  }

  async function loadMovements() {
    if (!targetId) return;
    try {
      const path = target === 'product'
        ? `/admin/products/${targetId}/inventory-movements`
        : `/admin/inventory/${targetId}/movements`;
      const result = await apiRequest<any[]>(path, { token });
      setMovements(result);
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Could not load movements.');
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="type-display text-3xl">Inventory</h1>
        <div className="flex gap-2">
          <button type="button" onClick={() => navigate('/admin')} className="rounded border border-sand px-4 py-2">Dashboard</button>
          <button type="button" onClick={() => { clearAdminToken(); navigate('/admin/login'); }} className="rounded border border-sand px-4 py-2">Sign out</button>
        </div>
      </div>
      {message && <p className="mb-4 text-green-700">{message}</p>}
      {error && <p className="mb-4 text-red-700">{error}</p>}

      <section className="mb-8 rounded border border-sand p-6">
        <h2 className="mb-4 text-lg font-medium">Stock adjustment</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <select value={target} onChange={(e) => setTarget(e.target.value as 'product' | 'variant')} className="rounded border border-sand px-3 py-2">
            <option value="product">Simple product</option>
            <option value="variant">Variant</option>
          </select>
          <input value={targetId} onChange={(e) => setTargetId(e.target.value)} placeholder={target === 'product' ? 'Product ID' : 'Variant ID'} className="rounded border border-sand px-3 py-2" />
          <input value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="Delta" className="rounded border border-sand px-3 py-2" />
          <select value={reason} onChange={(e) => setReason(e.target.value)} className="rounded border border-sand px-3 py-2">
            <option value="RESTOCK">Restock</option>
            <option value="ADJUSTMENT">Adjustment</option>
            <option value="CORRECTION">Correction</option>
          </select>
          {reason === 'CORRECTION' && (
            <input value={correctsMovementId} onChange={(e) => setCorrectsMovementId(e.target.value)} placeholder="Corrects movement ID" className="rounded border border-sand px-3 py-2" />
          )}
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note" className="rounded border border-sand px-3 py-2" />
          <button type="button" onClick={() => void adjustStock()} className="rounded bg-charcoal px-4 py-2 text-warm-white md:col-span-2">Adjust stock</button>
        </div>
      </section>

      <section className="mb-8 rounded border border-sand p-6">
        <h2 className="mb-4 text-lg font-medium">Movement history</h2>
        <div className="mb-4 flex gap-2">
          <button type="button" onClick={() => void loadMovements()} className="rounded bg-charcoal px-4 py-2 text-warm-white">Load movements</button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-sand text-left">
                <th className="py-2 pr-4">Created</th>
                <th className="py-2 pr-4">Bucket</th>
                <th className="py-2 pr-4">Delta</th>
                <th className="py-2 pr-4">Reason</th>
                <th className="py-2 pr-4">Note</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((movement) => (
                <tr key={movement.id} className="border-b border-sand">
                  <td className="py-2 pr-4">{movement.createdAt}</td>
                  <td className="py-2 pr-4">{movement.bucket}</td>
                  <td className="py-2 pr-4">{movement.delta}</td>
                  <td className="py-2 pr-4">{movement.reason}</td>
                  <td className="py-2 pr-4">{movement.note ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded border border-sand p-6">
        <h2 className="mb-4 text-lg font-medium">Low stock</h2>
        {loading && <p>Loading…</p>}
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-sand text-left">
                <th className="py-2 pr-4">Type</th>
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">SKU</th>
                <th className="py-2 pr-4">Available</th>
                <th className="py-2 pr-4">Threshold</th>
              </tr>
            </thead>
            <tbody>
              {lowStock.map((item, index) => (
                <tr key={`${item.targetType}-${item.productId}-${item.variantId ?? index}`} className="border-b border-sand">
                  <td className="py-2 pr-4">{item.targetType}</td>
                  <td className="py-2 pr-4">{item.name}</td>
                  <td className="py-2 pr-4">{item.sku}</td>
                  <td className="py-2 pr-4">{item.stock.availableQuantity}</td>
                  <td className="py-2 pr-4">{item.stock.lowStockThreshold}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
