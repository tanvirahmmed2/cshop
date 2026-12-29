'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function ManagerSalaryPage() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    fetch('/api/manager/profile/salary').then((r) => r.json()).then((j) => { if (j?.ok) setRows(j.data || []); });
  }, []);
  return (
    <div className="space-y-5 w-full">
      <div className="flex justify-between items-center"><h1 className="panel-title">My Salary & Payroll</h1><Link href="/manager/profile" className="magic-btn-secondary">Back</Link></div>
      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]"><tr><th className="px-4 py-3">Payroll #</th><th className="px-4 py-3">Period</th><th className="px-4 py-3">Basic</th><th className="px-4 py-3">Bonus</th><th className="px-4 py-3">Deductions</th><th className="px-4 py-3">Net</th><th className="px-4 py-3">Status</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{rows.length === 0 ? <tr><td colSpan={7} className="px-4 py-8 text-center text-[var(--fg-muted)]">No payroll records yet.</td></tr> : rows.map((r) => (<tr key={r.id}><td className="px-4 py-2.5 font-mono text-xs">{r.payroll_number}</td><td className="px-4 py-2.5 text-xs">{r.pay_year}-{String(r.pay_month).padStart(2, '0')}</td><td className="px-4 py-2.5">৳{Number(r.basic_salary).toFixed(2)}</td><td className="px-4 py-2.5">৳{Number(r.bonus).toFixed(2)}</td><td className="px-4 py-2.5">৳{Number(r.deductions).toFixed(2)}</td><td className="px-4 py-2.5 font-medium">৳{Number(r.net_salary).toFixed(2)}</td><td className="px-4 py-2.5 capitalize text-xs">{r.payment_status}</td></tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
