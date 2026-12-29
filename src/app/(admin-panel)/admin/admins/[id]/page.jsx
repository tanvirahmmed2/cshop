'use client';
import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
function AdminDetailInner({ params }) {
    const { id } = use(params);
    const router = useRouter();
    const [admin, setAdmin] = useState(null);
    const [roles, setRoles] = useState([]);
    const [permissions, setPermissions] = useState([]);
    const [form, setForm] = useState({ full_name: '', email: '', phone: '', designation: '', employee_code: '', role_id: '', status: 'active', is_active: true, is_super_admin: false, password: '', permission_ids: [] });
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const load = useCallback(async () => {
        const res = await fetch(`/api/admin/admins/${id}`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Admin not found.');
            return;
        }
        const d = json.data;
        setAdmin(d);
        setRoles(json.meta?.roles || []);
        setPermissions(json.meta?.permissions || []);
        setForm({
            full_name: d.full_name || '', email: d.email || '', phone: d.phone || '',
            designation: d.designation || '', employee_code: d.employee_code || '',
            role_id: d.role_id || '', status: d.status || 'active',
            is_active: Boolean(d.is_active), is_super_admin: Boolean(d.is_super_admin),
            password: '', permission_ids: d.permission_ids || [],
        });
    }, [id]);
    useEffect(() => { load(); }, [load]);
    function togglePerm(pid) {
        setForm((prev) => ({
            ...prev,
            permission_ids: prev.permission_ids.includes(pid) ? prev.permission_ids.filter((x) => x !== pid) : [...prev.permission_ids, pid],
        }));
    }
    async function onSave(e) {
        e.preventDefault();
        setSaving(true);
        setNotice('');
        setError('');
        try {
            const res = await fetch(`/api/admin/admins/${id}`, {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok) {
                setError(json.error || 'Update failed.');
                return;
            }
            setNotice('Admin updated successfully.');
            setForm((p) => ({ ...p, password: '' }));
            load();
        }
        finally {
            setSaving(false);
        }
    }
    async function onDelete() {
        setError('');
        const res = await fetch(`/api/admin/admins/${id}`, { method: 'DELETE' });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Delete failed.');
            return;
        }
        router.push('/admin/admins');
    }
    if (error && !admin)
        return <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!admin)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">{admin.full_name}</h1>
          <p className="text-sm text-[var(--fg-muted)]">{admin.email} · {admin.role_name || 'Admin'}</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/admins" className="magic-btn-secondary">Back</Link>
          <button type="button" onClick={onDelete} className="magic-btn-secondary text-rose-600 cursor-pointer">Delete</button>
        </div>
      </div>
      {notice ? <div className="rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2 text-sm text-emerald-800 dark:text-emerald-200">{notice}</div> : null}
      {error ? <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-2 text-sm text-rose-800 dark:text-rose-200">{error}</div> : null}

      <form onSubmit={onSave} className="magic-card p-6 space-y-4 w-full">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium mb-1">Full Name</label><input className="input-style min-w-0" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required/></div>
          <div><label className="block text-xs font-medium mb-1">Email</label><input type="email" className="input-style min-w-0" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required/></div>
          <div><label className="block text-xs font-medium mb-1">Phone</label><input className="input-style min-w-0" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}/></div>
          <div><label className="block text-xs font-medium mb-1">Designation</label><input className="input-style min-w-0" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })}/></div>
          <div><label className="block text-xs font-medium mb-1">Employee Code</label><input className="input-style min-w-0" value={form.employee_code} onChange={(e) => setForm({ ...form, employee_code: e.target.value })}/></div>
          <div><label className="block text-xs font-medium mb-1">Role</label><select className="input-style min-w-0" value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value })}>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
          <div><label className="block text-xs font-medium mb-1">Status</label><select className="input-style min-w-0" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="active">active</option><option value="inactive">inactive</option><option value="suspended">suspended</option><option value="terminated">terminated</option></select></div>
          <div><label className="block text-xs font-medium mb-1">New Password (optional)</label><input type="password" className="input-style min-w-0" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Leave blank to keep current"/></div>
        </div>
        <div className="flex flex-wrap gap-6 pt-1 text-sm">
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })}/> Active</label>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_super_admin} onChange={(e) => setForm({ ...form, is_super_admin: e.target.checked })}/> Super Admin</label>
        </div>
        {permissions.length > 0 ? (<div className="pt-2 border-t border-[var(--border)]">
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--fg-muted)] mb-2">Direct Permission Overrides (Allow)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-72 overflow-y-auto pr-1">
              {permissions.map((p) => (<label key={p.id} className="flex items-center gap-2 text-xs rounded border border-[var(--border)] px-2.5 py-2 cursor-pointer">
                  <input type="checkbox" checked={form.permission_ids.includes(p.id)} onChange={() => togglePerm(p.id)}/>
                  <span className="truncate">{p.code}</span>
                </label>))}
            </div>
          </div>) : null}
        <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer">{saving ? 'Saving...' : 'Save Changes'}</button>
      </form>
    </div>);
}
export default function AdminDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><AdminDetailInner params={params}/></Suspense>;
}
