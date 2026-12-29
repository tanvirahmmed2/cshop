'use client';
import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
function EditItemInner({ params }) {
    const { slug } = use(params);
    const [product, setProduct] = useState(null);
    const [brands, setBrands] = useState([]);
    const [categories, setCategories] = useState([]);
    const [units, setUnits] = useState([]);
    const [variants, setVariants] = useState([]);
    const [files, setFiles] = useState([]);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const load = useCallback(async () => {
        const res = await fetch(`/api/admin/items/${slug}`);
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.ok) {
            setProduct(json.data);
            setVariants(json.data.variants || []);
            setBrands(json.meta?.brands || []);
            setCategories(json.meta?.categories || []);
            setUnits(json.meta?.units || []);
        }
        else
            setError(json.error || 'Product not found.');
    }, [slug]);
    useEffect(() => { load(); }, [load]);
    async function onSubmit(e) {
        e.preventDefault();
        setNotice('');
        setError('');
        const res = await fetch(`/api/admin/items/${slug}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: product.name, brand_id: product.brand_id || null, category_id: product.category_id || null,
                unit_id: product.unit_id || null, status: product.status, short_description: product.short_description,
                description: product.description,
                variants: variants.map((v) => ({ ...v, cost_price: Number(v.cost_price || 0), wholesale_price: v.wholesale_price === '' || v.wholesale_price === null ? null : Number(v.wholesale_price), selling_price: Number(v.selling_price || 0) })),
            }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Update failed.');
            return;
        }
        for (let i = 0; i < files.length; i++) {
            const fd = new FormData();
            fd.append('file', files[i]);
            if (variants[0]?.id)
                fd.append('variant_id', variants[0].id);
            fd.append('is_primary', String((product.images || []).length === 0 && i === 0));
            await fetch(`/api/admin/items/${slug}/image`, { method: 'POST', body: fd }).catch(() => { });
        }
        setFiles([]);
        setNotice('Product saved.');
        load();
    }
    if (error && !product)
        return <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>;
    if (!product)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="space-y-5 w-full">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Edit {product.name}</h1>
        <Link href="/admin/items" className="magic-btn-secondary">Back to Products</Link>
      </div>
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</div> : null}
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="magic-card p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <input required value={product.name || ''} onChange={(e) => setProduct({ ...product, name: e.target.value })} className="input-style min-w-0 lg:col-span-2"/>
          <select value={product.brand_id || ''} onChange={(e) => setProduct({ ...product, brand_id: e.target.value })} className="input-style min-w-0"><option value="">Brand</option>{brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          <select value={product.category_id || ''} onChange={(e) => setProduct({ ...product, category_id: e.target.value })} className="input-style min-w-0"><option value="">Category</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select value={product.unit_id || ''} onChange={(e) => setProduct({ ...product, unit_id: e.target.value })} className="input-style min-w-0"><option value="">Unit</option>{units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
          <select value={product.status || 'active'} onChange={(e) => setProduct({ ...product, status: e.target.value })} className="input-style min-w-0"><option value="active">active</option><option value="draft">draft</option><option value="inactive">inactive</option></select>
          <input type="file" multiple accept="image/*" onChange={(e) => setFiles(Array.from(e.target.files || []))} className="input-style min-w-0 text-xs lg:col-span-2"/>
        </div>

        {(product.images || []).length > 0 ? (<div className="flex flex-wrap gap-3">
            {product.images.map((img) => <img key={img.id} src={img.image_url} alt="" className="h-20 w-20 rounded border border-[var(--border)] object-cover"/>)}
          </div>) : null}

        <div className="magic-card p-5 space-y-3">
          <div className="flex justify-between items-center">
            <h2 className="font-semibold">Variants</h2>
            <button type="button" onClick={() => setVariants((p) => [...p, { name: '', sku: '', barcode: '', cost_price: 0, wholesale_price: '', selling_price: 0, is_active: true }])} className="magic-btn-secondary py-1 px-2.5 text-xs cursor-pointer">+ Add Variant</button>
          </div>
          {variants.map((v, i) => (<div key={v.id || i} className="grid grid-cols-1 md:grid-cols-6 gap-2 border-t border-[var(--border)] pt-2">
              <input required value={v.name || ''} onChange={(e) => setVariants((p) => p.map((x, idx) => idx === i ? { ...x, name: e.target.value } : x))} placeholder="Name" className="input-style min-w-0"/>
              <input required value={v.sku || ''} onChange={(e) => setVariants((p) => p.map((x, idx) => idx === i ? { ...x, sku: e.target.value } : x))} placeholder="SKU" className="input-style min-w-0"/>
              <input value={v.barcode || ''} onChange={(e) => setVariants((p) => p.map((x, idx) => idx === i ? { ...x, barcode: e.target.value } : x))} placeholder="Barcode" className="input-style min-w-0"/>
              <input type="number" step="0.01" value={v.cost_price ?? 0} onChange={(e) => setVariants((p) => p.map((x, idx) => idx === i ? { ...x, cost_price: e.target.value } : x))} placeholder="Purchase" className="input-style min-w-0"/>
              <input type="number" step="0.01" value={v.wholesale_price ?? ''} onChange={(e) => setVariants((p) => p.map((x, idx) => idx === i ? { ...x, wholesale_price: e.target.value } : x))} placeholder="Wholesale" className="input-style min-w-0"/>
              <input type="number" step="0.01" value={v.selling_price ?? 0} onChange={(e) => setVariants((p) => p.map((x, idx) => idx === i ? { ...x, selling_price: e.target.value } : x))} placeholder="Sell" className="input-style min-w-0"/>
            </div>))}
        </div>
        <button type="submit" className="magic-btn-primary cursor-pointer">Save Changes</button>
      </form>
    </div>);
}
export default function EditAdminItemPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><EditItemInner params={params}/></Suspense>;
}
