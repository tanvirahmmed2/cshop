'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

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
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    setError(''); setNotice('');
    const r = await fetch('/api/user/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { setError(j.error || 'Could not submit review.'); return; }
    setNotice('Review submitted!'); setForm({ product_id: '', rating: 5, title: '', comment: '' }); load();
  }

  async function onDelete(id) {
    try {
      const r = await fetch(`/api/user/reviews?id=${id}`, { method: 'DELETE' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) {
        toast.error(j.error || 'Could not delete review.');
        return;
      }
      toast.success('Review deleted.');
      load();
    } catch {
      toast.error('Network error while deleting review.');
    }
  }

  return (
    <div className="panel-page">
      <h1 className="panel-title">My Reviews</h1>
      {error ? <div className="panel-alert-error">{error}</div> : null}
      {notice ? <div className="panel-alert-success">{notice}</div> : null}
      <form onSubmit={onSubmit} className="magic-card p-5 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select required value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })} className="input-style"><option value="">Select Product *</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <select value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })} className="input-style">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} Stars</option>)}</select>
          <input placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-style" />
        </div>
        <textarea required rows={3} placeholder="Write your review..." value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} className="input-style" />
        <button type="submit" className="magic-btn-primary cursor-pointer">Submit Review</button>
      </form>
      <div className="space-y-3">
        {rows.length === 0 ? <div className="panel-card text-sm text-[var(--fg-muted)]">You have not submitted any reviews yet.</div> : rows.map((r) => (
          <div key={r.id} className="magic-card p-4 flex justify-between gap-4">
            <div className="min-w-0">
              <p className="font-medium">{r.product_name || 'General Review'} · {'★'.repeat(r.rating)}</p>
              {r.title ? <p className="text-sm font-medium">{r.title}</p> : null}
              <p className="text-sm text-[var(--fg-muted)] break-words">{r.comment}</p>
            </div>
            <button type="button" onClick={() => onDelete(r.id)} className="text-xs text-rose-700 dark:text-rose-400 hover:underline cursor-pointer shrink-0">Delete</button>
          </div>
        ))}
      </div>
    </div>
  );
}
