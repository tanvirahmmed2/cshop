'use client';

import { useCallback, useEffect, useState } from 'react';

export default function UserReviewsPage() {
  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ product_id: '', rating: 5, title: '', comment: '' });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const r = await fetch('/api/user/reviews');
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) { setRows(j.data || []); setProducts(j.meta?.products || []); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    setError(''); setNotice('');
    const r = await fetch('/api/user/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { setError(j.error || 'Could not submit review.'); return; }
    setNotice('Review submitted!'); setForm({ product_id: '', rating: 5, title: '', comment: '' }); load();
  }

  return (
    <div className="space-y-5 w-full">
      <h1 className="text-2xl font-semibold">My Reviews</h1>
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</div> : null}
      <form onSubmit={onSubmit} className="magic-card p-5 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select required value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })} className="input-style min-w-0"><option value="">Select Product *</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <select value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })} className="input-style min-w-0">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} Stars</option>)}</select>
          <input placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-style min-w-0" />
        </div>
        <textarea required rows={3} placeholder="Write your review..." value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} className="input-style min-w-0" />
        <button type="submit" className="magic-btn-primary cursor-pointer">Submit Review</button>
      </form>
      <div className="space-y-3">{rows.map((r) => (
        <div key={r.id} className="magic-card p-4 flex justify-between gap-4">
          <div>
            <p className="font-semibold">{r.product_name} · {'★'.repeat(r.rating)}</p>
            {r.title ? <p className="text-sm font-medium">{r.title}</p> : null}
            <p className="text-sm text-[var(--fg-muted)]">{r.comment}</p>
          </div>
          <button type="button" onClick={async () => { await fetch(`/api/user/reviews?id=${r.id}`, { method: 'DELETE' }); load(); }} className="text-xs text-rose-700 cursor-pointer shrink-0">Delete</button>
        </div>
      ))}</div>
    </div>
  );
}
