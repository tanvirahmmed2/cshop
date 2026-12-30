'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from '@/components/ui/Toaster';

function computePreview(sellingPrice, discountType, discountVal) {
  const sp = Number(sellingPrice || 0);
  const dv = Number(discountVal || 0);
  if (!Number.isFinite(dv) || dv <= 0) return { discountAmount: 0, finalPrice: sp, invalid: false };
  if (discountType === 'percentage') {
    if (dv > 100) return { discountAmount: sp, finalPrice: 0, invalid: true, reason: 'Percentage cannot exceed 100%.' };
    const da = Number(((sp * dv) / 100).toFixed(2));
    return { discountAmount: da, finalPrice: Math.max(Number((sp - da).toFixed(2)), 0), invalid: false };
  }
  if (dv > sp) return { discountAmount: sp, finalPrice: 0, invalid: true, reason: `Exceeds selling price (৳${sp.toLocaleString()}).` };
  return { discountAmount: dv, finalPrice: Math.max(Number((sp - dv).toFixed(2)), 0), invalid: false };
}

function formatDiscountLabel(row) {
  const dv = Number(row.discount || 0);
  if (dv <= 0) return '—';
  return row.discount_type === 'percentage' ? `-${dv}%` : `-৳${dv.toLocaleString()}`;
}

