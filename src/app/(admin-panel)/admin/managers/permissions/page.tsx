'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminManagerPermissionsPage() {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    const res = await fetch('/api/admin/managers/permissions');
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.ok) { setRoles(json.data || []); setPermissions(json.meta?.permissions || []); }
  }, []);
  useEffect(() => { load(); }, [load]);
  async function togglePerm(role, permId) {
    const has = (role.permission_ids || []).includes(permId);
    const next = has ? role.permission_ids.filter((id) => id !== permId) : [...(role.permission_ids || []), permId];
    const res = await fetch('/api/admin/managers/permissions', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role_id: role.id, permission_ids: next }) });
    if (res.ok) { setNotice(`Updated ${role.name} permissions.`); load(); }
  }
  return (
    <div className="space-y-5 w-full">
      <div className="flex justify-between items-center"><h1 className="text-2xl font-semibold">Manager Permissions</h1><Link href="/admin/managers" className="magic-btn-secondary">Back to Managers</Link></div>
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</div> : null}
      {roles.map((r) => (
        <div key={r.id} className="magic-card p-5 space-y-3">
          <h2 className="font-semibold">{r.name}</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {permissions.map((p) => (
              <label key={p.id} className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" checked={(r.permission_ids || []).includes(p.id)} onChange={() => togglePerm(r, p.id)} />
                <span className="font-mono truncate">{p.code}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
