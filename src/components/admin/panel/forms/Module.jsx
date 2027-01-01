'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function ModuleForm() {
  const router = useRouter();
  const [permissions, setPermissions] = useState([]);
  const [form, setForm] = useState({
    panel: 'admin',
    code: '',
    name: '',
    group_name: 'General',
    route_path: '',
    permission_id: '',
    sort_order: 50,
    is_active: true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/admin/modules?panel=admin')
      .then((r) => r.json())
      .then((j) => j?.ok && setPermissions(j.meta?.permissions || []))
      .catch(() => {});
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/admin/modules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          permission_id: form.permission_id || null,
          sort_order: Number(form.sort_order || 0),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error || 'Could not create module.');
        return;
      }
      router.push('/admin/modules');
      router.refresh();
    } catch {
      setError('Network error.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <div className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-rose-700 dark:text-rose-300">{error}</div> : null}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <select value={form.panel} onChange={(e) => setForm({ ...form, panel: e.target.value })} className="input-style">
          <option value="admin">Admin Module</option>
          <option value="manager">Manager Module</option>
          <option value="staff">Staff Module</option>
        </select>
        <input required placeholder="Module Code (e.g. admin_reports)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="input-style" />
        <input required placeholder="Module Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-style" />
        <input required placeholder="Sidebar Group (e.g. Overview)" value={form.group_name} onChange={(e) => setForm({ ...form, group_name: e.target.value })} className="input-style" />
        <input required placeholder="Route Path (e.g. /admin/custom)" value={form.route_path} onChange={(e) => setForm({ ...form, route_path: e.target.value })} className="input-style" />
        <select value={form.permission_id} onChange={(e) => setForm({ ...form, permission_id: e.target.value })} className="input-style">
          <option value="">No Permission Required</option>
          {permissions.map((p) => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
        </select>
        <input type="number" placeholder="Sort Order" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} className="input-style" />
      </div>
      <label className="flex items-center gap-2 text-sm text-[var(--fg-muted)]">
        <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
        Active
      </label>
      <button type="submit" disabled={saving} className="magic-btn-primary px-6 py-2.5 cursor-pointer disabled:opacity-60">
        {saving ? 'Saving...' : 'Create Module'}
      </button>
    </form>
  );
}