export default function ManagerDiscountsPage() {
  const [rows, setRows] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [onlyDiscounted, setOnlyDiscounted] = useState(false);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1, total_variants: 0, discounted_count: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [selectedIds, setSelectedIds] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [scope, setScope] = useState('single');
  const [singleVariantId, setSingleVariantId] = useState('');
  const [targetCategoryId, setTargetCategoryId] = useState('');
  const [includeSubcategories, setIncludeSubcategories] = useState(true);
  const [discountType, setDiscountType] = useState('percentage');
  const [discountValue, setDiscountValue] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const p = new URLSearchParams({ page: String(page), limit: '30' });
      if (search.trim()) p.set('search', search.trim());
      if (categoryFilter) p.set('category_id', categoryFilter);
      if (onlyDiscounted) p.set('only_discounted', 'true');
      const res = await fetch(`/api/manager/discounts?${p.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setMeta({
          total: json.meta?.total || 0,
          totalPages: json.meta?.totalPages || 1,
          total_variants: json.meta?.total_variants || 0,
          discounted_count: json.meta?.discounted_count || 0,
        });
        if (Array.isArray(json.meta?.categories)) setCategories(json.meta.categories);
      } else {
        setRows([]);
        setError(json.error || 'Could not load product variants.');
      }
    } catch {
      setError('Network error while loading product variants.');
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryFilter, onlyDiscounted]);

  useEffect(() => {
    const t = setTimeout(load, 150);
    return () => clearTimeout(t);
  }, [load]);

  const rowMap = useMemo(() => {
    const map = new Map();
    for (const r of rows) map.set(r.id, r);
    return map;
  }, [rows]);

  const singleVariant = singleVariantId ? rowMap.get(singleVariantId) : null;
  const singlePreview = singleVariant ? computePreview(singleVariant.selling_price, discountType, discountValue) : null;

  const multipleOverPrice = useMemo(() => {
    if (scope !== 'multiple' || discountType !== 'fixed') return null;
    const dv = Number(discountValue || 0);
    if (dv <= 0) return null;
    for (const id of selectedIds) {
      const r = rowMap.get(id);
      if (r && dv > Number(r.selling_price || 0)) return r;
    }
    return null;
  }, [scope, discountType, discountValue, selectedIds, rowMap]);

  const allOnPageSelected = rows.length > 0 && rows.every((r) => selectedIds.includes(r.id));

  function toggleRow(id) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleAllOnPage() {
    if (allOnPageSelected) {
      const pageIds = new Set(rows.map((r) => r.id));
      setSelectedIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...rows.map((r) => r.id)]);
      setSelectedIds(Array.from(merged));
    }
  }

  function resetAndClose() {
    setFormOpen(false);
    setScope('single');
    setSingleVariantId('');
    setTargetCategoryId('');
    setIncludeSubcategories(true);
    setDiscountType('percentage');
    setDiscountValue('');
  }

  function openNewForm(defaultScope = 'single') {
    setScope(defaultScope);
    if (defaultScope === 'single' && !singleVariantId && rows[0]) setSingleVariantId(rows[0].id);
    setDiscountType('percentage');
    setDiscountValue('');
    setFormOpen(true);
  }

  function openSingleEdit(row) {
    setScope('single');
    setSingleVariantId(row.id);
    setDiscountType(row.discount_type === 'fixed' ? 'fixed' : 'percentage');
    setDiscountValue(Number(row.discount || 0) > 0 ? String(row.discount) : '');
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleApply(e) {
    e.preventDefault();
    const dv = Number(discountValue === '' ? 0 : discountValue);
    if (!Number.isFinite(dv) || dv < 0) return toast.error('Enter a valid non-negative discount.');
    if (discountType === 'percentage' && dv > 100) return toast.error('Percentage discount cannot exceed 100%.');
    if (scope === 'single' && !singleVariantId) return toast.error('Please select a variant.');
    if (scope === 'multiple' && selectedIds.length === 0) return toast.error('Select at least one variant from the table.');
    if (scope === 'category' && !targetCategoryId) return toast.error('Please select a category.');
    if (scope === 'single' && singlePreview?.invalid) return toast.error(singlePreview.reason);
    if (multipleOverPrice) return toast.error(`Fixed discount exceeds price for "${multipleOverPrice.product_name}".`);

    setSaving(true);
    try {
      const payload = {
        scope,
        discount_type: discountType,
        discount: dv,
        ...(scope === 'single' ? { variant_id: singleVariantId } : {}),
        ...(scope === 'multiple' ? { variant_ids: selectedIds } : {}),
        ...(scope === 'category' ? { category_id: targetCategoryId, include_subcategories: includeSubcategories } : {}),
      };
      const res = await fetch('/api/manager/discounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not apply discount.');
        return;
      }
      toast.success(json.message || 'Discount updated.');
      if (scope === 'multiple') setSelectedIds([]);
      resetAndClose();
      load();
    } catch {
      toast.error('Network error while saving discount.');
    } finally {
      setSaving(false);
    }
  }

  async function clearSingle(row) {
    try {
      const res = await fetch('/api/manager/discounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: 'single', variant_id: row.id, discount_type: 'fixed', discount: 0 }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) return toast.error(json.error || 'Could not clear discount.');
      toast.success(`Discount cleared for ${row.product_name} (${row.variant_name}).`);
      load();
    } catch {
      toast.error('Network error while clearing discount.');
    }
  }

  async function clearSelected() {
    if (selectedIds.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch('/api/manager/discounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: 'multiple', variant_ids: selectedIds, discount_type: 'fixed', discount: 0 }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) return toast.error(json.error || 'Could not clear selected discounts.');
      toast.success(json.message || 'Discounts cleared.');
      setSelectedIds([]);
      load();
    } catch {
      toast.error('Network error.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="panel-title">Product Discounts</h1>
          <p className="text-sm text-[var(--fg-muted)]">Apply fixed or percentage discounts to one variant, multiple variants, or an entire category.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length > 0 ? (
            <>
              <button
                type="button"
                onClick={() => openNewForm('multiple')}
                className="magic-btn-primary text-xs cursor-pointer"
              >
                Discount {selectedIds.length} Selected
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={clearSelected}
                className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--fg)] hover:border-[var(--primary)] cursor-pointer disabled:opacity-50"
              >
                Clear Selected
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={() => (formOpen ? resetAndClose() : openNewForm(selectedIds.length > 0 ? 'multiple' : 'single'))}
            className="magic-btn-primary text-xs cursor-pointer"
          >
            {formOpen ? 'Close Form' : 'Apply Discount'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="magic-card p-3.5">
          <p className="text-xs text-[var(--fg-muted)]">Total variants</p>
          <p className="text-lg font-medium text-[var(--fg)] mt-0.5">{meta.total_variants}</p>
        </div>
        <div className="magic-card p-3.5">
          <p className="text-xs text-[var(--fg-muted)]">Discounted variants</p>
          <p className="text-lg font-medium text-[var(--primary)] mt-0.5">{meta.discounted_count}</p>
        </div>
        <div className="magic-card p-3.5">
          <p className="text-xs text-[var(--fg-muted)]">Selected in table</p>
          <p className="text-lg font-medium text-[var(--fg)] mt-0.5">{selectedIds.length}</p>
        </div>
      </div>

      {formOpen ? (
        <form onSubmit={handleApply} className="magic-card p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <h2 className="text-sm font-medium text-[var(--fg)]">Apply or Clear Discount</h2>
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'single', label: 'Single Variant' },
                { key: 'multiple', label: `Multiple (${selectedIds.length})` },
                { key: 'category', label: 'Entire Category' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setScope(tab.key)}
                  className={`rounded-md border px-2.5 py-1 text-xs cursor-pointer ${
                    scope === tab.key
                      ? 'border-[var(--primary)] text-[var(--primary)] bg-[var(--bg)]'
                      : 'border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {scope === 'single' ? (
            <div>
              <label className="panel-label">Select product variant *</label>
              <select
                required
                value={singleVariantId}
                onChange={(e) => setSingleVariantId(e.target.value)}
                className="input-style"
              >
                <option value="">— Choose a variant —</option>
                {rows.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.product_name} — {r.variant_name} (৳{Number(r.selling_price).toLocaleString()})
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {scope === 'multiple' ? (
            <div className="space-y-2">
              <p className="panel-label mb-0">Selected variants ({selectedIds.length})</p>
              {selectedIds.length === 0 ? (
                <p className="text-xs text-[var(--fg-muted)] rounded border border-[var(--border)] p-3">
                  Check one or more rows in the table below to include them here.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {selectedIds.map((id) => {
                    const r = rowMap.get(id);
                    return (
                      <span key={id} className="inline-flex items-center gap-1.5 rounded border border-[var(--border)] px-2 py-0.5 text-xs text-[var(--fg)]">
                        {r ? `${r.product_name} · ${r.variant_name}` : id.slice(0, 8)}
                        <button type="button" onClick={() => toggleRow(id)} className="text-[var(--fg-subtle)] hover:text-red-600 cursor-pointer" aria-label="Remove">×</button>
                      </span>
                    );
                  })}
                </div>
              )}
              {multipleOverPrice ? (
                <p className="text-xs text-red-600">
                  Fixed discount exceeds selling price (৳{Number(multipleOverPrice.selling_price).toLocaleString()}) for {multipleOverPrice.product_name} — {multipleOverPrice.variant_name}.
                </p>
              ) : null}
            </div>
          ) : null}

          {scope === 'category' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label className="panel-label">Category *</label>
                <select
                  required
                  value={targetCategoryId}
                  onChange={(e) => setTargetCategoryId(e.target.value)}
                  className="input-style"
                >
                  <option value="">— Choose a category —</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.direct_variant_count || 0} direct variants)
                    </option>
                  ))}
                </select>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[var(--fg)] pb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeSubcategories}
                  onChange={(e) => setIncludeSubcategories(e.target.checked)}
                />
                Include subcategories
              </label>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="panel-label">Discount type *</label>
              <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} className="input-style">
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed amount (৳)</option>
              </select>
            </div>
            <div>
              <label className="panel-label">Discount value {discountType === 'percentage' ? '(%)' : '(৳)'} *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max={discountType === 'percentage' ? 100 : undefined}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                placeholder="0 to clear"
                className="input-style"
              />
            </div>
            <div className="text-xs pb-2">
              {scope === 'single' && singleVariant && singlePreview ? (
                singlePreview.invalid ? (
                  <span className="text-red-600">{singlePreview.reason}</span>
                ) : (
                  <span className="text-[var(--fg-muted)]">
                    Preview: ৳{Number(singleVariant.selling_price).toLocaleString()} →{' '}
                    <span className="font-medium text-[var(--fg)]">৳{singlePreview.finalPrice.toLocaleString()}</span>
                  </span>
                )
              ) : (
                <span className="text-[var(--fg-muted)]">Enter 0 to remove existing discount.</span>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
            <button type="button" onClick={resetAndClose} className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--fg)] cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || Boolean(scope === 'single' && singlePreview?.invalid) || Boolean(multipleOverPrice)}
              className="magic-btn-primary text-xs cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Applying...' : 'Save Discount'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search product, variant, or barcode..."
          className="input-style max-w-xs"
        />
        <select
          value={categoryFilter}
          onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
          className="input-style max-w-[220px]"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <label className="inline-flex items-center gap-2 text-xs text-[var(--fg-muted)] px-2 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyDiscounted}
            onChange={(e) => { setOnlyDiscounted(e.target.checked); setPage(1); }}
          />
          Discounted only
        </label>
      </div>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <div className="magic-card overflow-x-auto">
        <table className="table-style w-full">
          <thead>
            <tr>
              <th className="w-9">
                <input type="checkbox" checked={allOnPageSelected} onChange={toggleAllOnPage} aria-label="Select all on page" />
              </th>
              <th className="w-12">Image</th>
              <th>Product / Variant</th>
              <th>Category</th>
              <th>Selling price</th>
              <th>Discount</th>
              <th>Final price</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="py-8 text-center text-sm text-[var(--fg-muted)]">Loading...</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={8} className="py-8 text-center text-sm text-[var(--fg-muted)]">No product variants found.</td></tr>
            ) : rows.map((row) => {
              const hasDisc = Number(row.discount || 0) > 0;
              return (
                <tr key={row.id}>
                  <td>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(row.id)}
                      onChange={() => toggleRow(row.id)}
                      aria-label={`Select ${row.product_name} ${row.variant_name}`}
                    />
                  </td>
                  <td>
                    {row.image_url ? (
                      <img src={row.image_url} alt={row.product_name} className="h-9 w-9 rounded border border-[var(--border)] object-cover" />
                    ) : (
                      <span className="text-xs text-[var(--fg-subtle)]">—</span>
                    )}
                  </td>
                  <td>
                    <Link href={`/manager/items/${row.product_slug}`} className="text-sm font-medium hover:text-[var(--primary)] hover:underline">
                      {row.product_name}
                    </Link>
                    <p className="text-xs text-[var(--fg-subtle)]">{row.variant_name}{row.barcode ? ` · ${row.barcode}` : ''}</p>
                  </td>
                  <td className="text-xs text-[var(--fg-muted)]">{row.category_name || '—'}</td>
                  <td className="text-sm whitespace-nowrap">৳{Number(row.selling_price || 0).toLocaleString()}</td>
                  <td className="text-xs whitespace-nowrap">
                    {hasDisc ? (
                      <span className="rounded border border-[var(--border)] px-1.5 py-0.5 text-[var(--secondary)]">
                        {formatDiscountLabel(row)}
                      </span>
                    ) : (
                      <span className="text-[var(--fg-subtle)]">—</span>
                    )}
                  </td>
                  <td className="text-sm whitespace-nowrap">
                    <span className={hasDisc ? 'text-[var(--primary)] font-medium' : ''}>
                      ৳{Number(row.final_price ?? row.selling_price ?? 0).toLocaleString()}
                    </span>
                  </td>
                  <td className="text-right whitespace-nowrap space-x-3">
                    <button type="button" onClick={() => openSingleEdit(row)} className="text-xs text-[var(--primary)] hover:underline cursor-pointer">
                      {hasDisc ? 'Edit' : 'Set'}
                    </button>
                    {hasDisc ? (
                      <button type="button" onClick={() => clearSingle(row)} className="text-xs text-[var(--fg-muted)] hover:text-red-600 hover:underline cursor-pointer">
                        Clear
                      </button>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {meta.totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
          <span>Page {page} of {meta.totalPages} ({meta.total} variants)</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded border border-[var(--border)] px-2.5 py-1 disabled:opacity-40 cursor-pointer">Prev</button>
            <button type="button" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="rounded border border-[var(--border)] px-2.5 py-1 disabled:opacity-40 cursor-pointer">Next</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
