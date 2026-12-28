'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

export default function Page() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/manager/expenses/salary-payment?page=${page}&limit=20&search=${encodeURIComponent(search)}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setTotalPages(json.meta?.totalPages || 1);
      } else {
        setRows([]);
        setError(json.error || 'Could not load records.');
      }
    } catch {
      setError('Network error while loading data.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Salary Payment</h1>
          <p className="text-sm text-[var(--fg-muted)]">Manage salary payment records.</p>
        </div>
        <Link href="/manager/expenses/salary-payment/new" className="magic-btn-primary">+ Add New</Link>
      </div>

      {error ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
      ) : null}

      <div className="magic-card overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] p-4">
          <input
            type="search"
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
            placeholder="Search salary payment..."
            className="input-style sm:max-w-xs"
          />
          <button type="button" onClick={load} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
            Refresh
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs uppercase tracking-wide text-[var(--fg-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Ref #</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Group</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Title</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Amount</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center"><span className="loader loader-sm" /></td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-[var(--fg-muted)]">No records found.</td></tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={row.id || idx} className="hover:bg-[var(--surface-hover)]/60">
                    <td className="px-4 py-3">{row.expense_number ?? '—'}</td>
                    <td className="px-4 py-3">{row.expense_group ?? '—'}</td>
                    <td className="px-4 py-3">{row.title ?? '—'}</td>
                    <td className="px-4 py-3">৳{Number(row.amount || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-[var(--fg-muted)]">{row.expense_date ? new Date(row.expense_date).toLocaleDateString() : '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-3 text-xs text-[var(--fg-muted)]">
            <span>Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="magic-btn-secondary py-1 px-3 text-xs disabled:opacity-40 cursor-pointer">Prev</button>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="magic-btn-secondary py-1 px-3 text-xs disabled:opacity-40 cursor-pointer">Next</button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

