import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { Button, Container, PriceDisplay, SectionHeading } from '../components/ui';
import { cloudinaryUrl } from '../data/media';

export default function CartPage() {
  const { cart, loading, error, updateItem, removeItem, clearCart, reload } = useCart();
  const { customer } = useAuth();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function run(id: string | null, action: () => Promise<void>) {
    setBusyId(id);
    setActionError(null);
    try {
      await action();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update the bag.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Container as="main" width="wide" className="py-10 md:py-14">
      <SectionHeading eyebrow="Shopping bag" title="Your selection" description="Items are held in your bag. Stock is confirmed at checkout." />
      {loading && <p className="mt-8 text-muted">Loading bag…</p>}
      {error && (
        <p className="mt-8 text-red-700">
          {error}{' '}
          <button type="button" onClick={() => void reload()} className="underline underline-offset-4">
            Try again
          </button>
        </p>
      )}
      {actionError && <p role="alert" className="mt-4 text-red-700">{actionError}</p>}

      {!loading && !error && cart.items.length === 0 && (
        <div className="glass mt-8 rounded-[var(--radius-lg)] p-8 text-center">
          <h2 className="font-display text-2xl">Your bag is empty.</h2>
          <p className="mt-2 text-muted">Explore the catalogue to add a piece.</p>
          <Link to="/products" className="mt-6 inline-block">
            <Button>Explore products</Button>
          </Link>
        </div>
      )}

      {cart.items.length > 0 && (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <ul className="space-y-4">
            {cart.items.map((item) => (
              <li key={item.id} className="flex flex-col gap-4 rounded-[var(--radius-md)] border border-sand bg-warm-white p-4 sm:flex-row">
                <div className="h-28 w-28 shrink-0 overflow-hidden rounded border border-sand bg-ivory">
                  {item.imagePublicId ? (
                    <img
                      src={cloudinaryUrl(item.imagePublicId, 240)}
                      alt={item.productName}
                      className="h-full w-full object-contain"
                    />
                  ) : null}
                </div>
                <div className="min-w-0 flex-1">
                  <Link to={`/products/${item.productSlug}`} className="font-display text-xl text-charcoal no-underline hover:text-walnut">
                    {item.productName}
                  </Link>
                  {item.variantName && <p className="text-sm text-muted">{item.variantName}</p>}
                  <p className="mt-1 text-xs uppercase tracking-wide text-muted">
                    SKU {item.sku} · {item.availability.replace('_', ' ')}
                  </p>
                  {!item.available && (
                    <p className="mt-1 text-sm text-red-700">This item is not available. Remove it to continue.</p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center rounded border border-sand">
                      <button
                        type="button"
                        aria-label={`Decrease quantity of ${item.productName}`}
                        disabled={busyId !== null || item.quantity <= 1}
                        onClick={() => void run(item.id, () => updateItem(item.id, item.quantity - 1))}
                        className="px-3 py-1 disabled:opacity-40"
                      >
                        −
                      </button>
                      <span data-testid={`cart-qty-${item.id}`} className="min-w-8 text-center text-sm">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label={`Increase quantity of ${item.productName}`}
                        disabled={busyId !== null || item.quantity >= 100}
                        onClick={() => void run(item.id, () => updateItem(item.id, item.quantity + 1))}
                        className="px-3 py-1 disabled:opacity-40"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => void run(item.id, () => removeItem(item.id))}
                      className="text-sm text-red-700 underline underline-offset-4 disabled:opacity-40"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                <div className="sm:text-right">
                  <PriceDisplay amount={item.lineTotalCents / 100} size="sm" />
                  <p className="mt-1 text-xs text-muted">{item.quantity} × ${(item.unitPriceCents / 100).toLocaleString('en-US')}</p>
                </div>
              </li>
            ))}
          </ul>

          <aside className="h-fit rounded-[var(--radius-md)] border border-sand bg-warm-white p-6">
            <h2 className="font-display text-2xl">Summary</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Items</dt>
                <dd>{cart.itemCount}</dd>
              </div>
              <div className="flex justify-between border-t border-sand pt-3 text-base">
                <dt>Subtotal</dt>
                <dd><PriceDisplay amount={cart.subtotalCents / 100} size="sm" /></dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted">Shipping and taxes are confirmed before payment. All prices are in USD.</p>
            <Link to="/checkout" className="mt-6 block">
              <Button fullWidth disabled={cart.items.some((item) => !item.available)}>
                Continue to checkout
              </Button>
            </Link>
            {!customer && (
              <p className="mt-3 text-xs text-muted">
                <Link to="/login" className="underline underline-offset-4">Sign in</Link> to keep your bag across devices. You can also check out as a guest.
              </p>
            )}
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => void run(null, clearCart)}
              className="mt-4 w-full text-center text-sm text-muted underline underline-offset-4 hover:text-walnut disabled:opacity-40"
            >
              Clear bag
            </button>
          </aside>
        </div>
      )}
    </Container>
  );
}
