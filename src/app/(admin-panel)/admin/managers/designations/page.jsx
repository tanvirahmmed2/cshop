'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminManagerDesignationsPage() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ name: '', department: '', base_salary: 0 });
  const load = useCallback(async () => {
    const res = await fetch('/api/admin/managers/designations');
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.ok) setRows(json.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  async function onSubmit(e) {
    e.preventDefault();
    const res = await fetch('/api/admin/managers/designations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (res.ok) { setForm({ name: '', department: '', base_salary: 0 }); load(); }
  }
  return (
    <div className="space-y-5 w-full">
      <div className="flex justify-between items-center"><h1 className="text-2xl font-semibold">Manager Designations</h1><Link href="/admin/managers" className="magic-btn-secondary">Back to Managers</Link></div>
      <form onSubmit={onSubmit} className="magic-card p-5 grid grid-cols-1 md:grid-cols-4 gap-3">
        <input required placeholder="Designation Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-style min-w-0" />
        <input placeholder="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="input-style min-w-0" />
        <input type="number" step="0.01" placeholder="Base Salary" value={form.base_salary} onChange={(e) => setForm({ ...form, base_salary: Number(e.target.value) })} className="input-style min-w-0" />
        <button type="submit" className="magic-btn-primary cursor-pointer">Create Designation</button>
      </form>
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]"><tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Department</th><th className="px-4 py-3">Base Salary</th><th className="px-4 py-3 text-right">Action</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{rows.map((r) => (<tr key={r.id}><td className="px-4 py-2.5 font-medium">{r.name}</td><td className="px-4 py-2.5 text-xs">{r.department || '—'}</td><td className="px-4 py-2.5">৳{Number(r.base_salary || 0).toFixed(2)}</td><td className="px-4 py-2.5 text-right"><button type="button" onClick={async () => { await fetch(`/api/admin/managers/designations?id=${r.id}`, { method: 'DELETE' }); load(); }} className="text-xs text-rose-700 cursor-pointer">Delete</button></td></tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
