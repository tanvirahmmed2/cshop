'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminManagerPayrollPage() {
  const [rows, setRows] = useState([]);
  const [managers, setManagers] = useState([]);
  const [form, setForm] = useState({ manager_id: '', branch_id: '', pay_month: new Date().getMonth() + 1, pay_year: new Date().getFullYear(), basic_salary: 0, bonus: 0, deductions: 0, pay_now: true, payment_method: 'bank_transfer' });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/managers/payroll');
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.ok) { setRows(json.data || []); setManagers(json.meta?.managers || []); }
  }, []);

  useEffect(() => { load(); }, [load]);

  function onManagerSelect(id) {
    const m = managers.find((x) => x.id === id);
    setForm((prev) => ({ ...prev, manager_id: id, branch_id: m?.branch_id || '', basic_salary: Number(m?.salary || 0) }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setNotice(''); setError('');
    const res = await fetch('/api/admin/managers/payroll', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Could not create payroll.'); return; }
    setNotice(json.message || 'Payroll created.');
    load();
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold">Manager Payroll & Salary</h1><Link href="/admin/managers" className="magic-btn-secondary">Back to Managers</Link></div>
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</div> : null}
      <form onSubmit={onSubmit} className="magic-card p-5 grid grid-cols-1 md:grid-cols-4 gap-3">
        <select required value={form.manager_id} onChange={(e) => onManagerSelect(e.target.value)} className="input-style min-w-0 md:col-span-2"><option value="">Select Manager *</option>{managers.map((m) => <option key={m.id} value={m.id}>{m.full_name} (৳{m.salary})</option>)}</select>
        <input required type="number" min="1" max="12" value={form.pay_month} onChange={(e) => setForm({ ...form, pay_month: Number(e.target.value) })} placeholder="Month" className="input-style min-w-0" />
        <input required type="number" min="2000" value={form.pay_year} onChange={(e) => setForm({ ...form, pay_year: Number(e.target.value) })} placeholder="Year" className="input-style min-w-0" />
        <input required type="number" step="0.01" value={form.basic_salary} onChange={(e) => setForm({ ...form, basic_salary: Number(e.target.value) })} placeholder="Basic Salary" className="input-style min-w-0" />
        <input type="number" step="0.01" value={form.bonus} onChange={(e) => setForm({ ...form, bonus: Number(e.target.value) })} placeholder="Bonus" className="input-style min-w-0" />
        <input type="number" step="0.01" value={form.deductions} onChange={(e) => setForm({ ...form, deductions: Number(e.target.value) })} placeholder="Deductions" className="input-style min-w-0" />
        <button type="submit" className="magic-btn-primary cursor-pointer">Create & Pay Salary</button>
      </form>
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]"><tr><th className="px-4 py-3">Payroll #</th><th className="px-4 py-3">Manager</th><th className="px-4 py-3">Period</th><th className="px-4 py-3">Net Salary</th><th className="px-4 py-3">Status</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{rows.map((r) => (<tr key={r.id}><td className="px-4 py-2.5 font-mono text-xs">{r.payroll_number}</td><td className="px-4 py-2.5">{r.manager_name}</td><td className="px-4 py-2.5 text-xs">{r.pay_year}-{String(r.pay_month).padStart(2, '0')}</td><td className="px-4 py-2.5 font-medium">৳{Number(r.net_salary).toFixed(2)}</td><td className="px-4 py-2.5 capitalize text-xs">{r.payment_status}</td></tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
