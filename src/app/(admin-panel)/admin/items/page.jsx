'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BiImageAdd, BiPlus, BiTrash, BiX } from 'react-icons/bi';
import RichTextEditor from '@/components/ui/RichTextEditor';
import { toast } from '@/components/ui/Toaster';

const EMPTY_FORM = {
  name: '',
  brand_id: '',
  category_id: '',
  unit_id: '',
  status: 'active',
  description: '',
  featuresText: '',
  tagsText: '',
  is_featured: false,
  is_online_visible: true,
  is_pos_visible: true,
};

function makeEmptyVariant(isDefault = false) {
  return {
    localKey: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: isDefault ? 'Default' : '',
    barcode: '',
    cost_price: '',
    wholesale_price: '',
    selling_price: '',
    discount: '',
    discount_type: 'fixed',
    is_default: isDefault,
    is_active: true,
    pendingFiles: [],
    existingImages: [],
  };
}

export default function AdminItemsPage() {
  const [rows, setRows] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingSlug, setEditingSlug] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [variants, setVariants] = useState(() => [makeEmptyVariant(true)]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const p = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) p.set('search', search.trim());
      const res = await fetch(`/api/admin/items?${p.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setMeta({ total: json.meta?.total || 0, totalPages: json.meta?.totalPages || 1 });
        if (Array.isArray(json.meta?.brands)) setBrands(json.meta.brands);
        if (Array.isArray(json.meta?.categories)) setCategories(json.meta.categories);
        if (Array.isArray(json.meta?.units)) setUnits(json.meta.units);
      } else {
        setRows([]);
        setError(json.error || 'Could not load products.');
      }
    } catch {
      setError('Network error while loading products.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => { if (active) load(); }, 0);
    return () => { active = false; clearTimeout(timer); };
  }, [load]);

  function revokeVariantPreviews(list) {
    for (const v of list || []) {
      for (const f of v.pendingFiles || []) {
        if (f?.preview) URL.revokeObjectURL(f.preview);
      }
    }
  }

  function resetAndClose() {
    revokeVariantPreviews(variants);
    setEditingSlug(null);
    setForm(EMPTY_FORM);
    setVariants([makeEmptyVariant(true)]);
    setFormOpen(false);
  }

  function openCreate() {
    revokeVariantPreviews(variants);
    setEditingSlug(null);
    setForm(EMPTY_FORM);
    setVariants([makeEmptyVariant(true)]);
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function openEdit(item) {
    setError('');
    try {
      const res = await fetch(`/api/admin/items/${encodeURIComponent(item.slug)}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error || 'Could not load product details.');
        return;
      }
      const p = json.data;
      if (Array.isArray(json.meta?.brands)) setBrands(json.meta.brands);
      if (Array.isArray(json.meta?.categories)) setCategories(json.meta.categories);
      if (Array.isArray(json.meta?.units)) setUnits(json.meta.units);

      revokeVariantPreviews(variants);
      setEditingSlug(p.slug);
      setForm({
        name: p.name || '',
        brand_id: p.brand_id || '',
        category_id: p.category_id || '',
        unit_id: p.unit_id || '',
        status: p.status || 'active',
        description: p.description || '',
        featuresText: Array.isArray(p.features) ? p.features.join('\n') : '',
        tagsText: Array.isArray(p.tags) ? p.tags.join(', ') : '',
        is_featured: Boolean(p.is_featured),
        is_online_visible: p.is_online_visible !== false,
        is_pos_visible: p.is_pos_visible !== false,
      });

      const imgsByVariant = new Map();
      for (const img of p.images || []) {
        const list = imgsByVariant.get(img.variant_id) || [];
        list.push(img);
        imgsByVariant.set(img.variant_id, list);
      }

      const mapped = (p.variants || []).map((v, idx) => ({
        id: v.id,
        localKey: v.id || `var-${idx}`,
        name: v.name || 'Default',
        barcode: v.barcode || '',
        cost_price: v.cost_price ?? 0,
        wholesale_price: v.wholesale_price ?? '',
        selling_price: v.selling_price ?? 0,
        discount: v.discount ?? '',
        discount_type: v.discount_type || 'fixed',
        is_default: idx === 0 ? true : Boolean(v.is_default),
        is_active: v.is_active !== false,
        pendingFiles: [],
        existingImages: imgsByVariant.get(v.id) || [],
      }));
      setVariants(mapped.length ? mapped : [makeEmptyVariant(true)]);
      setFormOpen(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      toast.error('Network error while loading product.');
    }
  }

  function updateVariant(idx, patch) {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  }

  function setDefaultVariant(idx) {
    setVariants((prev) => prev.map((v, i) => ({ ...v, is_default: i === idx })));
  }

  function addVariant() {
    setVariants((prev) => [...prev, makeEmptyVariant(false)]);
  }

  function removeVariant(idx) {
    setVariants((prev) => {
      if (prev.length <= 1) return prev;
      revokeVariantPreviews([prev[idx]]);
      const next = prev.filter((_, i) => i !== idx);
      if (!next.some((v) => v.is_default)) next[0] = { ...next[0], is_default: true };
      return next;
    });
  }

  function addVariantFiles(vIdx, fileList) {
    const picked = Array.from(fileList || []).filter((f) => f && f.type.startsWith('image/'));
    if (!picked.length) return;
    const entries = picked.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      file,
      preview: URL.createObjectURL(file),
    }));
    setVariants((prev) =>
      prev.map((v, i) => (i === vIdx ? { ...v, pendingFiles: [...(v.pendingFiles || []), ...entries] } : v))
    );
  }

  function removePendingFile(vIdx, fileId) {
    setVariants((prev) =>
      prev.map((v, i) => {
        if (i !== vIdx) return v;
        const target = v.pendingFiles.find((f) => f.id === fileId);
        if (target?.preview) URL.revokeObjectURL(target.preview);
        return { ...v, pendingFiles: v.pendingFiles.filter((f) => f.id !== fileId) };
      })
    );
  }

  async function deleteExistingImage(vIdx, imgId) {
    if (!editingSlug) return;
    if (!window.confirm('Remove this image?')) return;
    const res = await fetch(`/api/admin/items/${encodeURIComponent(editingSlug)}/image?id=${encodeURIComponent(imgId)}`, { method: 'DELETE' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
      toast.error(json.error || 'Could not remove image.');
      return;
    }
    setVariants((prev) =>
      prev.map((v, i) => (i === vIdx ? { ...v, existingImages: v.existingImages.filter((img) => img.id !== imgId) } : v))
    );
    toast.success('Image removed.');
  }

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const features = form.featuresText.split('\n').map((line) => line.trim()).filter(Boolean);
      const tags = form.tagsText.split(',').map((t) => t.trim()).filter(Boolean);

      const payload = {
        name: form.name.trim(),
        brand_id: form.brand_id || null,
        category_id: form.category_id || null,
        unit_id: form.unit_id || null,
        status: form.status,
        description: form.description.trim() || '',
        features,
        tags,
        is_featured: Boolean(form.is_featured),
        is_online_visible: Boolean(form.is_online_visible),
        is_pos_visible: Boolean(form.is_pos_visible),
        variants: variants.map((v, i) => ({
          ...(v.id ? { id: v.id } : {}),
          name: v.name.trim() || (i === 0 ? 'Default' : `Variant ${i + 1}`),
          barcode: v.barcode.trim(),
          cost_price: Number(v.cost_price || 0),
          wholesale_price: v.wholesale_price === '' || v.wholesale_price === null ? null : Number(v.wholesale_price),
          selling_price: Number(v.selling_price || 0),
          discount: Number(v.discount || 0),
          discount_type: v.discount_type === 'percentage' ? 'percentage' : 'fixed',
          is_default: Boolean(v.is_default),
          is_active: v.is_active !== false,
        })),
      };

      const url = editingSlug ? `/api/admin/items/${encodeURIComponent(editingSlug)}` : '/api/admin/items';
      const res = await fetch(url, {
        method: editingSlug ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        const msg = json.error || 'Could not save product.';
        setError(msg);
        toast.error(msg);
        return;
      }

      const targetSlug = json.data?.slug || editingSlug;
      const savedVariants = Array.isArray(json.data?.variants) ? json.data.variants : [];
      const warnings = [];

      if (targetSlug && savedVariants.length > 0) {
        for (let vi = 0; vi < variants.length; vi++) {
          const localVar = variants[vi];
          const savedVar = localVar.id
            ? savedVariants.find((sv) => sv.id === localVar.id) || savedVariants[vi]
            : savedVariants[vi];
          if (!savedVar?.id || !localVar.pendingFiles?.length) continue;

          const existingCount = localVar.existingImages?.length || 0;
          for (let fi = 0; fi < localVar.pendingFiles.length; fi++) {
            const fd = new FormData();
            fd.append('file', localVar.pendingFiles[fi].file);
            fd.append('variant_id', savedVar.id);
            fd.append('is_primary', String(existingCount === 0 && fi === 0 && localVar.is_default));
            fd.append('sort_order', String(existingCount + fi));
            fd.append('alt_text', `${payload.name} - ${savedVar.name || ''}`.trim());

            const imgRes = await fetch(`/api/admin/items/${encodeURIComponent(targetSlug)}/image`, { method: 'POST', body: fd });
            const imgJson = await imgRes.json().catch(() => ({}));
            if (!imgRes.ok || !imgJson.ok) warnings.push(`${savedVar.name}: ${imgJson.error || 'upload failed'}`);
          }
        }
      }

      if (warnings.length > 0) {
        toast.info(`Product saved with image warnings: ${warnings.join('; ')}`);
      } else {
        toast.success(editingSlug ? 'Product updated.' : 'Product created.');
      }

      resetAndClose();
      load();
    } finally {
      setSaving(false);
    }
  }

  async function remove(id, name) {
    if (!window.confirm(`Delete product "${name}"?`)) return;
    const res = await fetch(`/api/admin/items?id=${id}`, { method: 'DELETE' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
      toast.error(json.error || 'Could not delete product.');
      return;
    }
    toast.success('Product deleted.');
    load();
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Products</h1>
          <p className="panel-subtitle">Manage products, variants, and per-variant images ({meta.total} total).</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
            placeholder="Search name or barcode..."
            className="input-style min-w-0 sm:w-56"
          />
          <Link href="/admin/items/units" className="magic-btn-secondary">Units</Link>
          <button type="button" onClick={openCreate} className="magic-btn-primary cursor-pointer">
            + Create product
          </button>
        </div>
      </div>

      {error ? <div className="panel-alert-error">{error}</div> : null}

      {formOpen ? (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="panel-card space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="panel-section-title">{editingSlug ? 'Edit product' : 'New product'}</h2>
              <button type="button" onClick={resetAndClose} className="text-xs text-[var(--fg-muted)] hover:underline cursor-pointer">
                Close
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="lg:col-span-2">
                <label className="panel-label">Product name *</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Organic Mustard Oil 1L" className="input-style min-w-0" />
              </div>
              <div>
                <label className="panel-label">Brand</label>
                <select value={form.brand_id} onChange={(e) => setForm({ ...form, brand_id: e.target.value })} className="input-style min-w-0">
                  <option value="">Select brand</option>
                  {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="panel-label">Category</label>
                <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="input-style min-w-0">
                  <option value="">Select category</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="panel-label">Unit</label>
                <select value={form.unit_id} onChange={(e) => setForm({ ...form, unit_id: e.target.value })} className="input-style min-w-0">
                  <option value="">Select unit</option>
                  {units.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.type})</option>)}
                </select>
              </div>
              <div>
                <label className="panel-label">Status</label>
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input-style min-w-0">
                  <option value="active">Active</option>
                  <option value="draft">Draft</option>
                  <option value="inactive">Inactive</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div className="lg:col-span-2">
                <label className="panel-label">Tags (comma separated)</label>
                <input value={form.tagsText} onChange={(e) => setForm({ ...form, tagsText: e.target.value })} placeholder="organic, fresh, best-seller" className="input-style min-w-0" />
              </div>
              <div className="lg:col-span-2">
                <label className="panel-label">Features (one per line)</label>
                <textarea rows={3} value={form.featuresText} onChange={(e) => setForm({ ...form, featuresText: e.target.value })} placeholder={'100% pure cold-pressed\nNo preservatives'} className="input-style min-w-0" />
              </div>
              <div className="lg:col-span-2">
                <label className="panel-label">Description</label>
                <RichTextEditor value={form.description} onChange={(html) => setForm({ ...form, description: html })} placeholder="Write full product description..." minHeight={110} />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 text-sm text-[var(--fg-muted)]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />
                Featured
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.is_online_visible} onChange={(e) => setForm({ ...form, is_online_visible: e.target.checked })} />
                Visible online
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.is_pos_visible} onChange={(e) => setForm({ ...form, is_pos_visible: e.target.checked })} />
                Visible in POS
              </label>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="panel-section-title">Variants & images ({variants.length})</h3>
              <button type="button" onClick={addVariant} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
                <BiPlus className="text-sm" /> Add variant
              </button>
            </div>

            {variants.map((v, idx) => (
              <div key={v.localKey} className="panel-card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium">Variant {idx + 1}</span>
                    <label className="inline-flex items-center gap-1.5 text-xs text-[var(--fg-muted)] cursor-pointer">
                      <input type="radio" name="default-variant" checked={Boolean(v.is_default)} onChange={() => setDefaultVariant(idx)} />
                      Default
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs text-[var(--fg-muted)] cursor-pointer">
                      <input type="checkbox" checked={v.is_active !== false} onChange={(e) => updateVariant(idx, { is_active: e.target.checked })} />
                      Active
                    </label>
                  </div>
                  {variants.length > 1 ? (
                    <button type="button" onClick={() => removeVariant(idx)} className="inline-flex items-center gap-1 text-xs text-[var(--fg-muted)] hover:text-red-600 cursor-pointer">
                      <BiTrash /> Remove
                    </button>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="panel-label">Variant name *</label>
                    <input required value={v.name} onChange={(e) => updateVariant(idx, { name: e.target.value })} placeholder="e.g. 500ml" className="input-style min-w-0" />
                  </div>
                  <div>
                    <label className="panel-label">Barcode *</label>
                    <input required value={v.barcode} onChange={(e) => updateVariant(idx, { barcode: e.target.value })} placeholder="EAN / UPC" className="input-style min-w-0 font-mono" />
                  </div>
                  <div>
                    <label className="panel-label">Cost price (৳) *</label>
                    <input required type="number" step="0.01" min="0" value={v.cost_price} onChange={(e) => updateVariant(idx, { cost_price: e.target.value })} className="input-style min-w-0" />
                  </div>
                  <div>
                    <label className="panel-label">Wholesale price (৳)</label>
                    <input type="number" step="0.01" min="0" value={v.wholesale_price} onChange={(e) => updateVariant(idx, { wholesale_price: e.target.value })} className="input-style min-w-0" />
                  </div>
                  <div>
                    <label className="panel-label">Selling price (৳) *</label>
                    <input required type="number" step="0.01" min="0" value={v.selling_price} onChange={(e) => updateVariant(idx, { selling_price: e.target.value })} className="input-style min-w-0" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="panel-label">Discount type</label>
                    <select value={v.discount_type || 'fixed'} onChange={(e) => updateVariant(idx, { discount_type: e.target.value })} className="input-style min-w-0">
                      <option value="fixed">Fixed (৳)</option>
                      <option value="percentage">Percentage (%)</option>
                    </select>
                  </div>
                  <div>
                    <label className="panel-label">Discount {v.discount_type === 'percentage' ? '(%)' : '(৳)'}</label>
                    <input type="number" step="0.01" min="0" max={v.discount_type === 'percentage' ? 100 : undefined} value={v.discount} onChange={(e) => updateVariant(idx, { discount: e.target.value })} placeholder="0" className="input-style min-w-0" />
                  </div>
                  <div className="text-xs text-[var(--fg-muted)] pb-2">
                    {(() => {
                      const sp = Number(v.selling_price || 0);
                      const dv = Number(v.discount || 0);
                      const da = v.discount_type === 'percentage' ? (sp * Math.min(dv, 100)) / 100 : Math.min(dv, sp);
                      const fp = Math.max(sp - da, 0);
                      return <span>Final price: <span className="text-[var(--fg)] font-medium">৳{fp.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span></span>;
                    })()}
                  </div>
                </div>

                <div className="space-y-2 border-t border-[var(--border)] pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="panel-label mb-0">Variant images</span>
                    <label className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs hover:border-[var(--primary)] cursor-pointer transition-colors">
                      <BiImageAdd className="text-sm" />
                      <span>Add images</span>
                      <input type="file" multiple accept="image/*" onChange={(e) => { addVariantFiles(idx, e.target.files); e.target.value = ''; }} className="sr-only" />
                    </label>
                  </div>
                  {v.existingImages.length > 0 || v.pendingFiles.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {v.existingImages.map((img) => (
                        <div key={img.id} className="relative h-16 w-16 overflow-hidden rounded border border-[var(--border)]">
                          <img src={img.image_url} alt={img.alt_text || v.name} className="h-full w-full object-cover" />
                          <button type="button" onClick={() => deleteExistingImage(idx, img.id)} className="absolute right-0.5 top-0.5 rounded-full bg-black/70 p-0.5 text-white cursor-pointer" aria-label="Delete image">
                            <BiX className="text-xs" />
                          </button>
                        </div>
                      ))}
                      {v.pendingFiles.map((f) => (
                        <div key={f.id} className="relative h-16 w-16 overflow-hidden rounded border border-dashed border-[var(--primary)]">
                          <img src={f.preview} alt={f.file.name} className="h-full w-full object-cover" />
                          <button type="button" onClick={() => removePendingFile(idx, f.id)} className="absolute right-0.5 top-0.5 rounded-full bg-black/70 p-0.5 text-white cursor-pointer" aria-label="Remove queued image">
                            <BiX className="text-xs" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--fg-subtle)]">No images added for this variant.</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={resetAndClose} className="magic-btn-secondary cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving} className="magic-btn-primary px-6 cursor-pointer disabled:opacity-60">
              {saving ? 'Saving...' : editingSlug ? 'Update product' : 'Create product'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Image</th>
              <th>Product</th>
              <th>Brand / Category</th>
              <th>Unit</th>
              <th>Variants</th>
              <th>Min price</th>
              <th>Total stock</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={8} className="panel-empty">No products found.</td></tr>
            ) : (
              rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    {p.image_url ? (
                      <img src={p.image_url} alt={p.name} className="h-9 w-9 rounded border border-[var(--border)] object-cover" />
                    ) : (
                      <span className="text-xs text-[var(--fg-subtle)]">—</span>
                    )}
                  </td>
                  <td className="font-medium">
                    <Link href={`/admin/items/${p.slug}`} className="hover:text-[var(--primary)] hover:underline">
                      {p.name}
                    </Link>
                    <p className="text-xs font-mono font-normal text-[var(--fg-subtle)]">{p.slug}</p>
                  </td>
                  <td className="text-xs text-[var(--fg-muted)]">{p.brand_name || '—'} · {p.category_name || '—'}</td>
                  <td className="text-xs text-[var(--fg-muted)]">{p.unit_name || '—'}</td>
                  <td className="text-xs text-[var(--fg-muted)]">{p.variant_count ?? 0}</td>
                  <td className="text-sm whitespace-nowrap">
                    {Number(p.discounted_variant_count || 0) > 0 && p.min_final_price !== undefined ? (
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-[var(--primary)]">৳{Number(p.min_final_price || 0).toLocaleString()}</span>
                        <span className="text-[11px] text-[var(--fg-subtle)] line-through">৳{Number(p.min_price || 0).toLocaleString()}</span>
                      </div>
                    ) : (
                      <span>৳{Number(p.min_price || 0).toLocaleString()}</span>
                    )}
                  </td>
                  <td className="text-xs text-[var(--fg-muted)]">{p.total_stock ?? 0}</td>
                  <td className="text-right whitespace-nowrap space-x-3">
                    <button type="button" onClick={() => openEdit(p)} className="text-xs text-[var(--primary)] hover:underline cursor-pointer">
                      Edit
                    </button>
                    <button type="button" onClick={() => remove(p.id, p.name)} className="text-xs text-[var(--fg-muted)] hover:text-red-600 hover:underline cursor-pointer">
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {meta.totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
          <span>Page {page} of {meta.totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="magic-btn-secondary py-1 px-3 text-xs disabled:opacity-40 cursor-pointer">Prev</button>
            <button type="button" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="magic-btn-secondary py-1 px-3 text-xs disabled:opacity-40 cursor-pointer">Next</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
