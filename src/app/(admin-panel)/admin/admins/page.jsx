'use client';

import { useCallback, useEffect, useState } from 'react';
import RichTextEditor from '@/components/ui/RichTextEditor';

export default function AdminAdminsPage() {
  const [tab, setTab] = useState('admins');
  const [admins, setAdmins] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [adminForm, setAdminForm] = useState({ full_name: '', email: '', phone: '', password: '', designation: '', role_id: '', is_super_admin: false });
  const [roleForm, setRoleForm] = useState({ name: '', description: '', permission_ids: [] });
  const [permForm, setPermForm] = useState({ module: '', action: '', name: '', description: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/admins?limit=100');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setAdmins(json.data || []);
        setRoles(json.meta?.roles || []);
        setPermissions(json.meta?.permissions || []);
        if (!adminForm.role_id && json.meta?.roles?.[0]?.id) {
          setAdminForm((prev) => ({ ...prev, role_id: json.meta.roles[0].id }));
        }
      } else setError(json.error || 'Could not load admins.');
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  }, [adminForm.role_id]);

  useEffect(() => { load(); }, [load]);

  async function createAdmin(e) {
    e.preventDefault();
    setError(''); setNotice('');
    const res = await fetch('/api/admin/admins', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(adminForm) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Could not create admin.'); return; }
    setNotice(`Created admin ${json.data.email}.`);
    setAdminForm({ full_name: '', email: '', phone: '', password: '', designation: '', role_id: roles[0]?.id || '', is_super_admin: false });
    load();
  }

  async function createRole(e) {
    e.preventDefault();
    setError(''); setNotice('');
    const res = await fetch('/api/admin/admins/roles', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(roleForm) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Could not create role.'); return; }
    setNotice(`Created role ${json.data.name}.`);
    setRoleForm({ name: '', description: '', permission_ids: [] });
    load();
  }

  async function createPermission(e) {
    e.preventDefault();
    setError(''); setNotice('');
    const res = await fetch('/api/admin/admins/permissions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(permForm) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Could not create permission.'); return; }
    setNotice(`Created permission ${json.data.code}.`);
    setPermForm({ module: '', action: '', name: '', description: '' });
    load();
  }

  async function updateAdminRole(id, role_id) {
    const res = await fetch(`/api/admin/admins/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role_id }) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Update failed.'); return; }
    setNotice('Admin role updated.');
    load();
  }

  async function deleteAdmin(id) {
    const res = await fetch(`/api/admin/admins?id=${id}`, { method: 'DELETE' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Delete failed.'); return; }
    setNotice('Admin deactivated.');
    load();
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="panel-title">Admins, Roles & Permissions</h1>
          <p className="text-sm text-[var(--fg-muted)]">Manage admin accounts (branch not required), custom roles, and granular permissions.</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {['admins', 'roles', 'permissions'].map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`cursor-pointer capitalize ${tab === t ? 'magic-btn-primary' : 'magic-btn-secondary'}`}>
            {t}
          </button>
        ))}
      </div>

      {error ? <div className="rounded-md border border-[var(--border)] px-4 py-2.5 text-sm text-rose-800 dark:text-rose-200">{error}</div> : null}
      {notice ? <div className="rounded-md border border-[var(--border)] px-4 py-2.5 text-sm text-emerald-800 dark:text-emerald-200">{notice}</div> : null}

      {tab === 'admins' ? (
        <div className="space-y-5">
          <form onSubmit={createAdmin} className="magic-card p-5 space-y-4">
            <h2 className="font-medium text-[var(--fg)]">Create Admin Account</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input required placeholder="Full Name *" value={adminForm.full_name} onChange={(e) => setAdminForm({ ...adminForm, full_name: e.target.value })} className="input-style min-w-0" />
              <input required type="email" placeholder="Email *" value={adminForm.email} onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })} className="input-style min-w-0" />
              <input placeholder="Phone" value={adminForm.phone} onChange={(e) => setAdminForm({ ...adminForm, phone: e.target.value })} className="input-style min-w-0" />
              <input required type="password" placeholder="Password *" value={adminForm.password} onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })} className="input-style min-w-0" />
              <input placeholder="Designation" value={adminForm.designation} onChange={(e) => setAdminForm({ ...adminForm, designation: e.target.value })} className="input-style min-w-0" />
              <select required value={adminForm.role_id} onChange={(e) => setAdminForm({ ...adminForm, role_id: e.target.value })} className="input-style min-w-0">
                <option value="">Select Role</option>
                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div className="flex items-center justify-between">
              <label className="inline-flex items-center gap-2 text-sm text-[var(--fg-muted)] cursor-pointer">
                <input type="checkbox" checked={adminForm.is_super_admin} onChange={(e) => setAdminForm({ ...adminForm, is_super_admin: e.target.checked })} />
                Super Admin (unrestricted access)
              </label>
              <button type="submit" className="magic-btn-primary cursor-pointer">Create Admin</button>
            </div>
          </form>

          <div className="magic-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="panel-table">
                <thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]">
                  <tr>
                    <th className="px-4 py-3">Admin</th>
                    <th className="px-4 py-3">Email / Phone</th>
                    <th className="px-4 py-3">Assigned Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {loading ? (
                    <tr><td colSpan={5} className="px-4 py-8 text-center"><span className="loader loader-sm" /></td></tr>
                  ) : admins.map((a) => (
                    <tr key={a.id} className="hover:bg-[var(--surface-hover)]/60">
                      <td className="px-4 py-3 font-medium">{a.full_name} {a.is_super_admin ? <span className="ml-1">Super</span> : null}<p className="text-xs text-[var(--fg-subtle)]">{a.designation || 'Admin'}</p></td>
                      <td className="px-4 py-3 text-xs">{a.email}<p className="text-[var(--fg-subtle)]">{a.phone || '—'}</p></td>
                      <td className="px-4 py-3">
                        <select value={a.role_id || ''} onChange={(e) => updateAdminRole(a.id, e.target.value)} className="input-style min-w-40 py-1.5 text-xs">
                          {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-3"><span className={`capitalize ${a.is_active ? 'panel-badge' : ''}`}>{a.status}</span></td>
                      <td className="px-4 py-3 text-right">
                        <button type="button" onClick={() => deleteAdmin(a.id)} className="text-xs text-rose-700 dark:text-rose-400 hover:underline cursor-pointer">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'roles' ? (
        <div className="space-y-5">
          <form onSubmit={createRole} className="magic-card p-5 space-y-4">
            <h2 className="font-medium text-[var(--fg)]">Create Admin Role</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="panel-label">Role Name *</label>
                <input required placeholder="Role Name *" value={roleForm.name} onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })} className="input-style min-w-0" />
              </div>
              <div className="md:col-span-2">
                <label className="panel-label">Description</label>
                <RichTextEditor value={roleForm.description} onChange={(html) => setRoleForm({ ...roleForm, description: html })} placeholder="Write role description..." minHeight={80} />
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 max-h-60 overflow-y-auto border border-[var(--border)] rounded-md p-3">
              {permissions.map((p) => {
                const checked = roleForm.permission_ids.includes(p.id);
                return (
                  <label key={p.id} className="inline-flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => setRoleForm((prev) => ({
                        ...prev,
                        permission_ids: checked ? prev.permission_ids.filter((id) => id !== p.id) : [...prev.permission_ids, p.id],
                      }))}
                    />
                    <span className="truncate font-mono">{p.code}</span>
                  </label>
                );
              })}
            </div>
            <button type="submit" className="magic-btn-primary cursor-pointer">Create Role</button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {roles.map((r) => (
              <div key={r.id} className="magic-card p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium">{r.name}</h3>
                  <span>{r.permission_ids?.length || 0} perms</span>
                </div>
                <p className="text-xs text-[var(--fg-muted)]">{r.description || '—'}</p>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {tab === 'permissions' ? (
        <div className="space-y-5">
          <form onSubmit={createPermission} className="magic-card p-5 space-y-4">
            <h2 className="font-medium text-[var(--fg)]">Create Permission</h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input required placeholder="Module (e.g. products)" value={permForm.module} onChange={(e) => setPermForm({ ...permForm, module: e.target.value })} className="input-style min-w-0" />
              <input required placeholder="Action (e.g. export)" value={permForm.action} onChange={(e) => setPermForm({ ...permForm, action: e.target.value })} className="input-style min-w-0" />
              <input required placeholder="Display Name *" value={permForm.name} onChange={(e) => setPermForm({ ...permForm, name: e.target.value })} className="input-style min-w-0" />
              <button type="submit" className="magic-btn-primary cursor-pointer">Add Permission</button>
            </div>
          </form>

          <div className="magic-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="panel-table">
                <thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Module</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Name</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {permissions.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 font-mono text-xs">{p.code}</td>
                      <td className="px-4 py-2.5 text-xs">{p.module}</td>
                      <td className="px-4 py-2.5 text-xs">{p.action}</td>
                      <td className="px-4 py-2.5">{p.name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
