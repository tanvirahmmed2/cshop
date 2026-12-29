'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminManagersPage() {
  const [rows, setRows] = useState([]);
  const [branches, setBranches] = useState([]);
  const [roles, setRoles] = useState([]);
  const [form, setForm] = useState({ branch_id: '', role_id: '', full_name: '', email: '', phone: '', password: '', designation: '', salary: 0 });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/managers');
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.ok) {
      setRows(json.data || []);
      setBranches(json.meta?.branches || []);
      setRoles(json.meta?.roles || []);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    setError(''); setNotice('');
    const res = await fetch('/api/admin/managers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Could not create manager.'); return; }
    setNotice('Manager created.');
    setForm({ branch_id: '', role_id: '', full_name: '', email: '', phone: '', password: '', designation: '', salary: 0 });
    load();
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Managers</h1>
          <p className="text-sm text-[var(--fg-muted)]">Branch assignment is mandatory for every manager.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/managers/payroll" className="magic-btn-secondary">Payroll</Link>
          <Link href="/admin/managers/designations" className="magic-btn-secondary">Designations</Link>
          <Link href="/admin/managers/permissions" className="magic-btn-secondary">Permissions</Link>
          <Link href="/admin/managers/activity-logs" className="magic-btn-secondary">Activity Logs</Link>
        </div>
      </div>

      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</div> : null}

      <form onSubmit={onSubmit} className="magic-card p-5 space-y-3">
        <h2 className="font-semibold">Create Manager</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <select required value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })} className="input-style min-w-0">
            <option value="">Assign Branch *</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select required value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value })} className="input-style min-w-0">
            <option value="">Select Role *</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <input required placeholder="Full Name *" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input-style min-w-0" />
          <input required type="email" placeholder="Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-style min-w-0" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-style min-w-0" />
          <input required type="password" placeholder="Password *" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input-style min-w-0" />
          <input placeholder="Designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="input-style min-w-0" />
          <input type="number" step="0.01" placeholder="Salary" value={form.salary} onChange={(e) => setForm({ ...form, salary: Number(e.target.value) })} className="input-style min-w-0" />
        </div>
        <button type="submit" className="magic-btn-primary cursor-pointer">Create Manager</button>
      </form>

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">Manager</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Salary</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {rows.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3 font-medium">{m.full_name}<p className="text-xs text-[var(--fg-subtle)]">{m.email}</p></td>
                  <td className="px-4 py-3">{m.branch_name || '—'}</td>
                  <td className="px-4 py-3">{m.role_name || '—'}</td>
                  <td className="px-4 py-3">৳{Number(m.salary || 0).toFixed(2)}</td>
                  <td className="px-4 py-3"><span className="magic-pill magic-pill-secondary capitalize">{m.status}</span></td>
                  <td className="px-4 py-3 text-right"><button type="button" onClick={async () => { await fetch(`/api/admin/managers?id=${m.id}`, { method: 'DELETE' }); load(); }} className="text-xs text-rose-700 cursor-pointer">Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
