'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function ManagerSecurityPage() {
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  async function onSubmit(e) {
    e.preventDefault();
    setNotice(''); setError('');
    if (form.new_password !== form.confirm_password) { setError('Passwords do not match.'); return; }
    const res = await fetch('/api/manager/profile/security', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ current_password: form.current_password, new_password: form.new_password }) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.ok) { setError(j.error || 'Failed.'); return; }
    setNotice('Password updated.'); setForm({ current_password: '', new_password: '', confirm_password: '' });
  }
  return (
    <div className="space-y-5 w-full">
      <div className="flex justify-between items-center"><h1 className="panel-title">Security</h1><Link href="/manager/profile" className="magic-btn-secondary">Back</Link></div>
      {error ? <div className="rounded-md border border-[var(--border)] px-4 py-2 text-sm text-rose-700 dark:text-rose-300">{error}</div> : null}
      {notice ? <div className="rounded-md border border-[var(--border)] px-4 py-2 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div> : null}
      <form onSubmit={onSubmit} className="magic-card p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <input required type="password" placeholder="Current Password" value={form.current_password} onChange={(e) => setForm({ ...form, current_password: e.target.value })} className="input-style min-w-0" />
        <input required type="password" placeholder="New Password" value={form.new_password} onChange={(e) => setForm({ ...form, new_password: e.target.value })} className="input-style min-w-0" />
        <input required type="password" placeholder="Confirm Password" value={form.confirm_password} onChange={(e) => setForm({ ...form, confirm_password: e.target.value })} className="input-style min-w-0" />
        <div className="md:col-span-3"><button type="submit" className="magic-btn-primary cursor-pointer">Update Password</button></div>
      </form>
    </div>
  );
}
