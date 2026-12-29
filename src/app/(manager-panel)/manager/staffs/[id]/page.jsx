'use client';
import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
function ManagerStaffInner({ params }) {
    const { id } = use(params);
    const [item, setItem] = useState(null);
    const [error, setError] = useState('');
    useEffect(() => {
        fetch(`/api/manager/staffs/${id}`).then((r) => r.json()).then((j) => {
            if (j?.ok)
                setItem(j.data);
            else
                setError(j?.error || 'Staff member not found.');
        }).catch(() => setError('Failed to load staff member.'));
    }, [id]);
    if (error)
        return <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!item)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-[var(--fg)]">{item.full_name}</h1><p className="text-sm text-[var(--fg-muted)]">{item.email} · {item.role_name} · {item.branch_name}</p></div>
        <Link href="/manager/staffs" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
        <div><span className="text-xs text-[var(--fg-subtle)] block">Phone</span>{item.phone || '—'}</div>
        <div><span className="text-xs text-[var(--fg-subtle)] block">Designation</span>{item.designation || '—'}</div>
        <div><span className="text-xs text-[var(--fg-subtle)] block">Shift</span>{item.shift || '—'}</div>
        <div><span className="text-xs text-[var(--fg-subtle)] block">Salary</span>৳{Number(item.salary || 0).toFixed(2)}</div>
        <div><span className="text-xs text-[var(--fg-subtle)] block">Status</span>{item.status}</div>
        <div><span className="text-xs text-[var(--fg-subtle)] block">Last Login</span>{item.last_login_at ? new Date(item.last_login_at).toLocaleString() : 'Never'}</div>
      </div>
    </div>);
}
export default function ManagerStaffDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><ManagerStaffInner params={params}/></Suspense>;
}
