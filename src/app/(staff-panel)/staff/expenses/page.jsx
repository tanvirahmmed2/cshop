'use client';

import { useCallback, useEffect, useState } from 'react';
import RichTextEditor from '@/components/ui/RichTextEditor';
import { toast } from '@/components/ui/Toaster';

const EMPTY_FORM = {
  title: '',
  category: 'general',
  amount: '',
  paid_amount: '',
  account_target: 'branch',
  branch_balance_id: '',
  balance_id: '',
  payment_method: 'cash',
  expense_date: '',
  description: '',
};

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const labelize = (v) => String(v || '—').replace(/_/g, ' ');

export default function StaffExpensesPage() {
  const [rows, setRows] = useState([]);
  const [branchBalances, setBranchBalances] = useState([]);
  const [balances, setBalances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/staff/expenses');
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        setRows(Array.isArray(j.data) ? j.data : []);
        setBranchBalances(Array.isArray(j.meta?.branch_balances) ? j.meta.branch_balances : []);
        setBalances(Array.isArray(j.meta?.balances) ? j.meta.balances : []);
      } else {
        toast.error(j.error || 'Could not load expenses.');
      }
    } catch {
      toast.error('Network error while loading expenses.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => { if (active) load(); }, 0);
    return () => { active = false; clearTimeout(t); };
  }, [load]);

  function closeForm() {
    setForm(EMPTY_FORM);
    setFormOpen(false);
  }

  const selectedBalance = form.account_target === 'central'
    ? (form.balance_id ? balances.find((b) => b.id === form.balance_id) : balances.find((b) => b.is_default) || balances[0])
    : (form.branch_balance_id ? branchBalances.find((bb) => bb.id === form.branch_balance_id) : branchBalances[0]);
  const availableBalance = selectedBalance ? Number(selectedBalance.current_balance || 0) : 0;
  const effectivePaid = form.paid_amount !== '' ? Math.min(Number(form.paid_amount || 0), Number(form.amount || 0)) : Number(form.amount || 0);
  const insufficientBalance = effectivePaid > 0 && effectivePaid > availableBalance;

  async function onSubmit(e) {
    e.preventDefault();
    if (insufficientBalance) {
      toast.error(`Insufficient balance. Available: ${fmtMoney(availableBalance)}`);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/staff/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          amount: Number(form.amount),
          paid_amount: form.paid_amount !== '' ? Number(form.paid_amount) : undefined,
          branch_balance_id: form.account_target === 'branch' ? (form.branch_balance_id || null) : null,
          balance_id: form.account_target === 'central' ? (form.balance_id || null) : null,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not save expense.');
        return;
      }
      toast.success('Expense recorded.');
      closeForm();
      load();
    } catch {
      toast.error('Network error while saving expense.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Expenses</h1>
          <p className="panel-subtitle">Record branch operating expenses guarded by available balance.</p>
        </div>
        <button type="button" onClick={formOpen ? closeForm : () => setFormOpen(true)} className="magic-btn-primary cursor-pointer">
          {formOpen ? 'Close' : '+ New Expense'}
        </button>
      </div>

      {formOpen ? (
        <form onSubmit={onSubmit} className="panel-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <h2 className="text-sm font-medium">New expense</h2>
            <span className="text-xs text-[var(--fg-muted)]">Available balance: <span className="font-medium text-[var(--fg)]">{fmtMoney(availableBalance)}</span></span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="panel-label">Title *</label>
              <input required type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Expense title" className="input-style" />
            </div>
            <div>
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
            <div>
              <label className="panel-label">Amount (৳) *</label>
              <input required type="number" step="0.01" min="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Paid now (blank = full)</label>
              <input type="number" step="0.01" min="0" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} className="input-style" />
              {insufficientBalance ? <p className="text-[11px] text-rose-600 mt-1">Insufficient balance ({fmtMoney(availableBalance)} available).</p> : null}
            </div>
            <div>
              <label className="panel-label">Date</label>
              <input type="date" value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Pay from</label>
              <select value={form.account_target} onChange={(e) => setForm({ ...form, account_target: e.target.value, branch_balance_id: '', balance_id: '' })} className="input-style">
                <option value="branch">Branch balance</option>
                <option value="central">Central account</option>
              </select>
            </div>
            {form.account_target === 'branch' ? (
              <div>
                <label className="panel-label">Branch account</label>
                <select value={form.branch_balance_id} onChange={(e) => setForm({ ...form, branch_balance_id: e.target.value })} className="input-style">
                  <option value="">Default branch balance</option>
                  {branchBalances.map((bb) => <option key={bb.id} value={bb.id}>{bb.branch_name} · {bb.currency} ({fmtMoney(bb.current_balance)})</option>)}
                </select>
              </div>
            ) : (
              <div>
                <label className="panel-label">Central account</label>
                <select value={form.balance_id} onChange={(e) => setForm({ ...form, balance_id: e.target.value })} className="input-style">
                  <option value="">Default central account</option>
                  {balances.map((b) => <option key={b.id} value={b.id}>{b.name} ({fmtMoney(b.current_balance)})</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="panel-label">Payment method</label>
              <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="input-style">
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
              </select>
            </div>
          </div>

          <div>
            <label className="panel-label">Description</label>
            <RichTextEditor value={form.description} onChange={(html) => setForm({ ...form, description: html })} placeholder="Write expense description..." minHeight={90} />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
            <button type="button" onClick={closeForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving || insufficientBalance} className="magic-btn-primary cursor-pointer disabled:opacity-60">
              {saving ? 'Saving...' : 'Save Expense'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Ref #</th>
              <th>Title</th>
              <th>Category</th>
              <th>Amount</th>
              <th>Paid</th>
              <th>Date</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="panel-empty">No expenses found.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td className="font-mono text-xs">{r.expense_number}</td>
                  <td>{r.title}</td>
                  <td className="capitalize">{labelize(r.category)}</td>
                  <td>{fmtMoney(r.amount)}</td>
                  <td>{fmtMoney(r.paid_amount)}</td>
                  <td className="text-xs text-[var(--fg-muted)]">{String(r.expense_date || '').slice(0, 10)}</td>
                  <td><span className="panel-badge capitalize">{labelize(r.status)}</span></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
