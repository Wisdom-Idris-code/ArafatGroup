import { useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { Button, Container, PriceDisplay, SectionHeading } from '../components/ui';

type OrderResponse = {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalCents: number;
  currency: string;
  contactEmail: string;
};

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `order-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export default function CheckoutPage() {
  const { cart, reload } = useCart();
  const { customer } = useAuth();
  const [contactEmail, setContactEmail] = useState(customer?.email ?? '');
  const [contactPhone, setContactPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [region, setRegion] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderResponse | null>(null);
  const [idempotencyKey] = useState(newIdempotencyKey);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const created = await apiRequest<OrderResponse>('/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: {
          contactEmail,
          ...(contactPhone ? { contactPhone } : {}),
          shippingAddress: {
            line1,
            ...(line2 ? { line2 } : {}),
            city,
            ...(region ? { region } : {}),
            ...(postalCode ? { postalCode } : {}),
            country,
          },
          ...(notes ? { notes } : {}),
        },
      });
      setOrder(created);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not place the order.');
    } finally {
      setSubmitting(false);
    }
  }

  if (order) {
    return (
      <Container as="main" width="content" className="py-16">
        <div className="glass rounded-[var(--radius-lg)] p-8 text-center">
          <p className="eyebrow text-bronze-ink">Order received</p>
          <h1 className="mt-2 font-display text-4xl">Thank you.</h1>
          <p className="mt-4 text-muted">
            Order <span className="font-mono">{order.orderNumber}</span> is recorded. Total{' '}
            <PriceDisplay amount={order.totalCents / 100} size="sm" /> ({order.currency}).
          </p>
          <p className="mt-2 text-sm text-muted">
            Payment is not yet enabled. Your order is unpaid until a verified payment provider confirms it.
          </p>
          <Link to="/products" className="mt-8 inline-block">
            <Button>Continue browsing</Button>
          </Link>
        </div>
      </Container>
    );
  }

  return (
    <Container as="main" width="content" className="py-10 md:py-14">
      <SectionHeading eyebrow="Checkout" title="Delivery details" description="No payment is taken in this phase. Your order is recorded as unpaid." />
      {cart.items.length === 0 && (
        <div className="glass mt-8 rounded-[var(--radius-lg)] p-8 text-center">
          <p>Your bag is empty.</p>
          <Link to="/products" className="mt-4 inline-block"><Button>Explore products</Button></Link>
        </div>
      )}
      {cart.items.length > 0 && (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
          <form onSubmit={(e) => void handleSubmit(e)} className="grid gap-4 rounded-[var(--radius-md)] border border-sand bg-warm-white p-6">
            <h2 className="font-display text-2xl">Contact</h2>
            <label className="grid gap-1 text-sm">
              <span>Email</span>
              <input required type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="rounded border border-sand px-3 py-2" />
            </label>
            <label className="grid gap-1 text-sm">
              <span>Phone (optional)</span>
              <input type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="rounded border border-sand px-3 py-2" />
            </label>

            <h2 className="mt-2 font-display text-2xl">Shipping address</h2>
            <label className="grid gap-1 text-sm">
              <span>Address line 1</span>
              <input required value={line1} onChange={(e) => setLine1(e.target.value)} className="rounded border border-sand px-3 py-2" />
            </label>
            <label className="grid gap-1 text-sm">
              <span>Address line 2 (optional)</span>
              <input value={line2} onChange={(e) => setLine2(e.target.value)} className="rounded border border-sand px-3 py-2" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-sm">
                <span>City</span>
                <input required value={city} onChange={(e) => setCity(e.target.value)} className="rounded border border-sand px-3 py-2" />
              </label>
              <label className="grid gap-1 text-sm">
                <span>Region / state (optional)</span>
                <input value={region} onChange={(e) => setRegion(e.target.value)} className="rounded border border-sand px-3 py-2" />
              </label>
              <label className="grid gap-1 text-sm">
                <span>Postal code (optional)</span>
                <input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} className="rounded border border-sand px-3 py-2" />
              </label>
              <label className="grid gap-1 text-sm">
                <span>Country</span>
                <input required value={country} onChange={(e) => setCountry(e.target.value)} className="rounded border border-sand px-3 py-2" />
              </label>
            </div>
            <label className="grid gap-1 text-sm">
              <span>Order notes (optional)</span>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="rounded border border-sand px-3 py-2" />
            </label>
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            <Button type="submit" loading={submitting} fullWidth>Place order</Button>
            <p className="text-xs text-muted">
              The server confirms product availability and recalculates all prices before the order is created.
            </p>
          </form>

          <aside className="h-fit rounded-[var(--radius-md)] border border-sand bg-warm-white p-6">
            <h2 className="font-display text-2xl">Order summary</h2>
            <ul className="mt-4 space-y-2 text-sm">
              {cart.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-2">
                  <span>{item.productName}{item.variantName ? ` — ${item.variantName}` : ''} × {item.quantity}</span>
                  <PriceDisplay amount={item.lineTotalCents / 100} size="sm" />
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-between border-t border-sand pt-3">
              <span>Subtotal</span>
              <PriceDisplay amount={cart.subtotalCents / 100} size="sm" />
            </div>
            <p className="mt-3 text-xs text-muted">Prices are verified again when you place the order.</p>
          </aside>
        </div>
      )}
    </Container>
  );
}
