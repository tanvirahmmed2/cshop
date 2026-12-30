'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

const EMPTY_FORM = {
  shareholder_id: '',
  percentage: '',
  issued_date: '',
  maturity_date: '',
  notes: '',
};

const fmtDate = (v) => (v ? String(v).slice(0, 10) : '—');

export default function AdminSharesPage() {
  const [rows, setRows] = useState([]);
  const [shareholders, setShareholders] = useState([]);
  const [summary, setSummary] = useState({ total_entries: 0, total_percentage: 0, remaining_percentage: 100 });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      const res = await fetch(`/api/admin/shares?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setShareholders(Array.isArray(json.meta?.shareholders) ? json.meta.shareholders : []);
        if (json.meta?.summary) setSummary(json.meta.summary);
      } else {
        toast.error(json.error || 'Could not load shares.');
      }
    } catch {
      toast.error('Network error while loading shares.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => { if (active) load(); }, 0);
    return () => { active = false; clearTimeout(t); };
  }, [load]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  }

  function openEdit(row) {
    setEditingId(row.id);
    setForm({
      shareholder_id: row.shareholder_id || '',
      percentage: row.percentage ?? '',
      issued_date: row.issued_date ? String(row.issued_date).slice(0, 10) : '',
      maturity_date: row.maturity_date ? String(row.maturity_date).slice(0, 10) : '',
      notes: row.notes || '',
    });
    setFormOpen(true);
  }

  function closeForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormOpen(false);
  }

  const reqPct = Number(form.percentage || 0);
  const remainingPct = Number(summary.remaining_percentage ?? 100);
  const editingRow = editingId ? rows.find((r) => r.id === editingId) : null;
  const maxAllowed = editingRow ? Number((remainingPct + Number(editingRow.percentage || 0)).toFixed(4)) : remainingPct;
  const pctExceeded = reqPct > 0 && reqPct > maxAllowed + 0.0001;

  async function handleSubmit(e) {
    e.preventDefault();
    if (pctExceeded) {
      toast.error(`Total cannot exceed 100%. Max allowed: ${maxAllowed}%.`);
      return;
    }
    setSaving(true);
    try {
      const payload = editingId
        ? {
            id: editingId,
            percentage: Number(form.percentage || 0),
            maturity_date: form.maturity_date || null,
            notes: form.notes,
          }
        : {
            shareholder_id: form.shareholder_id,
            percentage: Number(form.percentage || 0),
            issued_date: form.issued_date || undefined,
            maturity_date: form.maturity_date || undefined,
            notes: form.notes,
          };
      const res = await fetch('/api/admin/shares', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not save share.');
        return;
      }
      toast.success(json.message || 'Share record saved.');
      closeForm();
      load();
    } catch {
      toast.error('Network error while saving share.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(row) {
    if (!window.confirm(`Delete share record ${row.share_code}?`)) return;
    try {
      const res = await fetch(`/api/admin/shares?id=${encodeURIComponent(row.id)}`, { method: 'DELETE' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not delete share.');
        return;
      }
      toast.success('Share record deleted.');
      load();
    } catch {
      toast.error('Network error while deleting share.');
    }
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Shares</h1>
          <p className="panel-subtitle">Assign and manage shareholder ownership percentages (total capped at 100%).</p>
        </div>
        <button type="button" onClick={formOpen && !editingId ? closeForm : openCreate} className="magic-btn-primary cursor-pointer">
          {formOpen && !editingId ? 'Close' : '+ Issue Share'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="panel-stat">
          <p className="panel-stat-label">Total entries</p>
          <p className="panel-stat-value">{Number(summary.total_entries || 0)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Allocated share %</p>
          <p className="panel-stat-value text-[var(--primary)]">{Number(summary.total_percentage || 0).toFixed(2)}%</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Remaining allocatable %</p>
          <p className="panel-stat-value">{Number(summary.remaining_percentage ?? 100).toFixed(2)}%</p>
        </div>
      </div>

      {formOpen ? (
        <form onSubmit={handleSubmit} className="panel-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <h2 className="text-sm font-medium">{editingId ? 'Edit share entry' : 'New share entry'}</h2>
            <span className="text-xs text-[var(--fg-muted)]">Max allowed: {maxAllowed.toFixed(2)}%</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="panel-label">Shareholder *</label>
              <select required disabled={Boolean(editingId)} value={form.shareholder_id} onChange={(e) => setForm({ ...form, shareholder_id: e.target.value })} className="input-style disabled:opacity-60">
                <option value="">Select shareholder</option>
                {shareholders.map((s) => (
                  <option key={s.id} value={s.id}>{s.full_name} ({Number(s.ownership_percentage || 0).toFixed(2)}%)</option>
                ))}
              </select>
            </div>
            <div>
              <label className="panel-label">Percentage % *</label>
              <input required type="number" step="0.0001" min="0" max="100" value={form.percentage} onChange={(e) => setForm({ ...form, percentage: e.target.value })} placeholder="e.g. 25" className="input-style" />
              {pctExceeded ? (
                <p className="text-[11px] text-rose-600 mt-1">Exceeds 100% total. Max: {maxAllowed}%.</p>
              ) : null}
            </div>
            <div>
              <label className="panel-label">Issued date</label>
              <input disabled={Boolean(editingId)} type="date" value={form.issued_date} onChange={(e) => setForm({ ...form, issued_date: e.target.value })} className="input-style disabled:opacity-60" />
            </div>
            <div>
              <label className="panel-label">Maturity date</label>
              <input type="date" value={form.maturity_date} onChange={(e) => setForm({ ...form, maturity_date: e.target.value })} className="input-style" />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <label className="panel-label">Notes</label>
              <input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes" className="input-style" />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
            <button type="button" onClick={closeForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving || pctExceeded} className="magic-btn-primary cursor-pointer disabled:opacity-60">
              {saving ? 'Saving...' : editingId ? 'Update share' : 'Save share'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="panel-card !p-3 flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search code, certificate, shareholder..." className="input-style sm:max-w-xs" />
        <button type="button" onClick={load} className="magic-btn-secondary text-xs cursor-pointer">Refresh</button>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Code / Cert</th>
              <th>Shareholder</th>
              <th>Percentage</th>
              <th>Issued</th>
              <th>Maturity</th>
              <th>Notes</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="panel-empty">No share records found.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="font-medium">{r.share_code}</div>
                    <div className="text-xs text-[var(--fg-subtle)]">{r.certificate_number || '—'}</div>
                  </td>
                  <td>{r.shareholder_name || '—'}</td>
                  <td className="font-medium text-[var(--primary)]">{Number(r.percentage || 0).toFixed(2)}%</td>
                  <td className="whitespace-nowrap">{fmtDate(r.issued_date)}</td>
                  <td className="whitespace-nowrap">{fmtDate(r.maturity_date)}</td>
                  <td className="text-xs text-[var(--fg-muted)] max-w-48 truncate">{r.notes || '—'}</td>
                  <td className="whitespace-nowrap">
                    <div className="flex gap-2">
                      <button type="button" onClick={() => openEdit(r)} className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] underline cursor-pointer">Edit</button>
                      <button type="button" onClick={() => handleDelete(r)} className="text-xs text-rose-600 hover:underline cursor-pointer">Delete</button>
                    </div>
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
