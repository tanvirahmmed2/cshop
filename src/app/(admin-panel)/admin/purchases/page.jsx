'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from '@/components/ui/Toaster';
import { printPurchaseSlip } from '@/lib/slips/purchaseSlip';

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export default function AdminPurchasesPage() {
  const [rows, setRows] = useState([]);
  const [branches, setBranches] = useState([]);
  const [search, setSearch] = useState('');
  const [branchId, setBranchId] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [printingId, setPrintingId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) sp.set('search', search.trim());
      if (branchId) sp.set('branch_id', branchId);
      const res = await fetch(`/api/admin/purchases?${sp.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setBranches(Array.isArray(json.meta?.branches) ? json.meta.branches : []);
        setTotal(Number(json.meta?.total || 0));
        setTotalPages(Number(json.meta?.totalPages || 1));
      } else {
        toast.error(json.error || 'Could not load purchases.');
      }
    } catch {
      toast.error('Network error while loading purchases.');
    } finally {
      setLoading(false);
    }
  }, [page, search, branchId]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  async function handlePrint(id) {
    setPrintingId(id);
    try {
      const res = await fetch(`/api/admin/purchases/${id}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok && json.data) {
        printPurchaseSlip(json.data);
      } else {
        toast.error(json.error || 'Could not load purchase slip.');
      }
    } catch {
      toast.error('Network error while loading slip.');
    } finally {
      setPrintingId('');
    }
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Purchases</h1>
          <p className="panel-subtitle">View and manage supplier purchase orders ({total}).</p>
        </div>
        <Link href="/admin/purchases/new" className="magic-btn-primary">
          + New Purchase
        </Link>
      </div>

      <div className="panel-card grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
        <input
          type="search"
          value={search}
          onChange={(e) => { setPage(1); setSearch(e.target.value); }}
          placeholder="Search PO #, reference, supplier..."
          className="input-style min-w-0 md:col-span-2"
        />
        <select
          value={branchId}
          onChange={(e) => { setPage(1); setBranchId(e.target.value); }}
          className="input-style min-w-0"
        >
          <option value="">All Branches</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
          ))}
        </select>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Purchase #</th>
              <th>Branch</th>
              <th>Supplier</th>
              <th>Status</th>
              <th>Payment</th>
              <th>Total / Paid / Due</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={8} className="panel-empty">No purchases found.</td></tr>
            ) : rows.map((pu) => (
              <tr key={pu.id}>
                <td>
                  <Link href={`/admin/purchases/${pu.id}`} className="font-mono text-xs text-[var(--primary)] hover:underline">
                    {pu.purchase_number}
                  </Link>
                </td>
                <td className="text-xs">{pu.branch_name || '—'}</td>
                <td className="text-sm">{pu.supplier_name || '—'}</td>
                <td><span className="panel-badge capitalize">{pu.status_name || pu.status_code || '—'}</span></td>
                <td><span className="panel-badge capitalize">{String(pu.payment_status || '—').replace(/_/g, ' ')}</span></td>
                <td className="text-xs whitespace-nowrap">{fmtMoney(pu.total_amount)} / {fmtMoney(pu.paid_amount)} / {fmtMoney(pu.due_amount)}</td>
                <td className="text-xs text-[var(--fg-muted)] whitespace-nowrap">{pu.purchase_date ? String(pu.purchase_date).slice(0, 10) : '—'}</td>
                <td className="whitespace-nowrap">
                  <div className="flex items-center gap-1.5">
                    <Link href={`/admin/purchases/${pu.id}`} className="magic-btn-secondary !py-1 !px-2.5 text-xs">
                      View
                    </Link>
                    <button
                      type="button"
                      disabled={printingId === pu.id}
                      onClick={() => handlePrint(pu.id)}
                      className="magic-btn-secondary !py-1 !px-2.5 text-xs cursor-pointer disabled:opacity-50"
                    >
                      {printingId === pu.id ? '...' : 'Print Slip'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">
              Previous
            </button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">
              Next
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
