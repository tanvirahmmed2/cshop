'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminSalariesReportPage() {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  useEffect(() => {
    fetch('/api/admin/reports/salaries').then((r) => r.json()).then((j) => {
      if (j?.ok) { setRows(j.data || []); setTotal(j.meta?.total_salary || 0); }
    });
  }, []);
  return (
    <div className="space-y-5 w-full">
      <div className="flex justify-between items-center">
        <div><h1 className="text-2xl font-semibold">Salaries Report</h1><p className="text-sm text-[var(--fg-muted)]">Total Payroll: ৳{Number(total).toFixed(2)}</p></div>
        <Link href="/admin/reports" className="magic-btn-secondary">Back to Reports</Link>
      </div>
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]"><tr><th className="px-4 py-3">Payroll #</th><th className="px-4 py-3">Employee</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Branch</th><th className="px-4 py-3">Period</th><th className="px-4 py-3">Net Salary</th><th className="px-4 py-3">Status</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{rows.map((r) => (<tr key={r.id}><td className="px-4 py-2.5 font-mono text-xs">{r.payroll_number}</td><td className="px-4 py-2.5">{r.employee_name || '—'}</td><td className="px-4 py-2.5 capitalize text-xs">{r.account_type}</td><td className="px-4 py-2.5 text-xs">{r.branch_name}</td><td className="px-4 py-2.5 text-xs">{r.pay_year}-{String(r.pay_month).padStart(2, '0')}</td><td className="px-4 py-2.5 font-medium">৳{Number(r.net_salary).toFixed(2)}</td><td className="px-4 py-2.5 capitalize text-xs">{r.payment_status}</td></tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
