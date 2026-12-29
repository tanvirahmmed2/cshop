'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminEquityPage() {
  const [tab, setTab] = useState('snapshots');
  const [data, setData] = useState({ balances: [], snapshots: [], shareholders: [], shares: [], investments: [], withdrawals: [], profits: [], losses: [] });
  const [form, setForm] = useState<Record<string, any>>({});
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/equity');
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.ok) setData(json.data);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function submit(action, payload) {
    setError(''); setNotice('');
    const res = await fetch('/api/admin/equity', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...payload }) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Action failed.'); return; }
    setNotice(json.message || 'Saved.');
    setForm({});
    load();
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Shares, Equity & Balance Snapshots</h1>
          <p className="text-sm text-[var(--fg-muted)]">Manage shareholders, shares, investments, withdrawals, profits, losses, and balance snapshots.</p>
        </div>
        <button type="button" onClick={() => submit('snapshot', { notes: 'Manual snapshot' })} className="magic-btn-primary cursor-pointer">
          Capture Balance Snapshot
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {data.balances.map((b) => (
          <div key={b.id} className="magic-card p-4">
            <p className="text-xs uppercase text-[var(--fg-subtle)]">{b.account_type}</p>
            <p className="font-semibold text-sm">{b.name}</p>
            <p className="text-2xl font-bold text-[var(--primary)] mt-1">৳{Number(b.current_balance).toFixed(2)}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {['snapshots', 'shareholders', 'shares', 'investments', 'withdrawals', 'profits', 'losses'].map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`cursor-pointer capitalize ${tab === t ? 'magic-btn-primary' : 'magic-btn-secondary'}`}>{t}</button>
        ))}
      </div>

      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</div> : null}

      {tab === 'shareholders' ? (
        <form onSubmit={(e) => { e.preventDefault(); submit('shareholder', form); }} className="magic-card p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
          <input required placeholder="Full Name *" value={form.full_name || ''} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input-style min-w-0" />
          <input placeholder="Phone" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-style min-w-0" />
          <input type="number" step="0.01" placeholder="Ownership %" value={form.ownership_percentage || ''} onChange={(e) => setForm({ ...form, ownership_percentage: e.target.value })} className="input-style min-w-0" />
          <button type="submit" className="magic-btn-primary cursor-pointer">Add Shareholder</button>
        </form>
      ) : null}

      {tab === 'shares' ? (
        <form onSubmit={(e) => { e.preventDefault(); submit('share', form); }} className="magic-card p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
          <select required value={form.shareholder_id || ''} onChange={(e) => setForm({ ...form, shareholder_id: e.target.value })} className="input-style min-w-0">
            <option value="">Shareholder *</option>
            {data.shareholders.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
          <input required type="number" step="0.01" placeholder="Quantity *" value={form.quantity || ''} onChange={(e) => setForm({ ...form, quantity: e.target.value })} className="input-style min-w-0" />
          <input required type="number" step="0.01" placeholder="Unit Price *" value={form.unit_price || ''} onChange={(e) => setForm({ ...form, unit_price: e.target.value })} className="input-style min-w-0" />
          <button type="submit" className="magic-btn-primary cursor-pointer">Issue Shares</button>
        </form>
      ) : null}

      {tab === 'investments' ? (
        <form onSubmit={(e) => { e.preventDefault(); submit('investment', form); }} className="magic-card p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
          <select value={form.shareholder_id || ''} onChange={(e) => setForm({ ...form, shareholder_id: e.target.value })} className="input-style min-w-0">
            <option value="">Shareholder (optional)</option>
            {data.shareholders.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
          <input required placeholder="Title *" value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-style min-w-0" />
          <input required type="number" step="0.01" placeholder="Amount *" value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input-style min-w-0" />
          <button type="submit" className="magic-btn-primary cursor-pointer">Record Investment</button>
        </form>
      ) : null}

      {tab === 'withdrawals' ? (
        <form onSubmit={(e) => { e.preventDefault(); submit('withdrawal', form); }} className="magic-card p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
          <select value={form.shareholder_id || ''} onChange={(e) => setForm({ ...form, shareholder_id: e.target.value })} className="input-style min-w-0">
            <option value="">Shareholder (optional)</option>
            {data.shareholders.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
          </select>
          <input placeholder="Reason" value={form.reason || ''} onChange={(e) => setForm({ ...form, reason: e.target.value })} className="input-style min-w-0" />
          <input required type="number" step="0.01" placeholder="Amount *" value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input-style min-w-0" />
          <button type="submit" className="magic-btn-primary cursor-pointer">Record Withdrawal</button>
        </form>
      ) : null}

      {tab === 'profits' ? (
        <form onSubmit={(e) => { e.preventDefault(); submit('profit', form); }} className="magic-card p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
          <input required type="number" step="0.01" placeholder="Total Revenue *" value={form.total_revenue || ''} onChange={(e) => setForm({ ...form, total_revenue: e.target.value })} className="input-style min-w-0" />
          <input required type="number" step="0.01" placeholder="COGS *" value={form.total_cost_of_goods || ''} onChange={(e) => setForm({ ...form, total_cost_of_goods: e.target.value })} className="input-style min-w-0" />
          <input type="number" step="0.01" placeholder="Expenses" value={form.total_expenses || ''} onChange={(e) => setForm({ ...form, total_expenses: e.target.value })} className="input-style min-w-0" />
          <button type="submit" className="magic-btn-primary cursor-pointer">Record Profit</button>
        </form>
      ) : null}

      {tab === 'losses' ? (
        <form onSubmit={(e) => { e.preventDefault(); submit('loss', form); }} className="magic-card p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
          <input required placeholder="Title *" value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-style min-w-0" />
          <select value={form.loss_category || 'operational'} onChange={(e) => setForm({ ...form, loss_category: e.target.value })} className="input-style min-w-0">
            <option value="operational">operational</option>
            <option value="damaged_stock">damaged_stock</option>
            <option value="expired_stock">expired_stock</option>
            <option value="theft_shrinkage">theft_shrinkage</option>
            <option value="bad_debt">bad_debt</option>
          </select>
          <input required type="number" step="0.01" placeholder="Amount *" value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input-style min-w-0" />
          <button type="submit" className="magic-btn-primary cursor-pointer">Record Loss</button>
        </form>
      ) : null}

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto p-4">
          {tab === 'snapshots' ? (
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-[var(--border)] text-xs uppercase text-[var(--fg-muted)]"><th className="py-2 pr-4">Code</th><th className="py-2 pr-4">Type</th><th className="py-2 pr-4">Account</th><th className="py-2 pr-4">Balance</th><th className="py-2">Captured</th></tr></thead>
              <tbody className="divide-y divide-[var(--border)]">{data.snapshots.map((s) => (<tr key={s.id}><td className="py-2 pr-4 font-mono text-xs">{s.snapshot_code}</td><td className="py-2 pr-4 capitalize">{s.snapshot_type}</td><td className="py-2 pr-4">{s.account_name}</td><td className="py-2 pr-4 font-medium">৳{Number(s.balance_amount).toFixed(2)}</td><td className="py-2 text-xs text-[var(--fg-muted)]">{new Date(s.captured_at).toLocaleString()}</td></tr>))}</tbody>
            </table>
          ) : (
            <pre className="text-xs overflow-auto max-h-96">{JSON.stringify(data[tab] || [], null, 2)}</pre>
          )}
        </div>
      </div>
    </div>
  );
}
