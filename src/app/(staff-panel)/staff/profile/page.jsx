'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function StaffProfilePage() {
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', branch_name: '', role_name: '', designation: '' });
  const [perms, setPerms] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/staff/profile').then((r) => r.json()).then((j) => {
      if (j?.ok && j.data) {
        setForm({ full_name: j.data.full_name || '', email: j.data.email || '', phone: j.data.phone || '', branch_name: j.data.branch_name || '', role_name: j.data.role_name || '', designation: j.data.designation || '' });
        setPerms(j.meta?.permissions || []);
      }
    });
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    setNotice(''); setError('');
    const r = await fetch('/api/staff/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ full_name: form.full_name, phone: form.phone }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { setError(j.error || 'Update failed.'); return; }
    setNotice('Profile updated.');
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="panel-title">My Profile</h1>
          <p className="text-sm text-[var(--fg-muted)]">Branch: <strong>{form.branch_name || 'Unassigned'}</strong> · Role: {form.role_name || 'Staff'}</p>
        </div>
        <Link href="/staff/profile/security" className="magic-btn-secondary">Security & Password</Link>
      </div>
      {error ? <div className="rounded-md border border-[var(--border)] px-4 py-2 text-sm text-rose-700 dark:text-rose-300">{error}</div> : null}
      {notice ? <div className="rounded-md border border-[var(--border)] px-4 py-2 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div> : null}
      <form onSubmit={onSubmit} className="magic-card p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Full Name" className="input-style min-w-0" />
        <input disabled value={form.email} className="input-style min-w-0 opacity-70" />
        <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" className="input-style min-w-0" />
        <div className="md:col-span-3"><button type="submit" className="magic-btn-primary cursor-pointer">Save Profile</button></div>
      </form>
      <div className="magic-card p-5 space-y-2">
        <h2 className="font-medium text-sm">Assigned Permissions</h2>
        <div className="flex flex-wrap gap-2">
          {perms.length === 0 ? <span className="text-xs text-[var(--fg-muted)]">No permissions assigned.</span> : perms.map((p) => <span key={p} className="font-mono">{p}</span>)}
        </div>
      </div>
    </div>
  );
}
