'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

const EMPTY_FORM = {
  shareholder_id: '',
  branch_id: '',
  share_class: 'common',
  transaction_type: 'issuance',
  quantity: '',
  unit_price: '',
  ownership_percentage: '',
  issued_date: '',
  maturity_date: '',
  notes: '',
};

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const fmtDate = (v) => (v ? String(v).slice(0, 10) : '—');
const labelize = (v) => String(v || '—').replace(/_/g, ' ');

export default function AdminSharesPage() {
  const [rows, setRows] = useState([]);
  const [shareholders, setShareholders] = useState([]);
  const [branches, setBranches] = useState([]);
  const [summary, setSummary] = useState({ total_entries: 0, net_shares: 0, total_value: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);
      if (classFilter) qs.set('share_class', classFilter);
      const res = await fetch(`/api/admin/shares?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setShareholders(Array.isArray(json.meta?.shareholders) ? json.meta.shareholders : []);
        setBranches(Array.isArray(json.meta?.branches) ? json.meta.branches : []);
        if (json.meta?.summary) setSummary(json.meta.summary);
      } else {
        toast.error(json.error || 'Could not load shares.');
      }
    } catch {
      toast.error('Network error while loading shares.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, classFilter]);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => { if (active) load(); }, 0);
    return () => { active = false; clearTimeout(t); };
  }, [load]);

  function openCreate() {
    setForm(EMPTY_FORM);
    setFormOpen(true);
  }

  function closeForm() {
    setForm(EMPTY_FORM);
    setFormOpen(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/shares', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          branch_id: form.branch_id || null,
          quantity: Number(form.quantity),
          unit_price: Number(form.unit_price),
          ownership_percentage: Number(form.ownership_percentage || 0),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not save share.');
        return;
      }
      toast.success(json.message || 'Share record created.');
      closeForm();
      load();
    } catch {
      toast.error('Network error while saving share.');
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id, status) {
    try {
      const res = await fetch('/api/admin/shares', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not update share status.');
        return;
      }
      toast.success(`Share marked as ${status}.`);
      load();
    } catch {
      toast.error('Network error while updating share.');
    }
  }

  const previewTotal = (Number(form.quantity) || 0) * (Number(form.unit_price) || 0);

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Shares</h1>
          <p className="panel-subtitle">Issue, transfer, buy back, and track share certificates.</p>
        </div>
        <button type="button" onClick={formOpen ? closeForm : openCreate} className="magic-btn-primary cursor-pointer">
          {formOpen ? 'Close' : '+ Issue Share'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="panel-stat">
          <p className="panel-stat-label">Total entries</p>
          <p className="panel-stat-value">{Number(summary.total_entries || 0)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Net active shares</p>
          <p className="panel-stat-value">{Number(summary.net_shares || 0).toLocaleString()}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Active share value</p>
          <p className="panel-stat-value text-[var(--primary)]">{fmtMoney(summary.total_value)}</p>
        </div>
      </div>

      {formOpen ? (
        <form onSubmit={handleSubmit} className="panel-card space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <h2 className="text-sm font-medium">New share transaction</h2>
            <span className="text-xs text-[var(--fg-muted)]">Total value: {fmtMoney(previewTotal)}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="panel-label">Shareholder *</label>
              <select required value={form.shareholder_id} onChange={(e) => setForm({ ...form, shareholder_id: e.target.value })} className="input-style">
                <option value="">Select shareholder</option>
                {shareholders.map((s) => (
                  <option key={s.id} value={s.id}>{s.full_name} ({s.shareholder_code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="panel-label">Share class</label>
              <select value={form.share_class} onChange={(e) => setForm({ ...form, share_class: e.target.value })} className="input-style">
                <option value="founder">Founder</option>
                <option value="common">Common</option>
                <option value="preferred">Preferred</option>
                <option value="silent">Silent</option>
              </select>
            </div>
            <div>
              <label className="panel-label">Transaction type</label>
              <select value={form.transaction_type} onChange={(e) => setForm({ ...form, transaction_type: e.target.value })} className="input-style">
                <option value="issuance">Issuance</option>
                <option value="transfer_in">Transfer In</option>
                <option value="transfer_out">Transfer Out</option>
                <option value="buyback">Buyback</option>
                <option value="bonus">Bonus</option>
                <option value="split">Split</option>
              </select>
            </div>
            <div>
              <label className="panel-label">Branch (optional)</label>
              <select value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })} className="input-style">
                <option value="">Company-wide</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="panel-label">Quantity *</label>
              <input required type="number" step="0.0001" min="0.0001" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} placeholder="e.g. 100" className="input-style" />
            </div>
            <div>
              <label className="panel-label">Unit price (৳) *</label>
              <input required type="number" step="0.01" min="0" value={form.unit_price} onChange={(e) => setForm({ ...form, unit_price: e.target.value })} placeholder="e.g. 1000" className="input-style" />
            </div>
            <div>
              <label className="panel-label">Ownership %</label>
              <input type="number" step="0.01" min="0" max="100" value={form.ownership_percentage} onChange={(e) => setForm({ ...form, ownership_percentage: e.target.value })} placeholder="0 - 100" className="input-style" />
            </div>
            <div>
              <label className="panel-label">Issued date</label>
              <input type="date" value={form.issued_date} onChange={(e) => setForm({ ...form, issued_date: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Maturity date</label>
              <input type="date" value={form.maturity_date} onChange={(e) => setForm({ ...form, maturity_date: e.target.value })} className="input-style" />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="panel-label">Notes</label>
              <input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes or agreement reference" className="input-style" />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
            <button type="button" onClick={closeForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">
              {saving ? 'Saving...' : 'Save share'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="panel-card !p-3 flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-2 flex-1">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search code, certificate, shareholder..." className="input-style sm:max-w-xs" />
          <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="input-style sm:w-40">
            <option value="">All classes</option>
            <option value="founder">Founder</option>
            <option value="common">Common</option>
            <option value="preferred">Preferred</option>
            <option value="silent">Silent</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-style sm:w-40">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="transferred">Transferred</option>
            <option value="redeemed">Redeemed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
        <button type="button" onClick={load} className="magic-btn-secondary text-xs cursor-pointer">Refresh</button>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Code / Cert</th>
              <th>Shareholder</th>
              <th>Class</th>
              <th>Type</th>
              <th>Qty</th>
              <th>Unit Price</th>
              <th>Total Value</th>
              <th>Issued</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={10} className="panel-empty">No share records found.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="font-medium">{r.share_code}</div>
                    <div className="text-xs text-[var(--fg-subtle)]">{r.certificate_number || '—'}</div>
                  </td>
                  <td>
                    <div>{r.shareholder_name || '—'}</div>
                    {r.branch_name ? <div className="text-xs text-[var(--fg-subtle)]">{r.branch_name}</div> : null}
                  </td>
                  <td className="capitalize">{labelize(r.share_class)}</td>
                  <td className="capitalize">{labelize(r.transaction_type)}</td>
                  <td>{Number(r.quantity || 0).toLocaleString()}</td>
                  <td>{fmtMoney(r.unit_price)}</td>
                  <td className="font-medium">{fmtMoney(r.total_value)}</td>
                  <td className="whitespace-nowrap">{fmtDate(r.issued_date)}</td>
                  <td><span className="panel-badge capitalize">{labelize(r.status)}</span></td>
                  <td className="whitespace-nowrap">
                    {r.status === 'active' ? (
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => updateStatus(r.id, 'transferred')} className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] underline cursor-pointer">Transfer</button>
                        <button type="button" onClick={() => updateStatus(r.id, 'redeemed')} className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] underline cursor-pointer">Redeem</button>
                        <button type="button" onClick={() => updateStatus(r.id, 'cancelled')} className="text-xs text-rose-600 hover:underline cursor-pointer">Cancel</button>
                      </div>
                    ) : (
                      <span className="text-xs text-[var(--fg-subtle)]">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
