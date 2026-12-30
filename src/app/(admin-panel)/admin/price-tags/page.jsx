'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { toast } from '@/components/ui/Toaster';

function esc(val) {
  return String(val ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function money(val) {
  return `৳${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function barcodeSvgString(value) {
  if (!value) return '';
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  try {
    JsBarcode(svg, String(value), {
      format: 'CODE128',
      width: 1.5,
      height: 36,
      displayValue: true,
      fontSize: 10,
      margin: 2,
    });
    return svg.outerHTML;
  } catch {
    return `<div style="font-family:monospace;font-size:10px">${esc(value)}</div>`;
  }
}

function BarcodePreview({ value }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current || !value) return;
    try {
      JsBarcode(ref.current, String(value), {
        format: 'CODE128',
        width: 1.2,
        height: 28,
        displayValue: true,
        fontSize: 9,
        margin: 1,
      });
    } catch {
      // ignore invalid barcode glyphs
    }
  }, [value]);
  if (!value) return <span className="text-[11px] text-[var(--fg-subtle)]">No barcode</span>;
  return <svg ref={ref} className="max-w-full bg-white rounded px-1" />;
}

const SIZE_STYLES = {
  '38x25': { label: '38 × 25 mm (Thermal)', w: '38mm', h: '25mm', cols: 'repeat(4, auto)', pageCss: '@page { size: A4; margin: 6mm; }' },
  '50x30': { label: '50 × 30 mm (Thermal)', w: '50mm', h: '30mm', cols: 'repeat(3, auto)', pageCss: '@page { size: A4; margin: 6mm; }' },
  a4: { label: 'A4 Sheet Grid (3 cols)', w: '60mm', h: '36mm', cols: 'repeat(3, 1fr)', pageCss: '@page { size: A4; margin: 10mm; }' },
};

export default function AdminPriceTagsPage() {
  const [rows, setRows] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [selected, setSelected] = useState({});
  const [labelSize, setLabelSize] = useState('50x30');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (search.trim()) sp.set('search', search.trim());
      if (categoryId) sp.set('category_id', categoryId);
      const res = await fetch(`/api/admin/price-tags?${sp.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setCategories(Array.isArray(json.meta?.categories) ? json.meta.categories : []);
      } else {
        toast.error(json.error || 'Could not load products.');
      }
    } catch {
      toast.error('Network error while loading products.');
    } finally {
      setLoading(false);
    }
  }, [search, categoryId]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const toggleRow = (variantId) => {
    setSelected((prev) => {
      if (prev[variantId]) {
        const next = { ...prev };
        delete next[variantId];
        return next;
      }
      return { ...prev, [variantId]: 1 };
    });
  };

  const setCopies = (variantId, val) => {
    const count = Math.max(1, Math.min(200, Math.floor(Number(val) || 1)));
    setSelected((prev) => ({ ...prev, [variantId]: count }));
  };

  const selectedRows = rows.filter((r) => selected[r.variant_id]);
  const totalTags = selectedRows.reduce((s, r) => s + Number(selected[r.variant_id] || 0), 0);

  function printTags() {
    if (selectedRows.length === 0) {
      toast.error('Select at least one product to print tags.');
      return;
    }
    const cfg = SIZE_STYLES[labelSize] || SIZE_STYLES['50x30'];
    const cards = [];
    for (const r of selectedRows) {
      const copies = Number(selected[r.variant_id] || 1);
      const showVariant = Number(r.active_variant_count || 1) > 1 && r.variant_name;
      const selling = Number(r.selling_price || 0);
      const finalP = Number(r.final_price || 0);
      const hasDiscount = selling > finalP;
      const svg = barcodeSvgString(r.barcode);
      const cardHtml = `<div class="tag">
        <div class="pname">${esc(r.product_name)}</div>
        ${showVariant ? `<div class="vname">${esc(r.variant_name)}</div>` : ''}
        <div class="bc">${svg}</div>
        <div class="price">
          <span class="final">${money(finalP)}</span>
          ${hasDiscount ? `<span class="orig">${money(selling)}</span>` : ''}
        </div>
      </div>`;
      for (let i = 0; i < copies; i += 1) cards.push(cardHtml);
    }

    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Product Price Tags</title>
<style>
  ${cfg.pageCss}
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Arial, Helvetica, sans-serif; background: #fff; color: #000; }
  .grid { display: grid; grid-template-columns: ${cfg.cols}; gap: 3mm; justify-content: start; }
  .tag {
    width: ${cfg.w};
    min-height: ${cfg.h};
    border: 1px dashed #999;
    padding: 2mm;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .pname { font-size: 9px; font-weight: 600; line-height: 1.15; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .vname { font-size: 8px; color: #444; margin-top: 1px; }
  .bc { margin: 1.5mm 0; max-width: 100%; }
  .bc svg { max-width: 100%; height: auto; display: block; }
  .price { display: flex; align-items: baseline; justify-content: center; gap: 4px; }
  .final { font-size: 11px; font-weight: 700; }
  .orig { font-size: 8px; color: #777; text-decoration: line-through; }
  @media print { .tag { border-color: #bbb; } }
</style>
</head>
<body><div class="grid">${cards.join('')}</div></body>
</html>`;

    const win = window.open('', '_blank', 'width=920,height=720');
    if (!win) {
      toast.error('Please allow pop-ups to print price tags.');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 250);
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Price Tags</h1>
          <p className="panel-subtitle">Select products to print barcode labels with selling price minus discount.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={labelSize} onChange={(e) => setLabelSize(e.target.value)} className="input-style min-w-0 !w-auto">
            {Object.entries(SIZE_STYLES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <button type="button" onClick={printTags} disabled={totalTags === 0} className="magic-btn-primary cursor-pointer disabled:opacity-50">
            Print {totalTags > 0 ? `${totalTags} Tag${totalTags === 1 ? '' : 's'}` : 'Tags'}
          </button>
        </div>
      </div>

      <div className="panel-card grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search product, variant, barcode..." className="input-style min-w-0 md:col-span-2" />
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="input-style min-w-0">
          <option value="">All Categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th className="w-10">
                <input
                  type="checkbox"
                  checked={rows.length > 0 && rows.every((r) => Boolean(selected[r.variant_id]))}
                  onChange={(e) => {
                    if (e.target.checked) {
                      const next = { ...selected };
                      rows.forEach((r) => { if (!next[r.variant_id]) next[r.variant_id] = 1; });
                      setSelected(next);
                    } else {
                      setSelected({});
                    }
                  }}
                  className="accent-[var(--primary)]"
                />
              </th>
              <th>Product</th>
              <th>Barcode</th>
              <th>Price (After Discount)</th>
              <th className="w-28">Copies</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={5} className="panel-empty">No products found.</td></tr>
            ) : rows.map((r) => {
              const showVariant = Number(r.active_variant_count || 1) > 1 && r.variant_name;
              const selling = Number(r.selling_price || 0);
              const finalP = Number(r.final_price || 0);
              const hasDiscount = selling > finalP;
              const isSelected = Boolean(selected[r.variant_id]);
              return (
                <tr key={r.variant_id}>
                  <td>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleRow(r.variant_id)}
                      className="accent-[var(--primary)]"
                    />
                  </td>
                  <td>
                    <p className="font-medium text-sm">{r.product_name}</p>
                    {showVariant ? <p className="text-xs text-[var(--fg-muted)]">{r.variant_name}</p> : null}
                  </td>
                  <td><BarcodePreview value={r.barcode} /></td>
                  <td>
                    <span className="font-medium text-sm text-[var(--primary)]">{money(finalP)}</span>
                    {hasDiscount ? <span className="ml-2 text-xs text-[var(--fg-subtle)] line-through">{money(selling)}</span> : null}
                  </td>
                  <td>
                    <input
                      type="number"
                      min="1"
                      max="200"
                      disabled={!isSelected}
                      value={selected[r.variant_id] || 1}
                      onChange={(e) => setCopies(r.variant_id, e.target.value)}
                      className="input-style min-w-0 !w-20 !py-1 disabled:opacity-40"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
