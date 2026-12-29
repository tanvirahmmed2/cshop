'use client';
import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
function StaffDetailInner({ params }) {
    const { id } = use(params);
    const router = useRouter();
    const [item, setItem] = useState(null);
    const [branches, setBranches] = useState([]);
    const [roles, setRoles] = useState([]);
    const [form, setForm] = useState({ branch_id: '', role_id: '', full_name: '', phone: '', designation: '', salary: 0, shift: '', status: 'active', is_active: true, is_locked: false });
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const load = useCallback(async () => {
        const res = await fetch(`/api/admin/staffs/${id}`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Staff member not found.');
            return;
        }
        const d = json.data;
        setItem(d);
        setBranches(json.meta?.branches || []);
        setRoles(json.meta?.roles || []);
        setForm({ branch_id: d.branch_id || '', role_id: d.role_id || '', full_name: d.full_name || '', phone: d.phone || '', designation: d.designation || '', salary: Number(d.salary || 0), shift: d.shift || '', status: d.status || 'active', is_active: Boolean(d.is_active), is_locked: Boolean(d.is_locked) });
    }, [id]);
    useEffect(() => { load(); }, [load]);
    async function onSave(e) {
        e.preventDefault();
        setNotice('');
        setError('');
        const res = await fetch(`/api/admin/staffs/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Update failed.');
            return;
        }
        setNotice('Staff updated.');
        load();
    }
    async function onDelete() {
        await fetch(`/api/admin/staffs/${id}`, { method: 'DELETE' });
        router.push('/admin/staffs');
    }
    if (error && !item)
        return <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!item)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-[var(--fg)]">{item.full_name}</h1><p className="text-sm text-[var(--fg-muted)]">{item.email} · {item.branch_name}</p></div>
        <div className="flex gap-2"><Link href="/admin/staffs" className="magic-btn-secondary">Back</Link><button type="button" onClick={onDelete} className="magic-btn-secondary text-rose-600 cursor-pointer">Delete</button></div>
      </div>
      {notice ? <div className="rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2 text-sm text-emerald-800 dark:text-emerald-200">{notice}</div> : null}
      {error ? <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-2 text-sm text-rose-800 dark:text-rose-200">{error}</div> : null}
      <form onSubmit={onSave} className="magic-card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium mb-1">Full Name</label><input className="input-style min-w-0" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required/></div>
          <div><label className="block text-xs font-medium mb-1">Phone</label><input className="input-style min-w-0" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}/></div>
          <div><label className="block text-xs font-medium mb-1">Branch</label><select className="input-style min-w-0" value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
          <div><label className="block text-xs font-medium mb-1">Role</label><select className="input-style min-w-0" value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value })}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
          <div><label className="block text-xs font-medium mb-1">Designation</label><input className="input-style min-w-0" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })}/></div>
          <div><label className="block text-xs font-medium mb-1">Salary</label><input type="number" step="0.01" className="input-style min-w-0" value={form.salary} onChange={(e) => setForm({ ...form, salary: Number(e.target.value) })}/></div>
          <div><label className="block text-xs font-medium mb-1">Shift</label><input className="input-style min-w-0" value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value })} placeholder="morning / evening / full_time"/></div>
          <div><label className="block text-xs font-medium mb-1">Status</label><select className="input-style min-w-0" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="active">active</option><option value="inactive">inactive</option><option value="suspended">suspended</option><option value="terminated">terminated</option></select></div>
        </div>
        <div className="flex gap-6 text-sm">
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })}/> Active</label>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_locked} onChange={(e) => setForm({ ...form, is_locked: e.target.checked })}/> Locked</label>
        </div>
        <button type="submit" className="magic-btn-primary cursor-pointer">Save Changes</button>
      </form>
    </div>);
}
export default function StaffDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><StaffDetailInner params={params}/></Suspense>;
}
