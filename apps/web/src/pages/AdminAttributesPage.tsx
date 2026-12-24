import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, ApiRequestError } from '../lib/api';
import { clearAdminToken, getAdminToken } from '../lib/auth';
import type { AdminAttribute, AdminAttributeValue } from '../types/admin';

function handleUnauthorized(error: unknown, navigate: (path: string) => void): boolean {
  if (error instanceof ApiRequestError && error.status === 401) {
    clearAdminToken();
    navigate('/admin/login');
    return true;
  }
  return false;
}

export default function AdminAttributesPage() {
  const navigate = useNavigate();
  const token = getAdminToken();
  const [attributes, setAttributes] = useState<AdminAttribute[]>([]);
  const [values, setValues] = useState<AdminAttributeValue[]>([]);
  const [selectedAttributeId, setSelectedAttributeId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [type, setType] = useState<'SELECT' | 'SPECIFICATION'>('SELECT');
  const [unit, setUnit] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);

  const [editId, setEditId] = useState('');
  const [editName, setEditName] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [editType, setEditType] = useState<'SELECT' | 'SPECIFICATION'>('SELECT');
  const [editUnit, setEditUnit] = useState('');
  const [editSortOrder, setEditSortOrder] = useState('0');
  const [editIsActive, setEditIsActive] = useState(true);

  const [valueText, setValueText] = useState('');
  const [valueSlug, setValueSlug] = useState('');
  const [valueSortOrder, setValueSortOrder] = useState('0');
  const [valueIsActive, setValueIsActive] = useState(true);

  const [editValueId, setEditValueId] = useState('');
  const [editValueText, setEditValueText] = useState('');
  const [editValueSlug, setEditValueSlug] = useState('');
  const [editValueSortOrder, setEditValueSortOrder] = useState('0');
  const [editValueIsActive, setEditValueIsActive] = useState(true);

  useEffect(() => {
    if (!token) navigate('/admin/login');
  }, [token, navigate]);

  if (!token) return null;

  async function load() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const result = await apiRequest<AdminAttribute[]>('/admin/attributes', { token });
      setAttributes(result);
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Could not load attributes.');
    } finally {
      setLoading(false);
    }
  }

  async function loadValues(attributeId: string) {
    if (!token || !attributeId) return;
    try {
      const result = await apiRequest<AdminAttribute & { values?: AdminAttributeValue[] }>(`/admin/attributes/${attributeId}`, { token });
      setValues((result as { values?: AdminAttributeValue[] }).values ?? []);
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Could not load values.');
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedAttributeId) void loadValues(selectedAttributeId);
  }, [selectedAttributeId]);

  async function run(action: () => Promise<unknown>, success: string) {
    setError(null);
    setMessage(null);
    try {
      await action();
      setMessage(success);
      await load();
      if (selectedAttributeId) await loadValues(selectedAttributeId);
    } catch (err) {
      if (!handleUnauthorized(err, navigate)) setError(err instanceof Error ? err.message : 'Request failed.');
    }
  }

  async function createAttribute() {
    await run(() => apiRequest('/admin/attributes', {
      method: 'POST',
      token,
      body: {
        name,
        slug: slug || undefined,
        type,
        unit: unit || undefined,
        sortOrder: Number(sortOrder),
        isActive,
      },
    }), 'Attribute created.');
  }

  function startEdit(attribute: AdminAttribute) {
    setEditId(attribute.id);
    setEditName(attribute.name);
    setEditSlug(attribute.slug);
    setEditType(attribute.type);
    setEditUnit(attribute.unit ?? '');
    setEditSortOrder(String(attribute.sortOrder));
    setEditIsActive(attribute.isActive);
  }

  async function saveAttribute() {
    if (!editId) return;
    await run(() => apiRequest(`/admin/attributes/${editId}`, {
      method: 'PATCH',
      token,
      body: {
        name: editName,
        slug: editSlug,
        type: editType,
        unit: editUnit || null,
        sortOrder: Number(editSortOrder),
        isActive: editIsActive,
      },
    }), 'Attribute updated.');
  }

  async function createValue() {
    if (!selectedAttributeId) return;
    await run(() => apiRequest(`/admin/attributes/${selectedAttributeId}/values`, {
      method: 'POST',
      token,
      body: {
        value: valueText,
        slug: valueSlug || undefined,
        sortOrder: Number(valueSortOrder),
        isActive: valueIsActive,
      },
    }), 'Value created.');
  }

  function startEditValue(value: AdminAttributeValue) {
    setEditValueId(value.id);
    setEditValueText(value.value);
    setEditValueSlug(value.slug);
    setEditValueSortOrder(String(value.sortOrder));
    setEditValueIsActive(value.isActive);
  }

  async function saveValue() {
    if (!selectedAttributeId || !editValueId) return;
    await run(() => apiRequest(`/admin/attributes/${selectedAttributeId}/values/${editValueId}`, {
      method: 'PATCH',
      token,
      body: {
        value: editValueText,
        slug: editValueSlug,
        sortOrder: Number(editValueSortOrder),
        isActive: editValueIsActive,
      },
    }), 'Value updated.');
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="type-display text-3xl">Attributes</h1>
        <div className="flex gap-2">
          <button type="button" onClick={() => navigate('/admin')} className="rounded border border-sand px-4 py-2">Dashboard</button>
          <button type="button" onClick={() => { clearAdminToken(); navigate('/admin/login'); }} className="rounded border border-sand px-4 py-2">Sign out</button>
        </div>
      </div>
      {message && <p className="mb-4 text-green-700">{message}</p>}
      {error && <p className="mb-4 text-red-700">{error}</p>}
      {loading && <p>Loading…</p>}

      <section className="mb-8 rounded border border-sand p-6">
        <h2 className="mb-4 text-lg font-medium">Create attribute</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="rounded border border-sand px-3 py-2" />
          <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="Slug" className="rounded border border-sand px-3 py-2" />
          <select value={type} onChange={(e) => setType(e.target.value as 'SELECT' | 'SPECIFICATION')} className="rounded border border-sand px-3 py-2">
            <option value="SELECT">Select</option>
            <option value="SPECIFICATION">Specification</option>
          </select>
          <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="Unit" className="rounded border border-sand px-3 py-2" />
          <input value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} placeholder="Sort order" className="rounded border border-sand px-3 py-2" />
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
            Active
          </label>
          <button type="button" onClick={() => void createAttribute()} className="rounded bg-charcoal px-4 py-2 text-warm-white md:col-span-2">Create attribute</button>
        </div>
      </section>

      {editId && (
        <section className="mb-8 rounded border border-sand p-6">
          <h2 className="mb-4 text-lg font-medium">Edit attribute</h2>
          <div className="grid gap-3 md:grid-cols-2">
            <input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Name" className="rounded border border-sand px-3 py-2" />
            <input value={editSlug} onChange={(e) => setEditSlug(e.target.value)} placeholder="Slug" className="rounded border border-sand px-3 py-2" />
            <select value={editType} onChange={(e) => setEditType(e.target.value as 'SELECT' | 'SPECIFICATION')} className="rounded border border-sand px-3 py-2">
              <option value="SELECT">Select</option>
              <option value="SPECIFICATION">Specification</option>
            </select>
            <input value={editUnit} onChange={(e) => setEditUnit(e.target.value)} placeholder="Unit" className="rounded border border-sand px-3 py-2" />
            <input value={editSortOrder} onChange={(e) => setEditSortOrder(e.target.value)} placeholder="Sort order" className="rounded border border-sand px-3 py-2" />
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={editIsActive} onChange={(e) => setEditIsActive(e.target.checked)} />
              Active
            </label>
            <button type="button" onClick={() => void saveAttribute()} className="rounded bg-charcoal px-4 py-2 text-warm-white md:col-span-2">Save attribute</button>
          </div>
        </section>
      )}

      <section className="mb-8 rounded border border-sand p-6">
        <h2 className="mb-4 text-lg font-medium">Attribute list</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b border-sand text-left">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Type</th>
                <th className="py-2 pr-4">Unit</th>
                <th className="py-2 pr-4">Active</th>
                <th className="py-2 pr-4">ID</th>
                <th className="py-2 pr-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {attributes.map((attribute) => (
                <tr key={attribute.id} className="border-b border-sand">
                  <td className="py-2 pr-4">{attribute.name}</td>
                  <td className="py-2 pr-4">{attribute.type}</td>
                  <td className="py-2 pr-4">{attribute.unit ?? '—'}</td>
                  <td className="py-2 pr-4">{attribute.isActive ? 'Yes' : 'No'}</td>
                  <td className="py-2 pr-4 font-mono text-xs">{attribute.id}</td>
                  <td className="py-2 pr-4">
                    <button type="button" onClick={() => startEdit(attribute)} className="mr-2 rounded border border-sand px-2 py-1">Edit</button>
                    <button type="button" onClick={() => setSelectedAttributeId(attribute.id)} className="rounded border border-sand px-2 py-1">Values</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {selectedAttributeId && (
        <section className="rounded border border-sand p-6">
          <h2 className="mb-4 text-lg font-medium">Values for {selectedAttributeId}</h2>
          <div className="mb-6 grid gap-3 md:grid-cols-2">
            <input value={valueText} onChange={(e) => setValueText(e.target.value)} placeholder="Value" className="rounded border border-sand px-3 py-2" />
            <input value={valueSlug} onChange={(e) => setValueSlug(e.target.value)} placeholder="Slug" className="rounded border border-sand px-3 py-2" />
            <input value={valueSortOrder} onChange={(e) => setValueSortOrder(e.target.value)} placeholder="Sort order" className="rounded border border-sand px-3 py-2" />
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={valueIsActive} onChange={(e) => setValueIsActive(e.target.checked)} />
              Active
            </label>
            <button type="button" onClick={() => void createValue()} className="rounded bg-charcoal px-4 py-2 text-warm-white md:col-span-2">Create value</button>
          </div>

          {editValueId && (
            <div className="mb-6 grid gap-3 md:grid-cols-2">
              <input value={editValueText} onChange={(e) => setEditValueText(e.target.value)} placeholder="Value" className="rounded border border-sand px-3 py-2" />
              <input value={editValueSlug} onChange={(e) => setEditValueSlug(e.target.value)} placeholder="Slug" className="rounded border border-sand px-3 py-2" />
              <input value={editValueSortOrder} onChange={(e) => setEditValueSortOrder(e.target.value)} placeholder="Sort order" className="rounded border border-sand px-3 py-2" />
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={editValueIsActive} onChange={(e) => setEditValueIsActive(e.target.checked)} />
                Active
              </label>
              <button type="button" onClick={() => void saveValue()} className="rounded bg-charcoal px-4 py-2 text-warm-white md:col-span-2">Save value</button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-sand text-left">
                  <th className="py-2 pr-4">Value</th>
                  <th className="py-2 pr-4">Slug</th>
                  <th className="py-2 pr-4">Active</th>
                  <th className="py-2 pr-4">ID</th>
                  <th className="py-2 pr-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {values.map((value) => (
                  <tr key={value.id} className="border-b border-sand">
                    <td className="py-2 pr-4">{value.value}</td>
                    <td className="py-2 pr-4">{value.slug}</td>
                    <td className="py-2 pr-4">{value.isActive ? 'Yes' : 'No'}</td>
                    <td className="py-2 pr-4 font-mono text-xs">{value.id}</td>
                    <td className="py-2 pr-4">
                      <button type="button" onClick={() => startEditValue(value)} className="rounded border border-sand px-2 py-1">Edit</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
