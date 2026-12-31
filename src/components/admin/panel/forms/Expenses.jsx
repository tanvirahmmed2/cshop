'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import RichTextEditor from '@/components/ui/RichTextEditor';
import { toast } from '@/components/ui/Toaster';

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export default function ExpensesForm() {
  const router = useRouter();
  const [form, setForm] = useState({
    title: '',
    category: 'general',
    branch_id: '',
    account_target: 'central',
    branch_balance_id: '',
    balance_id: '',
    payment_method: 'cash',
    expense_date: '',
    paid_amount: '',
    description: '',
  });
  const [items, setItems] = useState([{ item_name: '', amount: '' }]);
  const [branches, setBranches] = useState([]);
  const [branchBalances, setBranchBalances] = useState([]);
  const [balances, setBalances] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/expenses')
      .then((r) => r.json())
      .then((j) => {
        if (!active || !j?.ok) return;
        setBranches(Array.isArray(j.meta?.branches) ? j.meta.branches : []);
        setBranchBalances(Array.isArray(j.meta?.branch_balances) ? j.meta.branch_balances : []);
        setBalances(Array.isArray(j.meta?.balances) ? j.meta.balances : []);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const validItems = items.filter((it) => it.item_name.trim() && Number(it.amount) > 0);
  const totalAmount = Number(items.reduce((sum, it) => sum + (Number(it.amount) > 0 ? Number(it.amount) : 0), 0).toFixed(2));
  const branchBalOptions = form.branch_id ? branchBalances.filter((bb) => bb.branch_id === form.branch_id) : branchBalances;
  const selectedBalance = form.account_target === 'branch'
    ? (form.branch_balance_id ? branchBalances.find((bb) => bb.id === form.branch_balance_id) : branchBalOptions[0] || balances.find((b) => b.is_default) || balances[0])
    : (form.balance_id ? balances.find((b) => b.id === form.balance_id) : balances.find((b) => b.is_default) || balances[0]);
  const availableBalance = selectedBalance ? Number(selectedBalance.current_balance || 0) : 0;
  const effectivePaid = form.paid_amount !== '' ? Math.min(Number(form.paid_amount || 0), totalAmount) : totalAmount;
  const insufficientBalance = effectivePaid > 0 && effectivePaid > availableBalance;

  function addItemRow() {
    setItems((prev) => [...prev, { item_name: '', amount: '' }]);
  }

  function updateItem(idx, key, val) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [key]: val } : it)));
  }

  function removeItem(idx) {
    setItems((prev) => (prev.length <= 1 ? [{ item_name: '', amount: '' }] : prev.filter((_, i) => i !== idx)));
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (validItems.length === 0) {
      const msg = 'Add at least one expense item with name and amount.';
      setError(msg);
      toast.error(msg);
      return;
    }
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
        items: validItems.map((it) => ({ item_name: it.item_name.trim(), amount: Number(it.amount) })),
        amount: totalAmount,
        paid_amount: form.paid_amount !== '' ? Number(form.paid_amount) : undefined,
        branch_id: form.branch_id || undefined,
        balance_id: form.account_target === 'central' ? (form.balance_id || null) : null,
        branch_balance_id: form.account_target === 'branch' ? (form.branch_balance_id || null) : null,
      };
      const res = await fetch('/api/admin/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        const msg = json.error || 'Could not save expense.';
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success('Expense recorded.');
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
        <span>Selected account available balance</span>
        <span className="font-medium text-[var(--fg)]">{fmtMoney(availableBalance)}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1 sm:col-span-2">
          <label className="panel-label">Expense title *</label>
          <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Monthly office supplies" className="input-style" />
        </div>
        <div className="space-y-1">
          <label className="panel-label">Category</label>
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-style">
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
          <label className="panel-label">Branch</label>
          <select value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value, branch_balance_id: '' })} className="input-style">
            <option value="">Default main branch</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.code})</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label className="panel-label">Pay from (Admin: any balance)</label>
          <select value={form.account_target} onChange={(e) => setForm({ ...form, account_target: e.target.value, branch_balance_id: '', balance_id: '' })} className="input-style">
            <option value="central">Central account</option>
            <option value="branch">Branch balance</option>
          </select>
        </div>
        {form.account_target === 'branch' ? (
          <div className="space-y-1">
            <label className="panel-label">Branch account</label>
            <select value={form.branch_balance_id} onChange={(e) => setForm({ ...form, branch_balance_id: e.target.value })} className="input-style">
              <option value="">Auto (branch / default)</option>
              {branchBalOptions.map((bb) => <option key={bb.id} value={bb.id}>{bb.branch_name} · {bb.currency} ({fmtMoney(bb.current_balance)})</option>)}
            </select>
          </div>
        ) : (
          <div className="space-y-1">
            <label className="panel-label">Central account</label>
            <select value={form.balance_id} onChange={(e) => setForm({ ...form, balance_id: e.target.value })} className="input-style">
              <option value="">Default account</option>
              {balances.map((b) => <option key={b.id} value={b.id}>{b.name} ({fmtMoney(b.current_balance)})</option>)}
            </select>
          </div>
        )}
      </div>

      <div className="space-y-2 border border-[var(--border)] rounded-md p-3">
        <div className="flex items-center justify-between">
          <label className="panel-label !mb-0">Expense items (non-product)</label>
          <button type="button" onClick={addItemRow} className="magic-btn-secondary !py-1 !px-2.5 text-xs cursor-pointer">+ Add Item</button>
        </div>
        {items.map((it, idx) => (
          <div key={idx} className="grid grid-cols-12 gap-2 items-center">
            <input
              type="text"
              required
              value={it.item_name}
              onChange={(e) => updateItem(idx, 'item_name', e.target.value)}
              placeholder="Item name (e.g. Electricity bill, Tea, Tissue)"
              className="input-style col-span-7 !py-1.5 text-sm"
            />
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              value={it.amount}
              onChange={(e) => updateItem(idx, 'amount', e.target.value)}
              placeholder="Amount (৳)"
              className="input-style col-span-4 !py-1.5 text-sm"
            />
            <button type="button" onClick={() => removeItem(idx)} className="col-span-1 text-center text-rose-600 hover:opacity-80 cursor-pointer" aria-label="Remove item">×</button>
          </div>
        ))}
        <div className="flex justify-between pt-2 border-t border-[var(--border)] text-sm font-medium">
          <span>Calculated Total</span>
          <span className="text-[var(--primary)]">{fmtMoney(totalAmount)}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="panel-label">Paid now (blank = full)</label>
          <input type="number" min="0" max={totalAmount || undefined} step="0.01" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} placeholder={String(totalAmount || 0)} className="input-style" />
          {insufficientBalance ? <p className="text-[11px] text-rose-600">Insufficient balance ({fmtMoney(availableBalance)} available).</p> : null}
        </div>
        <div className="space-y-1">
          <label className="panel-label">Payment method</label>
          <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="input-style">
            <option value="cash">Cash</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="bkash">bKash</option>
            <option value="nagad">Nagad</option>
            <option value="rocket">Rocket</option>
            <option value="card">Card</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="panel-label">Date</label>
          <input type="date" value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} className="input-style" />
        </div>
      </div>

      <div className="space-y-1">
        <label className="panel-label">Notes / Description</label>
        <RichTextEditor value={form.description} onChange={(html) => setForm({ ...form, description: html })} placeholder="Optional notes..." minHeight={90} />
      </div>

      <button type="submit" disabled={saving || insufficientBalance || totalAmount <= 0} className="magic-btn-primary px-6 py-2.5 cursor-pointer disabled:opacity-60">
        {saving ? 'Saving...' : `Save Expense (${fmtMoney(totalAmount)})`}
      </button>
    </form>
  );
}
