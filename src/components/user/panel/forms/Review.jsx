'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function UserReviewForm({ userId, productId = '' }) {
  const router = useRouter();
  const [form, setForm] = useState({ product_id: productId, rating: 5, title: '', comment: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/user/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, rating: Number(form.rating) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error || 'Could not submit review.');
        return;
      }
      router.push(`/user/${userId}/review`);
      router.refresh();
    } catch {
      setError('Network error.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <div className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-rose-700 dark:text-rose-300">{error}</div> : null}
      <input required placeholder="Product ID (UUID)" value={form.product_id} onChange={(e) => setForm({ ...form, product_id: e.target.value })} className="input-style" />
      <select value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })} className="input-style">
        <option value={5}>5 Stars</option>
        <option value={4}>4 Stars</option>
        <option value={3}>3 Stars</option>
        <option value={2}>2 Stars</option>
        <option value={1}>1 Star</option>
      </select>
      <input placeholder="Review title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-style" />
      <textarea required rows={4} placeholder="Write your review..." value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} className="input-style" />
      <button type="submit" disabled={saving} className="magic-btn-primary px-6 py-2.5 cursor-pointer disabled:opacity-60">
        {saving ? 'Submitting...' : 'Submit Review'}
      </button>
    </form>
  );
}
