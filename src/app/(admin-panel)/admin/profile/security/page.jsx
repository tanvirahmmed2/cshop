'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function AdminProfileSecurityPage() {
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    setNotice(''); setError('');
    if (form.new_password !== form.confirm_password) { setError('Passwords do not match.'); return; }
    const res = await fetch('/api/admin/profile/security', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ current_password: form.current_password, new_password: form.new_password }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Could not update password.'); return; }
    setNotice('Password changed successfully.');
    setForm({ current_password: '', new_password: '', confirm_password: '' });
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Security & Password</h1>
        <Link href="/admin/profile" className="magic-btn-secondary">Back to Profile</Link>
      </div>
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</div> : null}
      <form onSubmit={onSubmit} className="magic-card p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <input required type="password" placeholder="Current Password" value={form.current_password} onChange={(e) => setForm({ ...form, current_password: e.target.value })} className="input-style min-w-0" />
        <input required type="password" placeholder="New Password" value={form.new_password} onChange={(e) => setForm({ ...form, new_password: e.target.value })} className="input-style min-w-0" />
        <input required type="password" placeholder="Confirm New Password" value={form.confirm_password} onChange={(e) => setForm({ ...form, confirm_password: e.target.value })} className="input-style min-w-0" />
        <div className="md:col-span-3"><button type="submit" className="magic-btn-primary cursor-pointer">Update Password</button></div>
      </form>
    </div>
  );
}
