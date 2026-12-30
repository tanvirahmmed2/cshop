'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

export default function AdminEquityPage() {
  const [tab, setTab] = useState('shareholders');
  const [data, setData] = useState({
    balances: [],
    branch_balances: [],
    shareholders: [],
    shares: [],
    investments: [],
    withdrawals: [],
    profits: [],
    profit_allocations: [],
  });
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/equity');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok && json.data) {
        setData(json.data);
      } else {
        toast.error(json.error || 'Could not load equity data.');
      }
    } catch {
      toast.error('Network error while loading equity data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => { if (active) load(); }, 0);
    return () => { active = false; clearTimeout(t); };
  }, [load]);

  async function submit(action, payload) {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/equity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...payload }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Action failed.');
        return;
      }
      toast.success(json.message || 'Saved.');
      setForm({});
      load();
    } finally {
      setSaving(false);
    }
  }

  const centralTotal = data.balances.reduce((s, b) => s + Number(b.current_balance || 0), 0);
  const branchTotal = data.branch_balances.reduce((s, b) => s + Number(b.current_balance || 0), 0);

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Balances, Shares & Equity</h1>
          <p className="panel-subtitle">Central & branch balances, shareholders, shares, investments, withdrawals, and profits.</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-[var(--fg-subtle)]">Total cash</p>
          <p className="text-lg font-medium text-[var(--primary)]">৳{(centralTotal + branchTotal).toLocaleString()}</p>
        </div>
      </div>

      {/* Central & Branch balances */}
      <div className="space-y-3">
        <p className="panel-section-title">Central accounts</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {data.balances.map((b) => (
            <div key={b.id} className="panel-stat">
              <p className="panel-stat-label">{b.account_type} · {b.code}</p>
              <p className="text-sm font-medium mt-0.5">{b.name}</p>
              <p className="panel-stat-value text-[var(--primary)]">৳{Number(b.current_balance || 0).toLocaleString()}</p>
            </div>
          ))}
        </div>

        {data.branch_balances.length > 0 ? (
          <>
            <p className="panel-section-title pt-2">Branch balances</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {data.branch_balances.map((bb) => (
                <div key={bb.id} className="panel-stat">
                  <p className="panel-stat-label">Branch · {bb.currency}</p>
                  <p className="text-sm font-medium mt-0.5">{bb.branch_name || 'Branch'}</p>
                  <p className="panel-stat-value">৳{Number(bb.current_balance || 0).toLocaleString()}</p>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-3">
        {[
          { id: 'shareholders', label: 'Shareholders' },
          { id: 'shares', label: 'Shares' },
          { id: 'investments', label: 'Investments' },
          { id: 'withdrawals', label: 'Withdrawals' },
          { id: 'profits', label: 'Profits' },
          { id: 'profit_allocations', label: 'Allocations' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => { setTab(t.id); setForm({}); }}
            className={`cursor-pointer ${tab === t.id ? 'magic-btn-primary' : 'magic-btn-secondary'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'shareholders' ? (
        <form onSubmit={(e) => { e.preventDefault(); submit('shareholder', form); }} className="panel-card grid grid-cols-1 md:grid-cols-4 gap-3">
          <input required placeholder="Full Name *" value={form.full_name || ''} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input-style min-w-0" />
          <input placeholder="Phone" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-style min-w-0" />
          <input type="number" step="0.01" placeholder="Ownership %" value={form.ownership_percentage || ''} onChange={(e) => setForm({ ...form, ownership_percentage: e.target.value })} className="input-style min-w-0" />
          <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">Add shareholder</button>
        </form>
      ) : null}

      {tab === 'shares' ? (
        <form onSubmit={(e) => { e.preventDefault(); submit('share', form); }} className="panel-card grid grid-cols-1 md:grid-cols-4 gap-3">
          <select required value={form.shareholder_id || ''} onChange={(e) => setForm({ ...form, shareholder_id: e.target.value })} className="input-style min-w-0">
            <option value="">Shareholder *</option>
            {data.shareholders.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
          <input required type="number" step="0.01" placeholder="Quantity *" value={form.quantity || ''} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="input-style min-w-0" />
          <input required type="number" step="0.01" placeholder="Unit Price *" value={form.unit_price || ''} onChange={(e) => setForm({ ...form, unit_price: e.target.value })} className="input-style min-w-0" />
          <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">Issue shares</button>
        </form>
      ) : null}

      {tab === 'investments' ? (
        <form onSubmit={(e) => { e.preventDefault(); submit('investment', form); }} className="panel-card grid grid-cols-1 md:grid-cols-5 gap-3">
          <select value={form.shareholder_id || ''} onChange={(e) => setForm({ ...form, shareholder_id: e.target.value })} className="input-style min-w-0">
            <option value="">Shareholder (optional)</option>
            {data.shareholders.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
          <select value={form.balance_id || ''} onChange={(e) => setForm({ ...form, balance_id: e.target.value, branch_balance_id: '' })} className="input-style min-w-0">
            <option value="">Default central account</option>
            {data.balances.map((b) => <option key={b.id} value={b.id}>{b.name} (৳{Number(b.current_balance).toLocaleString()})</option>)}
          </select>
          <input required placeholder="Title *" value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-style min-w-0" />
          <input required type="number" step="0.01" placeholder="Amount *" value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input-style min-w-0" />
          <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">Record investment</button>
        </form>
      ) : null}

      {tab === 'withdrawals' ? (
        <form onSubmit={(e) => { e.preventDefault(); submit('withdrawal', form); }} className="panel-card grid grid-cols-1 md:grid-cols-5 gap-3">
          <select value={form.shareholder_id || ''} onChange={(e) => setForm({ ...form, shareholder_id: e.target.value })} className="input-style min-w-0">
            <option value="">Shareholder (optional)</option>
            {data.shareholders.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
          <select value={form.balance_id || ''} onChange={(e) => setForm({ ...form, balance_id: e.target.value, branch_balance_id: '' })} className="input-style min-w-0">
            <option value="">Default central account</option>
            {data.balances.map((b) => <option key={b.id} value={b.id}>{b.name} (৳{Number(b.current_balance).toLocaleString()})</option>)}
          </select>
          <input placeholder="Reason" value={form.reason || ''} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="input-style min-w-0" />
          <input required type="number" step="0.01" placeholder="Amount *" value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input-style min-w-0" />
          <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">Record withdrawal</button>
        </form>
      ) : null}

      {tab === 'profits' ? (
        <form onSubmit={(e) => { e.preventDefault(); submit('profit', form); }} className="panel-card grid grid-cols-1 md:grid-cols-4 gap-3">
          <input required type="number" step="0.01" placeholder="Total Revenue *" value={form.total_revenue || ''} onChange={(e) => setForm({ ...form, total_revenue: e.target.value })} className="input-style min-w-0" />
          <input required type="number" step="0.01" placeholder="COGS *" value={form.total_cost_of_goods || ''} onChange={(e) => setForm({ ...form, total_cost_of_goods: e.target.value })} className="input-style min-w-0" />
          <input type="number" step="0.01" placeholder="Expenses" value={form.total_expenses || ''} onChange={(e) => setForm({ ...form, total_expenses: e.target.value })} className="input-style min-w-0" />
          <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">Record profit</button>
        </form>
      ) : null}

      <div className="panel-table-wrap">
        {loading ? (
          <div className="panel-empty"><span className="loader loader-sm" /></div>
        ) : (
          <div className="overflow-x-auto p-4">
            <pre className="text-xs overflow-auto max-h-96">{JSON.stringify(data[tab] || [], null, 2)}</pre>
          </div>
        )}
      </div>
    </div>
  );
}
