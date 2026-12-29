'use client';

import { useCallback, useEffect, useState } from 'react';

export default function ManagerStaffsPage() {
  const [rows, setRows] = useState([]);
  const [roles, setRoles] = useState([]);
  const [form, setForm] = useState({ role_id: '', full_name: '', email: '', phone: '', password: '', designation: '', salary: 0 });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const r = await fetch('/api/manager/staffs');
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) { setRows(j.data || []); setRoles(j.meta?.roles || []); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    setError(''); setNotice('');
    const r = await fetch('/api/manager/staffs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { setError(j.error || 'Could not create staff.'); return; }
    setNotice('Staff member created in your branch.');
    setForm({ role_id: '', full_name: '', email: '', phone: '', password: '', designation: '', salary: 0 });
    load();
  }

  return (
    <div className="space-y-5 w-full">
      <h1 className="text-2xl font-semibold">Branch Staff</h1>
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</div> : null}
      <form onSubmit={onSubmit} className="magic-card p-5 grid grid-cols-1 md:grid-cols-4 gap-3">
        <select required value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value })} className="input-style min-w-0"><option value="">Role *</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
        <input required placeholder="Full Name *" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input-style min-w-0" />
        <input required type="email" placeholder="Email *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-style min-w-0" />
        <input required type="password" placeholder="Password *" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input-style min-w-0" />
        <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-style min-w-0" />
        <input placeholder="Designation" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="input-style min-w-0" />
        <input type="number" step="0.01" placeholder="Salary" value={form.salary} onChange={(e) => setForm({ ...form, salary: Number(e.target.value) })} className="input-style min-w-0" />
        <button type="submit" className="magic-btn-primary cursor-pointer">Add Staff</button>
      </form>
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]"><tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Salary</th><th className="px-4 py-3">Status</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{rows.map((s) => (<tr key={s.id}><td className="px-4 py-2.5 font-medium">{s.full_name}</td><td className="px-4 py-2.5 text-xs">{s.email}</td><td className="px-4 py-2.5 text-xs">{s.role_name}</td><td className="px-4 py-2.5">৳{Number(s.salary || 0).toFixed(2)}</td><td className="px-4 py-2.5 capitalize text-xs">{s.status}</td></tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
