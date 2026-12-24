import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import type { PublicProductDetail, PublicProductVariant } from '../types/catalogue';
import { cloudinaryUrl } from '../data/media';

function formatPrice(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

export default function ProductDetailPage() {
  const { slug } = useParams();
  const [product, setProduct] = useState<PublicProductDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);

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

  const displayPrice =
    product.type === 'SIMPLE'
      ? product.priceRange
        ? formatPrice(product.priceRange.minCents)
        : 'Price unavailable'
      : selectedVariant
        ? formatPrice(selectedVariant.effectivePriceCents)
        : 'Price unavailable';

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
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
          <p className="text-sm uppercase tracking-wide text-muted">{product.category.name}</p>
          <h1 className="type-display mt-2 text-4xl">{product.name}</h1>
          {product.shortDescription && <p className="mt-4 text-muted">{product.shortDescription}</p>}
          <p className="mt-6 text-2xl">{displayPrice}</p>
          <p className="mt-2 text-sm uppercase tracking-wide text-muted">{product.availability.replace('_', ' ')}</p>

          {product.type === 'VARIANT' && product.variants.length > 0 && (
            <div className="mt-6">
              <h2 className="mb-2 text-sm font-medium">Variants</h2>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => setSelectedVariantId(variant.id)}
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
        </section>
      </div>
    </main>
  );
}
