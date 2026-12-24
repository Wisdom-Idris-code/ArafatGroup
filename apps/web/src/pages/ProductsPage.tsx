import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import type { PublicProductListResult, PublicProductListItem } from '../types/catalogue';
import { cloudinaryUrl } from '../data/media';

function formatPrice(cents: number): string {
  return `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

export default function ProductsPage() {
  const [result, setResult] = useState<PublicProductListResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState('newest');
  const [q, setQ] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiRequest<PublicProductListResult>('/products', {
      query: { page, limit: 12, sort, q: q || undefined },
    })
      .then((data) => {
        if (active) setResult(data);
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
  }, [page, sort, q]);

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="type-display text-4xl">Products</h1>
          <p className="mt-2 text-muted">Real catalogue data from the backend.</p>
        </div>
        <div className="flex gap-3">
          <input
            value={q}
            onChange={(event) => {
              setPage(1);
              setQ(event.target.value);
            }}
            placeholder="Search"
            className="rounded border border-sand px-3 py-2"
          />
          <select value={sort} onChange={(event) => setSort(event.target.value)} className="rounded border border-sand px-3 py-2">
            <option value="newest">Newest</option>
            <option value="price-asc">Price ascending</option>
            <option value="price-desc">Price descending</option>
            <option value="featured">Featured</option>
          </select>
        </div>
      </div>

      {loading && <p>Loading products…</p>}
      {error && <p className="text-red-700">{error}</p>}
      {!loading && !error && result && result.items.length === 0 && <p>No products found.</p>}

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {result?.items.map((product: PublicProductListItem) => (
          <Link key={product.id} to={`/products/${product.slug}`} className="block">
            <article className="overflow-hidden rounded border border-sand bg-warm-white">
              {product.primaryImage && (
                <img
                  src={cloudinaryUrl(product.primaryImage.cloudinaryPublicId, 640)}
                  alt={product.primaryImage.alt ?? product.name}
                  className="aspect-[4/3] w-full object-contain"
                  loading="lazy"
                />
              )}
              <div className="p-4">
                <h2 className="font-medium">{product.name}</h2>
                <p className="mt-1 text-sm text-muted">{product.category.name}</p>
                {product.priceRange && (
                  <p className="mt-2">
                    {product.priceRange.minCents === product.priceRange.maxCents
                      ? formatPrice(product.priceRange.minCents)
                      : `${formatPrice(product.priceRange.minCents)} – ${formatPrice(product.priceRange.maxCents)}`}
                  </p>
                )}
                <p className="mt-1 text-xs uppercase tracking-wide text-muted">{product.availability.replace('_', ' ')}</p>
              </div>
            </article>
          </Link>
        ))}
      </div>

      {result && result.total > result.limit && (
        <div className="mt-8 flex justify-center gap-3">
          <button disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded border border-sand px-4 py-2 disabled:opacity-40">
            Previous
          </button>
          <button disabled={page * result.limit >= result.total} onClick={() => setPage((value) => value + 1)} className="rounded border border-sand px-4 py-2 disabled:opacity-40">
            Next
          </button>
        </div>
      )}
    </main>
  );
}
