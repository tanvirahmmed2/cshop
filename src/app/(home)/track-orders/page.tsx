'use client';
import { useState } from 'react';

export default function TrackOrdersPage() {
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const url = `/api/home/track-orders?order_number=${encodeURIComponent(orderNumber.trim())}${phone.trim() ? `&phone=${encodeURIComponent(phone.trim())}` : ''}`;
      const res = await fetch(url);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error || 'Order not found.');
        return;
      }
      setResult(json.data);
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full flex-1 px-4 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Track Your Order</h1>
        <p className="text-sm text-[var(--fg-muted)]">Enter your order number to check live fulfillment and payment status.</p>
      </div>
      <form onSubmit={onSubmit} className="magic-card p-6 space-y-4">
        <input required placeholder="Order Number (e.g. POS-...)" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} className="input-style min-w-0" />
        <input placeholder="Phone Number (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} className="input-style min-w-0" />
        <button type="submit" disabled={loading} className="magic-btn-primary px-6 py-2.5 cursor-pointer disabled:opacity-60">
          {loading ? 'Checking...' : 'Track Order'}
        </button>
      </form>
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}
      {result ? (
        <div className="magic-card p-6 space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{result.order_number}</h2>
            <span className="magic-pill magic-pill-primary capitalize">{result.status_name || result.status_code || 'Pending'}</span>
          </div>
          <p className="text-[var(--fg-muted)]">Branch: {result.branch_name || '—'} • Channel: {result.channel}</p>
          <p>Total: <strong>৳{Number(result.total_amount).toLocaleString()}</strong> | Paid: <strong>৳{Number(result.paid_amount).toLocaleString()}</strong> | Status: <span className="capitalize">{result.payment_status}</span></p>
          {result.tracking_number ? <p>Tracking: <code>{result.tracking_number}</code> ({result.courier_name || 'Courier'})</p> : null}
        </div>
      ) : null}
    </div>
  );
}
