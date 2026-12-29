'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminProfilePage() {
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', designation: '', role_name: '' });
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/admin/profile')
      .then((r) => r.json())
      .then((j) => {
        if (j?.ok && j.data) {
          setForm({
            full_name: j.data.full_name || '',
            email: j.data.email || '',
            phone: j.data.phone || '',
            designation: j.data.designation || '',
            role_name: j.data.role_name || '',
          });
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    setNotice(''); setError('');
    const res = await fetch('/api/admin/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ full_name: form.full_name, phone: form.phone, designation: form.designation }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Update failed.'); return; }
    setNotice('Profile updated.');
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">My Profile</h1>
          <p className="text-sm text-[var(--fg-muted)]">Role: {form.role_name || 'Admin'}</p>
        </div>
        <Link href="/admin/profile/security" className="magic-btn-secondary">Security & Password</Link>
      </div>
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</div> : null}
      <div className="magic-card p-6">
        {loading ? <span className="loader loader-sm" /> : (
          <form onSubmit={onSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1 text-sm"><span>Full Name</span><input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input-style min-w-0" /></label>
            <label className="space-y-1 text-sm"><span>Email (read-only)</span><input disabled value={form.email} className="input-style min-w-0 opacity-70" /></label>
            <label className="space-y-1 text-sm"><span>Phone</span><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-style min-w-0" /></label>
            <label className="space-y-1 text-sm"><span>Designation</span><input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="input-style min-w-0" /></label>
            <div className="md:col-span-2"><button type="submit" className="magic-btn-primary cursor-pointer">Save Profile</button></div>
          </form>
        )}
      </div>
    </div>
  );
}
