'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import RichTextEditor from '@/components/ui/RichTextEditor';
import { toast } from '@/components/ui/Toaster';

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export default function ExpensesForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    category: 'general',
    balance_id: '',
    payment_method: 'cash',
  });
  const [balances, setBalances] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/expenses')
      .then((r) => r.json())
      .then((j) => {
        if (!active || !j?.ok) return;
        setBalances(Array.isArray(j.meta?.balances) ? j.meta.balances : []);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const selectedBalance = form.balance_id
    ? balances.find((b) => b.id === form.balance_id)
    : balances.find((b) => b.is_default) || balances[0];
  const availableBalance = selectedBalance ? Number(selectedBalance.current_balance || 0) : 0;
  const effectivePaid = form.paid_amount !== undefined && form.paid_amount !== ''
    ? Math.min(Number(form.paid_amount || 0), Number(form.amount || 0))
    : Number(form.amount || 0);
  const insufficientBalance = effectivePaid > 0 && effectivePaid > availableBalance;

  async function onSubmit(e) {
    e.preventDefault();
    if (insufficientBalance) {
      const msg = `Insufficient balance. Available: ${fmtMoney(availableBalance)}.`;
      setError(msg);
      toast.error(msg);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        amount: Number(form.amount),
        paid_amount: form.paid_amount !== undefined && form.paid_amount !== '' ? Number(form.paid_amount) : undefined,
        balance_id: form.balance_id || null,
      };
      const res = await fetch('/api/admin/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        const msg = json.error || 'Could not save record.';
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success('Expense created.');
      router.push('/admin/expenses');
      router.refresh();
    } catch {
      setError('Network error.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <div className="panel-alert-error">{error}</div> : null}

      <div className="flex items-center justify-between text-xs text-[var(--fg-muted)] border-b border-[var(--border)] pb-2">
        <span>Selected account balance</span>
        <span className="font-medium text-[var(--fg)]">{fmtMoney(availableBalance)}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1 sm:col-span-2">
          <label className="panel-label">Title *</label>
          <input type="text" required value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-style" />
        </div>
        <div className="space-y-1">
          <label className="panel-label">Category</label>
          <select value={form.category || 'general'} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-style">
            <option value="general">General</option>
            <option value="management">Management</option>
            <option value="salary">Salary</option>
            <option value="utility">Utility</option>
            <option value="rent">Rent</option>
            <option value="marketing">Marketing</option>
            <option value="logistics">Logistics</option>
            <option value="maintenance">Maintenance</option>
            <option value="tax">Tax</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="panel-label">Account</label>
          <select value={form.balance_id || ''} onChange={(e) => setForm({ ...form, balance_id: e.target.value })} className="input-style">
            <option value="">Default account</option>
            {balances.map((b) => <option key={b.id} value={b.id}>{b.name} ({fmtMoney(b.current_balance)})</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label className="panel-label">Amount (৳) *</label>
          <input type="number" required min="0.01" step="0.01" value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input-style" />
        </div>
        <div className="space-y-1">
          <label className="panel-label">Paid now (blank = full)</label>
          <input type="number" min="0" step="0.01" value={form.paid_amount ?? ''} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} className="input-style" />
          {insufficientBalance ? <p className="text-[11px] text-rose-600">Insufficient balance ({fmtMoney(availableBalance)} available).</p> : null}
        </div>
        <div className="space-y-1">
          <label className="panel-label">Payment method</label>
          <select value={form.payment_method || 'cash'} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="input-style">
            <option value="cash">Cash</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="bkash">bKash</option>
            <option value="nagad">Nagad</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="panel-label">Date</label>
          <input type="date" value={form.expense_date || ''} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} className="input-style" />
        </div>
      </div>

      <div className="space-y-1">
        <label className="panel-label">Description</label>
        <RichTextEditor value={form.description || ''} onChange={(html) => setForm({ ...form, description: html })} placeholder="Write expense description..." minHeight={100} />
      </div>

      <button type="submit" disabled={saving || insufficientBalance} className="magic-btn-primary px-6 py-2.5 cursor-pointer disabled:opacity-60">
        {saving ? 'Saving...' : 'Save'}
      </button>
    </form>
  );
}
