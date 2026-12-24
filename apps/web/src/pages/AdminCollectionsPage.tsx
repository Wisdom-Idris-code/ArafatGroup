import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, ApiRequestError } from '../lib/api';
import { clearAdminToken, getAdminToken } from '../lib/auth';
import type { AdminCollection } from '../types/admin';

function handleUnauthorized(error: unknown, navigate: (path: string) => void): boolean {
  if (error instanceof ApiRequestError && error.status === 401) {
    clearAdminToken();
    navigate('/admin/login');
    return true;
  }
  return false;
}

export default function AdminCollectionsPage() {
  const navigate = useNavigate();
  const token = getAdminToken();
  const [collections, setCollections] = useState<AdminCollection[]>([]);
  const [products, setProducts] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [imagePublicId, setImagePublicId] = useState('');

  const [editId, setEditId] = useState('');
  const [editName, setEditName] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editSortOrder, setEditSortOrder] = useState('0');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editImagePublicId, setEditImagePublicId] = useState('');
  const [productsJson, setProductsJson] = useState('[]');

  useEffect(() => {
    if (!token) navigate('/admin/login');
  }, [token, navigate]);

  if (!token) return null;

  async function load() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [collectionResult, productResult] = await Promise.all([
        apiRequest<AdminCollection[]>('/admin/collections', { token }),
        apiRequest<{ items: Array<{ id: string; name: string }> }>('/admin/products', { token, query: { page: 1, limit: 100 } }),
      ]);
      setCollections(collectionResult);
      setProducts(productResult.items);
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Could not load collections.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  async function createCollection() {
    await run(() => apiRequest('/admin/collections', {
      method: 'POST',
      token,
      body: {
        name,
        slug: slug || undefined,
        description: description || undefined,
        sortOrder: Number(sortOrder),
        isActive,
        imagePublicId: imagePublicId || undefined,
      },
    }), 'Collection created.');
  }

  function startEdit(collection: AdminCollection) {
    setEditId(collection.id);
    setEditName(collection.name);
    setEditSlug(collection.slug);
    setEditDescription(collection.description ?? '');
    setEditSortOrder(String(collection.sortOrder));
    setEditIsActive(collection.isActive);
    setEditImagePublicId(collection.imagePublicId ?? '');
    void loadCollectionProducts(collection.id);
  }

  async function loadCollectionProducts(collectionId: string) {
    try {
      const detail = await apiRequest<AdminCollection>(`/admin/collections/${collectionId}`, { token });
      setProductsJson(JSON.stringify(detail.products ?? [], null, 2));
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Could not load collection.');
    }
  }

  async function saveCollection() {
    if (!editId) return;
    let products: unknown;
    try {
      products = JSON.parse(productsJson);
    } catch {
      setError('Collection products must be valid JSON.');
      return;
    }
    await run(() => apiRequest(`/admin/collections/${editId}`, {
      method: 'PATCH',
      token,
      body: {
        name: editName,
        slug: editSlug,
        description: editDescription || null,
        sortOrder: Number(editSortOrder),
        isActive: editIsActive,
        imagePublicId: editImagePublicId || null,
      },
    }), 'Collection updated.');
    await run(() => apiRequest(`/admin/collections/${editId}/products`, {
      method: 'PUT',
      token,
      body: { products },
    }), 'Collection products updated.');
  }

  async function deleteCollection(collectionId: string) {
    await run(() => apiRequest(`/admin/collections/${collectionId}`, { method: 'DELETE', token }), 'Collection deleted.');
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="type-display text-3xl">Collections</h1>
        <div className="flex gap-2">
          <button type="button" onClick={() => navigate('/admin')} className="rounded border border-sand px-4 py-2">Dashboard</button>
          <button type="button" onClick={() => { clearAdminToken(); navigate('/admin/login'); }} className="rounded border border-sand px-4 py-2">Sign out</button>
        </div>
      </div>
      {message && <p className="mb-4 text-green-700">{message}</p>}
      {error && <p className="mb-4 text-red-700">{error}</p>}
      {loading && <p>Loading…</p>}

      <section className="mb-8 rounded border border-sand p-6">
        <h2 className="mb-4 text-lg font-medium">Create collection</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="rounded border border-sand px-3 py-2" />
          <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="Slug" className="rounded border border-sand px-3 py-2" />
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className="rounded border border-sand px-3 py-2" />
          <input value={imagePublicId} onChange={(e) => setImagePublicId(e.target.value)} placeholder="Image public ID" className="rounded border border-sand px-3 py-2" />
          <input value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} placeholder="Sort order" className="rounded border border-sand px-3 py-2" />
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Active
          </label>
          <button type="button" onClick={() => void createCollection()} className="rounded bg-charcoal px-4 py-2 text-warm-white md:col-span-2">Create collection</button>
        </div>
      </section>

      {editId && (
        <section className="mb-8 rounded border border-sand p-6">
          <h2 className="mb-4 text-lg font-medium">Edit collection</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Name" className="rounded border border-sand px-3 py-2" />
            <input value={editSlug} onChange={(e) => setEditSlug(e.target.value)} placeholder="Slug" className="rounded border border-sand px-3 py-2" />
            <input value={editDescription} onChange={(e) => setEditDescription(e.target.value)} placeholder="Description" className="rounded border border-sand px-3 py-2" />
            <input value={editImagePublicId} onChange={(e) => setEditImagePublicId(e.target.value)} placeholder="Image public ID" className="rounded border border-sand px-3 py-2" />
            <input value={editSortOrder} onChange={(e) => setEditSortOrder(e.target.value)} placeholder="Sort order" className="rounded border border-sand px-3 py-2" />
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={editIsActive} onChange={(e) => setEditIsActive(e.target.checked)} />
              Active
            </label>
            <textarea value={productsJson} onChange={(e) => setProductsJson(e.target.value)} placeholder='[{"productId":"...","sortOrder":0}]' className="rounded border border-sand px-3 py-2 md:col-span-2" />
            <button type="button" onClick={() => void saveCollection()} className="rounded bg-charcoal px-4 py-2 text-warm-white md:col-span-2">Save collection</button>
          </div>
        </section>
      )}

      <section className="rounded border border-sand p-6">
        <h2 className="mb-4 text-lg font-medium">Collection list</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-sand text-left">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Slug</th>
                <th className="py-2 pr-4">Active</th>
                <th className="py-2 pr-4">ID</th>
                <th className="py-2 pr-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {collections.map((collection) => (
                <tr key={collection.id} className="border-b border-sand">
                  <td className="py-2 pr-4">{collection.name}</td>
                  <td className="py-2 pr-4">{collection.slug}</td>
                  <td className="py-2 pr-4">{collection.isActive ? 'Yes' : 'No'}</td>
                  <td className="py-2 pr-4 font-mono text-xs">{collection.id}</td>
                  <td className="py-2 pr-4">
                    <button type="button" onClick={() => startEdit(collection)} className="mr-2 rounded border border-sand px-2 py-1">Edit</button>
                    <button type="button" onClick={() => void deleteCollection(collection.id)} className="rounded border border-red-300 px-2 py-1 text-red-700">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="mt-4 text-sm text-muted">Available products: {products.map((item) => `${item.name} (${item.id})`).join(', ')}</p>
    </main>
  );
}
