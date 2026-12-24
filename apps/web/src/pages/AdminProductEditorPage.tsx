import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiRequest, ApiRequestError } from '../lib/api';
import { clearAdminToken, getAdminToken } from '../lib/auth';
import { cloudinaryUrl } from '../data/media';
import type { AdminProduct, AdminProductVariant, AdminProductImage } from '../types/admin';

function handleUnauthorized(error: unknown, navigate: (path: string) => void): boolean {
  if (error instanceof ApiRequestError && error.status === 401) {
    clearAdminToken();
    navigate('/admin/login');
    return true;
  }
  return false;
}

export default function AdminProductEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const token = getAdminToken();
  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [variants, setVariants] = useState<AdminProductVariant[]>([]);
  const [images, setImages] = useState<AdminProductImage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [sku, setSku] = useState('');
  const [priceCents, setPriceCents] = useState('');
  const [salePriceCents, setSalePriceCents] = useState('');
  const [availabilityMode, setAvailabilityMode] = useState('AUTO');
  const [lowStockThreshold, setLowStockThreshold] = useState('');
  const [widthMm, setWidthMm] = useState('');
  const [heightMm, setHeightMm] = useState('');
  const [depthMm, setDepthMm] = useState('');
  const [weightGrams, setWeightGrams] = useState('');
  const [status, setStatus] = useState('DRAFT');
  const [isFeatured, setIsFeatured] = useState(false);

  const [variantSku, setVariantSku] = useState('');
  const [variantName, setVariantName] = useState('');
  const [variantPriceCents, setVariantPriceCents] = useState('50000');
  const [variantOptionValues, setVariantOptionValues] = useState('[{"attributeId":"","attributeValueId":""}]');

  const [imagePublicId, setImagePublicId] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [imageSortOrder, setImageSortOrder] = useState('0');
  const [imagePrimary, setImagePrimary] = useState(false);

  useEffect(() => {
    if (!token) navigate('/admin/login');
  }, [token, navigate]);

  if (!token) return null;

  async function load() {
    if (!token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const [productResult, variantResult, imageResult] = await Promise.all([
        apiRequest<AdminProduct>(`/admin/products/${id}`, { token }),
        apiRequest<AdminProductVariant[]>(`/admin/products/${id}/variants`, { token }),
        apiRequest<AdminProductImage[]>(`/admin/products/${id}/images`, { token }),
      ]);
      setProduct(productResult);
      setVariants(variantResult);
      setImages(imageResult);
      setName(productResult.name);
      setSlug(productResult.slug);
      setShortDescription(productResult.shortDescription ?? '');
      setDescription(productResult.description ?? '');
      setCategoryId(productResult.categoryId);
      setSku(productResult.sku ?? '');
      setPriceCents(productResult.priceCents?.toString() ?? '');
      setSalePriceCents(productResult.salePriceCents?.toString() ?? '');
      setAvailabilityMode(productResult.availabilityMode);
      setLowStockThreshold(productResult.lowStockThreshold?.toString() ?? '');
      setWidthMm(productResult.widthMm?.toString() ?? '');
      setHeightMm(productResult.heightMm?.toString() ?? '');
      setDepthMm(productResult.depthMm?.toString() ?? '');
      setWeightGrams(productResult.weightGrams?.toString() ?? '');
      setStatus(productResult.status);
      setIsFeatured(productResult.isFeatured);
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Could not load product.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function run(action: () => Promise<unknown>, success: string) {
    setError(null);
    setMessage(null);
    try {
      await action();
      setMessage(success);
      await load();
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Request failed.');
    }
  }

  async function saveProduct() {
    if (!id) return;
    const body: Record<string, unknown> = {
      name,
      slug,
      shortDescription: shortDescription || null,
      description: description || null,
      categoryId,
      availabilityMode,
      isFeatured,
    };
    if (product?.type === 'SIMPLE') {
      body.sku = sku;
      body.priceCents = Number(priceCents);
      body.salePriceCents = salePriceCents ? Number(salePriceCents) : null;
      body.lowStockThreshold = lowStockThreshold ? Number(lowStockThreshold) : undefined;
    }
    if (widthMm) body.widthMm = Number(widthMm);
    if (heightMm) body.heightMm = Number(heightMm);
    if (depthMm) body.depthMm = Number(depthMm);
    if (weightGrams) body.weightGrams = Number(weightGrams);
    await run(() => apiRequest(`/admin/products/${id}`, { method: 'PATCH', token, body }), 'Product updated.');
  }

  async function changeStatus() {
    if (!id) return;
    await run(() => apiRequest(`/admin/products/${id}/status`, { method: 'PATCH', token, body: { status } }), 'Status updated.');
  }

  async function setFeatured() {
    if (!id) return;
    await run(() => apiRequest(`/admin/products/${id}/featured`, { method: 'PATCH', token, body: { isFeatured } }), 'Featured updated.');
  }

  async function createVariant() {
    if (!id) return;
    let optionValues: { attributeId: string; attributeValueId: string }[];
    try {
      optionValues = JSON.parse(variantOptionValues);
    } catch {
      setError('Variant option values must be valid JSON.');
      return;
    }
    await run(() => apiRequest(`/admin/products/${id}/variants`, {
      method: 'POST',
      token,
      body: {
        sku: variantSku,
        name: variantName || undefined,
        priceCents: Number(variantPriceCents),
        optionValues,
      },
    }), 'Variant created.');
  }

  async function deleteVariant(variantId: string) {
    await run(() => apiRequest(`/admin/variants/${variantId}`, { method: 'DELETE', token }), 'Variant deleted.');
  }

  async function addImage() {
    if (!id) return;
    await run(() => apiRequest(`/admin/products/${id}/images`, {
      method: 'POST',
      token,
      body: {
        cloudinaryPublicId: imagePublicId,
        alt: imageAlt || undefined,
        sortOrder: Number(imageSortOrder),
        isPrimary: imagePrimary,
      },
    }), 'Image added.');
  }

  async function removeImage(imageId: string) {
    await run(() => apiRequest(`/admin/images/${imageId}`, { method: 'DELETE', token }), 'Image removed.');
  }

  async function moveImage(imageId: string, direction: 'up' | 'down') {
    const sorted = [...images].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
    const index = sorted.findIndex((image) => image.id === imageId);
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || targetIndex < 0 || targetIndex >= sorted.length) return;
    const current = sorted[index]!;
    const target = sorted[targetIndex]!;
    await run(async () => {
      await apiRequest(`/admin/images/${current.id}`, { method: 'PATCH', token, body: { sortOrder: targetIndex } });
      await apiRequest(`/admin/images/${target.id}`, { method: 'PATCH', token, body: { sortOrder: index } });
    }, 'Image order updated.');
  }

  async function updateImage(imageId: string, isPrimary: boolean, sortOrder: number) {
    await run(() => apiRequest(`/admin/images/${imageId}`, {
      method: 'PATCH',
      token,
      body: { isPrimary, sortOrder },
    }), 'Image updated.');
  }

  if (loading && !product) return <main className="mx-auto max-w-7xl px-6 py-12">Loading…</main>;

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="type-display text-3xl">Edit product</h1>
        <div className="flex gap-2">
          <button type="button" onClick={() => navigate('/admin/products')} className="rounded border border-sand px-4 py-2">Products</button>
          <button type="button" onClick={() => { clearAdminToken(); navigate('/admin/login'); }} className="rounded border border-sand px-4 py-2">Sign out</button>
        </div>
      </div>
      {message && <p className="mb-4 text-green-700">{message}</p>}
      {error && <p className="mb-4 text-red-700">{error}</p>}
      {product && (
        <>
          <section className="mb-8 rounded border border-sand p-6">
            <h2 className="mb-4 text-lg font-medium">Product details</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="rounded border border-sand px-3 py-2" />
              <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="Slug" className="rounded border border-sand px-3 py-2" />
              <input value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} placeholder="Short description" className="rounded border border-sand px-3 py-2" />
              <input value={categoryId} onChange={(e) => setCategoryId(e.target.value)} placeholder="Category ID" className="rounded border border-sand px-3 py-2" />
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className="rounded border border-sand px-3 py-2 md:col-span-2" />
              {product.type === 'SIMPLE' && (
                <>
                  <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="SKU" className="rounded border border-sand px-3 py-2" />
                  <input value={priceCents} onChange={(e) => setPriceCents(e.target.value)} placeholder="Price cents" className="rounded border border-sand px-3 py-2" />
                  <input value={salePriceCents} onChange={(e) => setSalePriceCents(e.target.value)} placeholder="Sale price cents" className="rounded border border-sand px-3 py-2" />
                  <input value={lowStockThreshold} onChange={(e) => setLowStockThreshold(e.target.value)} placeholder="Low stock threshold" className="rounded border border-sand px-3 py-2" />
                </>
              )}
              <select value={availabilityMode} onChange={(e) => setAvailabilityMode(e.target.value)} className="rounded border border-sand px-3 py-2">
                <option value="AUTO">Auto</option>
                <option value="PREORDER">Preorder</option>
                <option value="DISCONTINUED">Discontinued</option>
              </select>
              <input value={widthMm} onChange={(e) => setWidthMm(e.target.value)} placeholder="Width mm" className="rounded border border-sand px-3 py-2" />
              <input value={heightMm} onChange={(e) => setHeightMm(e.target.value)} placeholder="Height mm" className="rounded border border-sand px-3 py-2" />
              <input value={depthMm} onChange={(e) => setDepthMm(e.target.value)} placeholder="Depth mm" className="rounded border border-sand px-3 py-2" />
              <input value={weightGrams} onChange={(e) => setWeightGrams(e.target.value)} placeholder="Weight grams" className="rounded border border-sand px-3 py-2" />
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
                Featured
              </label>
              <button type="button" onClick={() => void saveProduct()} className="rounded bg-charcoal px-4 py-2 text-warm-white md:col-span-2">Save product</button>
            </div>
          </section>

          <section className="mb-8 rounded border border-sand p-6">
            <h2 className="mb-4 text-lg font-medium">Publication</h2>
            <div className="flex flex-wrap items-center gap-3">
              <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded border border-sand px-3 py-2">
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
                <option value="ARCHIVED">Archived</option>
              </select>
              <button type="button" onClick={() => void changeStatus()} className="rounded bg-charcoal px-4 py-2 text-warm-white">Update status</button>
              <button type="button" onClick={() => void setFeatured()} className="rounded border border-sand px-4 py-2">Update featured flag</button>
            </div>
          </section>

          {product.type === 'VARIANT' && (
            <section className="mb-8 rounded border border-sand p-6">
              <h2 className="mb-4 text-lg font-medium">Variants</h2>
              <div className="mb-6 grid gap-3 md:grid-cols-2">
                <input value={variantSku} onChange={(e) => setVariantSku(e.target.value)} placeholder="SKU" className="rounded border border-sand px-3 py-2" />
                <input value={variantName} onChange={(e) => setVariantName(e.target.value)} placeholder="Name" className="rounded border border-sand px-3 py-2" />
                <input value={variantPriceCents} onChange={(e) => setVariantPriceCents(e.target.value)} placeholder="Price cents" className="rounded border border-sand px-3 py-2" />
                <textarea value={variantOptionValues} onChange={(e) => setVariantOptionValues(e.target.value)} placeholder='[{"attributeId":"...","attributeValueId":"..."}]' className="rounded border border-sand px-3 py-2 md:col-span-2" />
                <button type="button" onClick={() => void createVariant()} className="rounded bg-charcoal px-4 py-2 text-warm-white md:col-span-2">Create variant</button>
              </div>
              <div className="space-y-3">
                {variants.map((variant) => (
                  <div key={variant.id} className="rounded border border-sand p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{variant.name ?? variant.sku}</p>
                        <p className="text-sm text-muted">SKU {variant.sku} · {variant.priceCents} cents · {variant.availableQuantity} available · {variant.isActive ? 'Active' : 'Inactive'}</p>
                      </div>
                      <button type="button" onClick={() => void deleteVariant(variant.id)} className="rounded border border-red-300 px-3 py-1 text-red-700">Delete</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="mb-8 rounded border border-sand p-6">
            <h2 className="mb-4 text-lg font-medium">Images</h2>
            <div className="mb-6 grid gap-3 md:grid-cols-2">
              <input value={imagePublicId} onChange={(e) => setImagePublicId(e.target.value)} placeholder="Cloudinary public ID" className="rounded border border-sand px-3 py-2" />
              <input value={imageAlt} onChange={(e) => setImageAlt(e.target.value)} placeholder="Alt text" className="rounded border border-sand px-3 py-2" />
              <input value={imageSortOrder} onChange={(e) => setImageSortOrder(e.target.value)} placeholder="Sort order" className="rounded border border-sand px-3 py-2" />
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={imagePrimary} onChange={(e) => setImagePrimary(e.target.checked)} />
                Primary
              </label>
              <button type="button" onClick={() => void addImage()} className="rounded bg-charcoal px-4 py-2 text-warm-white md:col-span-2">Add image</button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[...images].sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id)).map((image) => (
                <div key={image.id} className="rounded border border-sand p-3">
                  <img src={cloudinaryUrl(image.cloudinaryPublicId, 320)} alt={image.alt ?? product.name} className="mb-3 w-full rounded" />
                  <p className="text-xs text-muted">{image.cloudinaryPublicId}</p>
                  <p className="text-xs">Sort {image.sortOrder} · {image.isPrimary ? 'Primary' : 'Secondary'}</p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => void moveImage(image.id, 'up')} className="rounded border border-sand px-2 py-1 text-xs">Move up</button>
                    <button type="button" onClick={() => void moveImage(image.id, 'down')} className="rounded border border-sand px-2 py-1 text-xs">Move down</button>
                    <button type="button" onClick={() => void updateImage(image.id, true, image.sortOrder)} className="rounded border border-sand px-2 py-1 text-xs">Make primary</button>
                    <button type="button" onClick={() => void removeImage(image.id)} className="rounded border border-red-300 px-2 py-1 text-xs text-red-700">Remove</button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
