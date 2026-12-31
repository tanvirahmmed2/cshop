'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import RichTextEditor from '@/components/ui/RichTextEditor';
import { toast } from '@/components/ui/Toaster';

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `SAVE-${suffix}`;
}

export default function VouchersForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    code: '',
    title: '',
    description: '',
    discount_type: 'percentage',
    discount_value: '',
    max_discount_amount: '',
    min_order_amount: '0',
    usage_limit_total: '',
    usage_limit_per_user: '1',
    channel: 'all',
    branch_id: '',
    starts_at: '',
    expires_at: '',
    is_first_order_only: false,
    is_public: true,
    is_active: true,
  });
  const [branches, setBranches] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/vouchers')
      .then((res) => res.json())
      .then((json) => {
        if (!active || !json?.ok) return;
        setBranches(Array.isArray(json.meta?.branches) ? json.meta.branches : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const update = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError('');
  };

  async function onSubmit(e) {
    e.preventDefault();
    if (form.starts_at && form.expires_at && new Date(form.expires_at) <= new Date(form.starts_at)) {
      const msg = 'Expiry date must be after start date.';
      setError(msg);
      toast.error(msg);
      return;
    }

    setSaving(true);
    setError('');
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        title: form.title.trim(),
        description: form.description || null,
        discount_type: form.discount_type,
        discount_value: form.discount_type === 'free_shipping' ? 0 : Number(form.discount_value || 0),
        max_discount_amount:
          form.discount_type === 'percentage' && form.max_discount_amount !== ''
            ? Number(form.max_discount_amount)
            : null,
        min_order_amount: form.min_order_amount === '' ? 0 : Number(form.min_order_amount),
        usage_limit_total: form.usage_limit_total === '' ? null : Number(form.usage_limit_total),
        usage_limit_per_user: form.usage_limit_per_user === '' ? 1 : Number(form.usage_limit_per_user),
        channel: form.channel,
        branch_id: form.branch_id || null,
        starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
        expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
        is_first_order_only: Boolean(form.is_first_order_only),
        is_public: Boolean(form.is_public),
        is_active: Boolean(form.is_active),
      };

      const res = await fetch('/api/admin/vouchers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        const msg = json.error || 'Could not save voucher.';
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success(`Voucher ${json.data?.code || payload.code} created.`);
      router.push('/admin/vouchers');
      router.refresh();
    } catch {
      const msg = 'Network error.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <div className="panel-alert-error">{error}</div> : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div>
          <label htmlFor="voucher-code" className="panel-label">Code *</label>
          <div className="flex gap-2">
            <input
              id="voucher-code"
              type="text"
              required
              maxLength={60}
              placeholder="SAVE20"
              value={form.code}
              onChange={(e) => update('code', e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
              className="input-style min-w-0 font-mono uppercase"
            />
            <button
              type="button"
              onClick={() => update('code', generateCode())}
              className="magic-btn-secondary shrink-0 px-3 text-xs cursor-pointer"
            >
              Generate
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="voucher-title" className="panel-label">Title *</label>
          <input
            id="voucher-title"
            type="text"
            required
            maxLength={160}
            placeholder="Weekend Offer"
            value={form.title}
            onChange={(e) => update('title', e.target.value)}
            className="input-style min-w-0"
          />
        </div>

        <div>
          <label htmlFor="voucher-type" className="panel-label">Discount Type *</label>
          <select
            id="voucher-type"
            value={form.discount_type}
            onChange={(e) => update('discount_type', e.target.value)}
            className="input-style min-w-0"
          >
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed Amount (৳)</option>
            <option value="free_shipping">Free Shipping</option>
          </select>
        </div>

        {form.discount_type !== 'free_shipping' ? (
          <div>
            <label htmlFor="voucher-value" className="panel-label">
              {form.discount_type === 'percentage' ? 'Discount Value (%) *' : 'Discount Value (৳) *'}
            </label>
            <input
              id="voucher-value"
              type="number"
              required
              min="0.01"
              max={form.discount_type === 'percentage' ? '100' : undefined}
              step="0.01"
              value={form.discount_value}
              onChange={(e) => update('discount_value', e.target.value)}
              className="input-style min-w-0"
            />
          </div>
        ) : (
          <div>
            <label htmlFor="voucher-min-order" className="panel-label">Min Order Amount (৳)</label>
            <input
              id="voucher-min-order"
              type="number"
              min="0"
              step="0.01"
              value={form.min_order_amount}
              onChange={(e) => update('min_order_amount', e.target.value)}
              className="input-style min-w-0"
            />
          </div>
        )}

        {form.discount_type === 'percentage' ? (
          <div>
            <label htmlFor="voucher-max-discount" className="panel-label">Max Discount (৳)</label>
            <input
              id="voucher-max-discount"
              type="number"
              min="0"
              step="0.01"
              placeholder="Optional"
              value={form.max_discount_amount}
              onChange={(e) => update('max_discount_amount', e.target.value)}
              className="input-style min-w-0"
            />
          </div>
        ) : null}

        {form.discount_type !== 'free_shipping' ? (
          <div>
            <label htmlFor="voucher-min-order" className="panel-label">Min Order Amount (৳)</label>
            <input
              id="voucher-min-order"
              type="number"
              min="0"
              step="0.01"
              value={form.min_order_amount}
              onChange={(e) => update('min_order_amount', e.target.value)}
              className="input-style min-w-0"
            />
          </div>
        ) : null}

        <div>
          <label htmlFor="voucher-limit-total" className="panel-label">Total Usage Limit</label>
          <input
            id="voucher-limit-total"
            type="number"
            min="1"
            step="1"
            placeholder="Unlimited"
            value={form.usage_limit_total}
            onChange={(e) => update('usage_limit_total', e.target.value)}
            className="input-style min-w-0"
          />
        </div>

        <div>
          <label htmlFor="voucher-limit-user" className="panel-label">Limit per User *</label>
          <input
            id="voucher-limit-user"
            type="number"
            required
            min="1"
            step="1"
            value={form.usage_limit_per_user}
            onChange={(e) => update('usage_limit_per_user', e.target.value)}
            className="input-style min-w-0"
          />
        </div>

        <div>
          <label htmlFor="voucher-channel" className="panel-label">Channel</label>
          <select
            id="voucher-channel"
            value={form.channel}
            onChange={(e) => update('channel', e.target.value)}
            className="input-style min-w-0"
          >
            <option value="all">All Channels</option>
            <option value="online">Online Only</option>
            <option value="pos">POS Only</option>
          </select>
        </div>

        <div>
          <label htmlFor="voucher-branch" className="panel-label">Branch</label>
          <select
            id="voucher-branch"
            value={form.branch_id}
            onChange={(e) => update('branch_id', e.target.value)}
            className="input-style min-w-0"
          >
            <option value="">All Branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="voucher-starts-at" className="panel-label">Starts At</label>
          <input
            id="voucher-starts-at"
            type="datetime-local"
            value={form.starts_at}
            onChange={(e) => update('starts_at', e.target.value)}
            className="input-style min-w-0"
          />
        </div>

        <div>
          <label htmlFor="voucher-expires-at" className="panel-label">Expires At</label>
          <input
            id="voucher-expires-at"
            type="datetime-local"
            value={form.expires_at}
            onChange={(e) => update('expires_at', e.target.value)}
            className="input-style min-w-0"
          />
        </div>
      </div>

      <div>
        <label className="panel-label">Description</label>
        <RichTextEditor
          value={form.description}
          onChange={(html) => update('description', html)}
          placeholder="Optional terms or notes..."
          minHeight={96}
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[var(--border)] pt-4 text-sm text-[var(--fg)]">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(e) => update('is_active', e.target.checked)}
            className="accent-[var(--primary)]"
          />
          <span>Active</span>
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={form.is_public}
            onChange={(e) => update('is_public', e.target.checked)}
            className="accent-[var(--primary)]"
          />
          <span>Public</span>
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={form.is_first_order_only}
            onChange={(e) => update('is_first_order_only', e.target.checked)}
            className="accent-[var(--primary)]"
          />
          <span>First order only</span>
        </label>
      </div>

      <div className="flex items-center gap-2 pt-2">
        <button
          type="submit"
          disabled={saving}
          className="magic-btn-primary px-6 cursor-pointer disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Voucher'}
        </button>
        <Link href="/admin/vouchers" className="magic-btn-secondary">
          Cancel
        </Link>
      </div>
    </form>
  );
}
