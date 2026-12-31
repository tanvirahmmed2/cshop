'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminManagerActivityLogsPage() {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    fetch('/api/admin/managers/activity-logs').then((r) => r.json()).then((j) => { if (j?.ok) setRows(j.data || []); });
  }, []);
  return (
    <div className="space-y-5 w-full">
      <div className="flex justify-between items-center"><h1 className="panel-title">Manager Activity Logs</h1><Link href="/admin/managers" className="magic-btn-secondary">Back to Managers</Link></div>
      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]"><tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Manager</th><th className="px-4 py-3">Branch</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">IP</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{rows.map((r) => (<tr key={r.id}><td className="px-4 py-2.5 text-xs text-[var(--fg-muted)]">{new Date(r.created_at).toLocaleString()}</td><td className="px-4 py-2.5 font-medium">{r.actor_name || '—'}</td><td className="px-4 py-2.5 text-xs">{r.branch_name || '—'}</td><td className="px-4 py-2.5 font-mono text-xs">{r.module} · {r.action}</td><td className="px-4 py-2.5 font-mono text-xs">{r.ip_address || '—'}</td></tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
