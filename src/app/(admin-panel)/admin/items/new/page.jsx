'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function NewAdminItemPage() {
  const router = useRouter();
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [form, setForm] = useState({ name: '', brand_id: '', category_id: '', unit_id: '', short_description: '', description: '', status: 'active' });
  const [variants, setVariants] = useState([
    { name: 'Default', sku: '', barcode: '', cost_price: '', wholesale_price: '', selling_price: '' },
  ]);
  const [files, setFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/admin/items?limit=1')
      .then((r) => r.json())
      .then((j) => {
        if (j?.ok) {
          setBrands(j.meta?.brands || []);
          setCategories(j.meta?.categories || []);
          setUnits(j.meta?.units || []);
        }
      })
      .catch(() => {});
  }, []);

  function addVariant() {
    setVariants((prev) => [...prev, { name: '', sku: '', barcode: '', cost_price: '', wholesale_price: '', selling_price: '' }]);
  }

  function updateVariant(idx, field, value) {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, [field]: value } : v)));
  }

  function removeVariant(idx) {
    if (variants.length <= 1) return;
    setVariants((prev) => prev.filter((_, i) => i !== idx));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true); setError('');
    try {
      // Step 1: Save product + variants in DB FIRST
      const res = await fetch('/api/admin/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          brand_id: form.brand_id || null,
          category_id: form.category_id || null,
          unit_id: form.unit_id || null,
          variants: variants.map((v, i) => ({
            name: v.name || (i === 0 ? 'Default' : `Variant ${i + 1}`),
            sku: v.sku,
            barcode: v.barcode || '',
            cost_price: Number(v.cost_price || 0),
            wholesale_price: v.wholesale_price === '' ? null : Number(v.wholesale_price),
            selling_price: Number(v.selling_price || 0),
            is_default: i === 0,
            is_active: true,
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) { setError(json.error || 'Could not create product.'); return; }

      // Step 2: Upload images to Cloudinary AFTER product & variants are saved
      const slug = json.data?.slug;
      const firstVariantId = json.data?.variants?.[0]?.id;
      if (slug && files.length > 0) {
        for (let i = 0; i < files.length; i++) {
          const fd = new FormData();
          fd.append('file', files[i]);
          if (firstVariantId) fd.append('variant_id', firstVariantId);
          fd.append('is_primary', i === 0 ? 'true' : 'false');
          await fetch(`/api/admin/items/${slug}/image`, { method: 'POST', body: fd }).catch(() => {});
        }
      }

      router.push('/admin/items');
      router.refresh();
    } finally { setSaving(false); }
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">New Product</h1>
          <p className="text-sm text-[var(--fg-muted)]">Save product & variants first, then images upload to Cloudinary.</p>
        </div>
        <Link href="/admin/items" className="magic-btn-secondary">Back</Link>
      </div>

      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}

      <form onSubmit={onSubmit} className="space-y-5">
        <div className="magic-card p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <input required placeholder="Product Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-style min-w-0 lg:col-span-2" />
          <select value={form.brand_id} onChange={(e) => setForm({ ...form, brand_id: e.target.value })} className="input-style min-w-0">
            <option value="">Select Brand</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="input-style min-w-0">
            <option value="">Select Category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={form.unit_id} onChange={(e) => setForm({ ...form, unit_id: e.target.value })} className="input-style min-w-0">
            <option value="">Select Product Unit</option>
            {units.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.type})</option>)}
          </select>
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input-style min-w-0">
            <option value="active">Active</option>
            <option value="draft">Draft</option>
            <option value="inactive">Inactive</option>
          </select>
          <input type="file" multiple accept="image/*" onChange={(e) => setFiles(Array.from(e.target.files || []))} className="input-style min-w-0 text-xs lg:col-span-2" />
          <input placeholder="Short Description" value={form.short_description} onChange={(e) => setForm({ ...form, short_description: e.target.value })} className="input-style min-w-0 lg:col-span-4" />
          <textarea rows={3} placeholder="Full Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-style min-w-0 lg:col-span-4" />
        </div>

        <div className="magic-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Product Variants (minimum 1 required)</h2>
            <button type="button" onClick={addVariant} className="magic-btn-secondary cursor-pointer">+ Add Variant</button>
          </div>
          {variants.map((v, i) => (
            <div key={i} className="grid grid-cols-1 md:grid-cols-6 gap-3 border-t border-[var(--border)] pt-3">
              <input required placeholder="Variant Name *" value={v.name} onChange={(e) => updateVariant(i, 'name', e.target.value)} className="input-style min-w-0" />
              <input required placeholder="SKU *" value={v.sku} onChange={(e) => updateVariant(i, 'sku', e.target.value)} className="input-style min-w-0" />
              <input placeholder="Barcode" value={v.barcode} onChange={(e) => updateVariant(i, 'barcode', e.target.value)} className="input-style min-w-0" />
              <input required type="number" step="0.01" placeholder="Purchase Price *" value={v.cost_price} onChange={(e) => updateVariant(i, 'cost_price', e.target.value)} className="input-style min-w-0" />
              <input type="number" step="0.01" placeholder="Wholesale Price" value={v.wholesale_price} onChange={(e) => updateVariant(i, 'wholesale_price', e.target.value)} className="input-style min-w-0" />
              <div className="flex gap-2">
                <input required type="number" step="0.01" placeholder="Sell Price *" value={v.selling_price} onChange={(e) => updateVariant(i, 'selling_price', e.target.value)} className="input-style min-w-0 flex-1" />
                {variants.length > 1 ? <button type="button" onClick={() => removeVariant(i)} className="text-xs text-rose-700 cursor-pointer">×</button> : null}
              </div>
            </div>
          ))}
        </div>

        <button type="submit" disabled={saving} className="magic-btn-primary px-6 py-2.5 cursor-pointer disabled:opacity-60">
          {saving ? 'Saving Product & Uploading Images...' : 'Save Product'}
        </button>
      </form>
    </div>
  );
}
