import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import type { PublicProductDetail, PublicProductVariant } from '../types/catalogue';
import { cloudinaryUrl } from '../data/media';
import { useCart } from '../context/CartContext';
import { Button, Container, PriceDisplay } from '../components/ui';

function formatPrice(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

export default function ProductDetailPage() {
  const { slug } = useParams();
  const [product, setProduct] = useState<PublicProductDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const { addItem } = useCart();
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setError(null);
    apiRequest<PublicProductDetail>(`/products/${slug}`)
      .then((data) => {
        if (active) {
          setProduct(data);
          setSelectedVariantId(data.variants[0]?.id ?? null);
        }
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const selectedVariant: PublicProductVariant | null = useMemo(() => {
    if (!product || product.type !== 'VARIANT') return null;
    return product.variants.find((variant) => variant.id === selectedVariantId) ?? product.variants[0] ?? null;
  }, [product, selectedVariantId]);

  if (loading) return <main className="mx-auto max-w-7xl px-6 py-12">Loading product…</main>;
  if (error) return <main className="mx-auto max-w-7xl px-6 py-12 text-red-700">{error}</main>;
  if (!product) return <main className="mx-auto max-w-7xl px-6 py-12">Product not found.</main>;

  const displayPriceCents =
    product.type === 'SIMPLE'
      ? product.priceRange?.minCents ?? null
      : selectedVariant?.effectivePriceCents ?? null;

  const availability =
    product.type === 'SIMPLE'
      ? product.availability
      : selectedVariant?.stock.availability ?? product.availability;
  const canAdd =
    availability !== 'OUT_OF_STOCK' &&
    availability !== 'DISCONTINUED' &&
    (product.type === 'SIMPLE' || Boolean(selectedVariant));

  async function handleAddToCart() {
    if (!product) return;
    setAdding(true);
    setFeedback(null);
    setCartError(null);
    try {
      await addItem({
        productId: product.id,
        variantId: product.type === 'VARIANT' ? selectedVariant?.id ?? null : null,
        quantity: 1,
      });
      setFeedback('Added to bag.');
    } catch (err) {
      setCartError(err instanceof Error ? err.message : 'Could not add this item.');
    } finally {
      setAdding(false);
    }
  }

  return (
    <Container as="main" width="wide" className="py-10 md:py-14">
      <div className="mb-6 text-sm">
        <Link to="/products" className="text-muted underline underline-offset-4 hover:text-walnut">
          Back to products
        </Link>
      </div>
      <div className="grid gap-10 lg:grid-cols-2">
        <section>
          <div className="grid gap-4">
            {product.images.map((image) => (
              <img
                key={image.cloudinaryPublicId + image.sortOrder}
                src={cloudinaryUrl(image.cloudinaryPublicId, 960)}
                alt={image.alt ?? product.name}
                className="w-full rounded border border-sand bg-warm-white object-contain"
                loading="lazy"
              />
            ))}
            {product.images.length === 0 && product.primaryImage && (
              <img
                src={cloudinaryUrl(product.primaryImage.cloudinaryPublicId, 960)}
                alt={product.primaryImage.alt ?? product.name}
                className="w-full rounded border border-sand bg-warm-white object-contain"
              />
            )}
          </div>
        </section>
        <section>
          <p className="eyebrow text-bronze-ink">{product.category.name}</p>
          <h1 className="type-display mt-2 text-4xl md:text-5xl">{product.name}</h1>
          {product.shortDescription && <p className="mt-4 text-muted">{product.shortDescription}</p>}
          {displayPriceCents != null && (
            <PriceDisplay amount={displayPriceCents / 100} size="lg" className="mt-6 block" />
          )}
          <p className="mt-2 text-sm uppercase tracking-wide text-muted">{availability.replace('_', ' ')}</p>

          {product.type === 'VARIANT' && product.variants.length > 0 && (
            <div className="mt-6">
              <h2 className="mb-2 text-sm font-medium">Variants</h2>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => {
                      setSelectedVariantId(variant.id);
                      setFeedback(null);
                    }}
                    className={`rounded border px-3 py-2 text-sm ${
                      selectedVariant?.id === variant.id ? 'border-charcoal bg-charcoal text-warm-white' : 'border-sand'
                    }`}
                  >
                    {variant.name ?? variant.sku}
                  </button>
                ))}
              </div>
              {selectedVariant && (
                <p className="mt-3 text-sm text-muted">
                  SKU {selectedVariant.sku} · {selectedVariant.stock.availability.replace('_', ' ')} · {selectedVariant.stock.availableQuantity} available
                </p>
              )}
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Button onClick={() => void handleAddToCart()} loading={adding} disabled={!canAdd} size="lg">
              {canAdd ? 'Add to bag' : 'Unavailable'}
            </Button>
            {feedback && (
              <p role="status" className="text-sm text-success">
                {feedback}{' '}
                <Link to="/cart" className="underline underline-offset-4">
                  View bag
                </Link>
              </p>
            )}
            {cartError && <p role="alert" className="text-sm text-red-700">{cartError}</p>}
          </div>

          {product.description && <p className="mt-8 leading-relaxed">{product.description}</p>}

          {product.attributes.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-2 text-sm font-medium">Specifications</h2>
              <dl className="grid gap-2 text-sm">
                {product.attributes.map((attribute) => (
                  <div key={attribute.attributeId} className="flex justify-between border-b border-sand py-2">
                    <dt className="text-muted">{attribute.attributeId}</dt>
                    <dd>{attribute.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {displayPriceCents != null && (
            <p className="mt-8 text-xs text-muted">
              Price shown in USD: {formatPrice(displayPriceCents)}. Final price is confirmed at checkout.
            </p>
          )}
        </section>
      </div>
    </Container>
  );
}
