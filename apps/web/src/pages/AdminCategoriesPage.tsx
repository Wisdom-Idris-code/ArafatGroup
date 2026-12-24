import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, ApiRequestError } from '../lib/api';
import { clearAdminToken, getAdminToken } from '../lib/auth';
import type { AdminCategory } from '../types/admin';

function handleUnauthorized(error: unknown, navigate: (path: string) => void): boolean {
  if (error instanceof ApiRequestError && error.status === 401) {
    clearAdminToken();
    navigate('/admin/login');
    return true;
  }
  return false;
}

export default function AdminCategoriesPage() {
  const navigate = useNavigate();
  const token = getAdminToken();
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [attributes, setAttributes] = useState<Array<{ id: string; name: string; type: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [parentId, setParentId] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [attributesJson, setAttributesJson] = useState('[]');

  const [editId, setEditId] = useState('');
  const [editName, setEditName] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editParentId, setEditParentId] = useState('');
  const [editSortOrder, setEditSortOrder] = useState('0');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editAttributesJson, setEditAttributesJson] = useState('[]');

  useEffect(() => {
    if (!token) navigate('/admin/login');
  }, [token, navigate]);

  if (!token) return null;

  async function load() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [categoryResult, attributeResult] = await Promise.all([
        apiRequest<AdminCategory[]>('/admin/categories', { token }),
        apiRequest<Array<{ id: string; name: string; type: string }>>('/admin/attributes', { token }),
      ]);
      setCategories(categoryResult);
      setAttributes(attributeResult);
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Could not load categories.');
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

  async function createCategory() {
    let attributes: unknown;
    try {
      attributes = JSON.parse(attributesJson);
    } catch {
      setError('Category attributes must be valid JSON.');
      return;
    }
    await run(() => apiRequest('/admin/categories', {
      method: 'POST',
      token,
      body: {
        name,
        slug: slug || undefined,
        description: description || undefined,
        parentId: parentId || undefined,
        sortOrder: Number(sortOrder),
        isActive,
        attributes,
      },
    }), 'Category created.');
  }

  function startEdit(category: AdminCategory) {
    setEditId(category.id);
    setEditName(category.name);
    setEditSlug(category.slug);
    setEditDescription(category.description ?? '');
    setEditParentId(category.parentId ?? '');
    setEditSortOrder(String(category.sortOrder));
    setEditIsActive(category.isActive);
    setEditAttributesJson(JSON.stringify(category.attributes?.map((item) => ({
      attributeId: item.attributeId,
      isRequired: item.isRequired,
      isVariantDefining: item.isVariantDefining,
      sortOrder: item.sortOrder,
    })) ?? [], null, 2));
  }

  async function saveCategory() {
    if (!editId) return;
    let attributes: unknown;
    try {
      attributes = JSON.parse(editAttributesJson);
    } catch {
      setError('Category attributes must be valid JSON.');
      return;
    }
    await run(() => apiRequest(`/admin/categories/${editId}`, {
      method: 'PATCH',
      token,
      body: {
        name: editName,
        slug: editSlug,
        description: editDescription || null,
        parentId: editParentId || null,
        sortOrder: Number(editSortOrder),
        isActive: editIsActive,
      },
    }), 'Category updated.');
    await run(() => apiRequest(`/admin/categories/${editId}/attributes`, {
      method: 'PUT',
      token,
      body: { attributes },
    }), 'Category attributes updated.');
  }

  async function deleteCategory(categoryId: string) {
    await run(() => apiRequest(`/admin/categories/${categoryId}`, { method: 'DELETE', token }), 'Category deleted.');
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="type-display text-3xl">Categories</h1>
        <div className="flex gap-2">
          <button type="button" onClick={() => navigate('/admin')} className="rounded border border-sand px-4 py-2">Dashboard</button>
          <button type="button" onClick={() => { clearAdminToken(); navigate('/admin/login'); }} className="rounded border border-sand px-4 py-2">Sign out</button>
        </div>
      </div>
      {message && <p className="mb-4 text-green-700">{message}</p>}
      {error && <p className="mb-4 text-red-700">{error}</p>}
      {loading && <p>Loading…</p>}

      <section className="mb-8 rounded border border-sand p-6">
        <h2 className="mb-4 text-lg font-medium">Create category</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="rounded border border-sand px-3 py-2" />
          <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="Slug" className="rounded border border-sand px-3 py-2" />
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description" className="rounded border border-sand px-3 py-2" />
          <select value={parentId} onChange={(e) => setParentId(e.target.value)} className="rounded border border-sand px-3 py-2">
            <option value="">No parent</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
          <input value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} placeholder="Sort order" className="rounded border border-sand px-3 py-2" />
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Active
          </label>
          <textarea value={attributesJson} onChange={(e) => setAttributesJson(e.target.value)} placeholder='[{"attributeId":"...","isRequired":false,"isVariantDefining":false,"sortOrder":0}]' className="rounded border border-sand px-3 py-2 md:col-span-2" />
          <button type="button" onClick={() => void createCategory()} className="rounded bg-charcoal px-4 py-2 text-warm-white md:col-span-2">Create category</button>
        </div>
      </section>

      {editId && (
        <section className="mb-8 rounded border border-sand p-6">
          <h2 className="mb-4 text-lg font-medium">Edit category</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Name" className="rounded border border-sand px-3 py-2" />
            <input value={editSlug} onChange={(e) => setEditSlug(e.target.value)} placeholder="Slug" className="rounded border border-sand px-3 py-2" />
            <input value={editDescription} onChange={(e) => setEditDescription(e.target.value)} placeholder="Description" className="rounded border border-sand px-3 py-2" />
            <select value={editParentId} onChange={(e) => setEditParentId(e.target.value)} className="rounded border border-sand px-3 py-2">
              <option value="">No parent</option>
              {categories.filter((item) => item.id !== editId).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
            <input value={editSortOrder} onChange={(e) => setEditSortOrder(e.target.value)} placeholder="Sort order" className="rounded border border-sand px-3 py-2" />
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={editIsActive} onChange={(e) => setEditIsActive(e.target.checked)} />
              Active
            </label>
            <textarea value={editAttributesJson} onChange={(e) => setEditAttributesJson(e.target.value)} className="rounded border border-sand px-3 py-2 md:col-span-2" />
            <button type="button" onClick={() => void saveCategory()} className="rounded bg-charcoal px-4 py-2 text-warm-white md:col-span-2">Save category</button>
          </div>
        </section>
      )}

      <section className="rounded border border-sand p-6">
        <h2 className="mb-4 text-lg font-medium">Category list</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-sand text-left">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Slug</th>
                <th className="py-2 pr-4">Parent</th>
                <th className="py-2 pr-4">Active</th>
                <th className="py-2 pr-4">ID</th>
                <th className="py-2 pr-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => (
                <tr key={category.id} className="border-b border-sand">
                  <td className="py-2 pr-4">{category.name}</td>
                  <td className="py-2 pr-4">{category.slug}</td>
                  <td className="py-2 pr-4">{category.parentId ?? '—'}</td>
                  <td className="py-2 pr-4">{category.isActive ? 'Yes' : 'No'}</td>
                  <td className="py-2 pr-4 font-mono text-xs">{category.id}</td>
                  <td className="py-2 pr-4">
                    <button type="button" onClick={() => startEdit(category)} className="mr-2 rounded border border-sand px-2 py-1">Edit</button>
                    <button type="button" onClick={() => void deleteCategory(category.id)} className="rounded border border-red-300 px-2 py-1 text-red-700">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="mt-4 text-sm text-muted">Available attributes: {attributes.map((item) => `${item.name} (${item.id})`).join(', ')}</p>
    </main>
  );
}
