import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, ApiRequestError } from '../lib/api';
import { signOutAdmin } from '../lib/auth';

type OrderItem = {
  id: string;
  productName: string;
  variantName: string | null;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
};

type OrderHistoryEntry = {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  fromPaymentStatus: string | null;
  toPaymentStatus: string | null;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
};

type AdminOrder = {
  id: string;
  orderNumber: string;
  customer: { email: string } | null;
  contactEmail: string;
  contactPhone: string | null;
  shippingAddress: Record<string, string | undefined>;
  status: string;
  paymentStatus: string;
  currency: string;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  notes: string | null;
  createdAt: string;
  items: OrderItem[];
  statusHistory: OrderHistoryEntry[];
};

const NEXT_STATUSES: Record<string, string[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

function money(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US')}`;
}

function handleUnauthorized(error: unknown, navigate: (path: string) => void): boolean {
  if (error instanceof ApiRequestError && error.status === 401) {
    navigate('/admin/login');
    return true;
  }
  return false;
}

export default function AdminOrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [selected, setSelected] = useState<AdminOrder | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [nextStatus, setNextStatus] = useState('');

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const result = await apiRequest<{ items: AdminOrder[] }>('/admin/orders', {
        query: {
          page: 1,
          limit: 50,
          q: q || undefined,
          status: status || undefined,
          paymentStatus: paymentStatus || undefined,
        },
      });
      setOrders(result.items);
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Could not load orders.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function openOrder(id: string) {
    setMessage(null);
    setError(null);
    try {
      const order = await apiRequest<AdminOrder>(`/admin/orders/${id}`);
      setSelected(order);
      setNextStatus(NEXT_STATUSES[order.status]?.[0] ?? '');
      setNote('');
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Could not load the order.');
    }
  }

  async function updateStatus() {
    if (!selected || !nextStatus) return;
    setError(null);
    setMessage(null);
    try {
      const updated = await apiRequest<AdminOrder>(`/admin/orders/${selected.id}/status`, {
        method: 'PATCH',
        body: { status: nextStatus, ...(note ? { note } : {}) },
      });
      setSelected(updated);
      setNextStatus(NEXT_STATUSES[updated.status]?.[0] ?? '');
      setNote('');
      setMessage(`Order status changed to ${updated.status}.`);
      await load();
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Could not update the order.');
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="type-display text-3xl">Orders</h1>
        <div className="flex gap-2">
          <button type="button" onClick={() => navigate('/admin')} className="rounded border border-sand px-4 py-2">Dashboard</button>
          <button type="button" onClick={() => void signOutAdmin().finally(() => navigate('/admin/login'))} className="rounded border border-sand px-4 py-2">Sign out</button>
        </div>
      </div>
      {message && <p className="mb-4 text-green-700">{message}</p>}
      {error && <p className="mb-4 text-red-700">{error}</p>}

      <section className="mb-8 rounded border border-sand p-6">
        <h2 className="mb-4 text-lg font-medium">Search and filter</h2>
        <div className="grid gap-3 md:grid-cols-4">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Order number or email" className="rounded border border-sand px-3 py-2" />
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded border border-sand px-3 py-2">
            <option value="">All order statuses</option>
            {['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} className="rounded border border-sand px-3 py-2">
            <option value="">All payment statuses</option>
            {['UNPAID', 'PENDING', 'PAID', 'FAILED', 'REFUNDED'].map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          <button type="button" onClick={() => void load()} className="rounded bg-charcoal px-4 py-2 text-warm-white">Apply</button>
        </div>
      </section>

      {selected && (
        <section className="mb-8 rounded border border-sand p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-medium">Order {selected.orderNumber}</h2>
            <button type="button" onClick={() => setSelected(null)} className="rounded border border-sand px-3 py-1 text-sm">Close</button>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-medium">Customer and contact</h3>
              <p className="text-sm">Email: {selected.contactEmail}</p>
              {selected.contactPhone && <p className="text-sm">Phone: {selected.contactPhone}</p>}
              {selected.customer && <p className="text-sm">Account: {selected.customer.email}</p>}
              <h3 className="mt-4 mb-2 text-sm font-medium">Shipping address</h3>
              <p className="text-sm">
                {[selected.shippingAddress.line1, selected.shippingAddress.line2, selected.shippingAddress.city, selected.shippingAddress.region, selected.shippingAddress.postalCode, selected.shippingAddress.country].filter(Boolean).join(', ')}
              </p>
              {selected.notes && <p className="mt-3 text-sm">Notes: {selected.notes}</p>}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-medium">Status</h3>
              <p className="text-sm">Order: {selected.status}</p>
              <p className="text-sm">Payment: {selected.paymentStatus}</p>
              <p className="mt-2 text-sm">Subtotal: {money(selected.subtotalCents)} {selected.currency}</p>
              <p className="text-sm">Shipping: {money(selected.shippingCents)}</p>
              <p className="text-sm font-medium">Total: {money(selected.totalCents)}</p>
              {NEXT_STATUSES[selected.status]?.length ? (
                <div className="mt-4 grid gap-2">
                  <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)} className="rounded border border-sand px-3 py-2">
                    {NEXT_STATUSES[selected.status]?.map((value) => (
                      <option key={value} value={value}>{value}</option>
                    ))}
                  </select>
                  <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the status history (optional)" className="rounded border border-sand px-3 py-2" />
                  <button type="button" onClick={() => void updateStatus()} className="rounded bg-charcoal px-4 py-2 text-warm-white">Update status</button>
                  <p className="text-xs text-muted">Payment status cannot be changed here. It stays {selected.paymentStatus} until a verified payment provider confirms it.</p>
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted">No further status changes are allowed from {selected.status}.</p>
              )}
            </div>
          </div>

          <h3 className="mt-6 mb-2 text-sm font-medium">Items</h3>
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-sand text-left">
                <th className="py-2 pr-4">Product</th>
                <th className="py-2 pr-4">Variant</th>
                <th className="py-2 pr-4">SKU</th>
                <th className="py-2 pr-4">Qty</th>
                <th className="py-2 pr-4">Unit</th>
                <th className="py-2 pr-4">Line total</th>
              </tr>
            </thead>
            <tbody>
              {selected.items.map((item) => (
                <tr key={item.id} className="border-b border-sand">
                  <td className="py-2 pr-4">{item.productName}</td>
                  <td className="py-2 pr-4">{item.variantName ?? '—'}</td>
                  <td className="py-2 pr-4">{item.sku}</td>
                  <td className="py-2 pr-4">{item.quantity}</td>
                  <td className="py-2 pr-4">{money(item.unitPriceCents)}</td>
                  <td className="py-2 pr-4">{money(item.lineTotalCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <h3 className="mt-6 mb-2 text-sm font-medium">Status history</h3>
          <ul className="space-y-1 text-sm">
            {selected.statusHistory.map((entry) => (
              <li key={entry.id} className="border-b border-sand py-2">
                {entry.fromStatus ? `${entry.fromStatus} → ` : ''}{entry.toStatus} · payment {entry.toPaymentStatus} · {entry.createdBy ?? 'system'} · {new Date(entry.createdAt).toLocaleString()}
                {entry.note ? ` · ${entry.note}` : ''}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded border border-sand p-6">
        <h2 className="mb-4 text-lg font-medium">Order list</h2>
        {loading && <p>Loading orders…</p>}
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-sand text-left">
                <th className="py-2 pr-4">Order</th>
                <th className="py-2 pr-4">Customer</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Payment</th>
                <th className="py-2 pr-4">Total</th>
                <th className="py-2 pr-4">Created</th>
                <th className="py-2 pr-4">Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-sand">
                  <td className="py-2 pr-4 font-mono text-xs">{order.orderNumber}</td>
                  <td className="py-2 pr-4">{order.contactEmail}</td>
                  <td className="py-2 pr-4">{order.status}</td>
                  <td className="py-2 pr-4">{order.paymentStatus}</td>
                  <td className="py-2 pr-4">{money(order.totalCents)} {order.currency}</td>
                  <td className="py-2 pr-4">{new Date(order.createdAt).toLocaleString()}</td>
                  <td className="py-2 pr-4">
                    <button type="button" onClick={() => void openOrder(order.id)} className="rounded border border-sand px-3 py-1">View</button>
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
