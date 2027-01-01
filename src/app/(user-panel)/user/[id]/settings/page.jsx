'use client';

import { useEffect, useState } from 'react';

export default function UserSettingsPage() {
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', gender: '', date_of_birth: '' });
  const [pwd, setPwd] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/user/settings').then((r) => r.json()).then((j) => {
      if (j?.ok && j.data) setForm({
        full_name: j.data.full_name || '',
        email: j.data.email || '',
        phone: j.data.phone || '',
        gender: j.data.gender || '',
        date_of_birth: j.data.date_of_birth ? String(j.data.date_of_birth).slice(0, 10) : '',
      });
    });
  }, []);

  async function saveProfile(e) {
    e.preventDefault();
    setNotice(''); setError('');
    const r = await fetch('/api/user/settings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'profile', ...form }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { setError(j.error || 'Could not save profile.'); return; }
    setNotice('Profile saved.');
  }

  async function changePassword(e) {
    e.preventDefault();
    setNotice(''); setError('');
    if (pwd.new_password !== pwd.confirm_password) { setError('Passwords do not match.'); return; }
    const r = await fetch('/api/user/settings', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'password', current_password: pwd.current_password, new_password: pwd.new_password }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { setError(j.error || 'Password update failed.'); return; }
    setNotice('Password changed successfully.'); setPwd({ current_password: '', new_password: '', confirm_password: '' });
  }

  return (
    <div className="space-y-5 w-full">
      <h1 className="panel-title">Account Settings</h1>
      {error ? <div className="rounded-md border border-[var(--border)] px-4 py-2 text-sm text-rose-700 dark:text-rose-300">{error}</div> : null}
      {notice ? <div className="rounded-md border border-[var(--border)] px-4 py-2 text-sm text-emerald-700 dark:text-emerald-300">{notice}</div> : null}

      <form onSubmit={saveProfile} className="magic-card p-6 space-y-4">
        <h2 className="font-medium">Profile Details</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input required placeholder="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input-style min-w-0" />
          <input disabled value={form.email} className="input-style min-w-0 opacity-70" />
          <input placeholder="Phone (links walk-in POS orders)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-style min-w-0" />
          <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="input-style min-w-0"><option value="">Gender</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option><option value="prefer_not_to_say">Prefer not to say</option></select>
          <input type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} className="input-style min-w-0" />
        </div>
        <button type="submit" className="magic-btn-primary cursor-pointer">Save Profile</button>
      </form>

      <form onSubmit={changePassword} className="magic-card p-6 space-y-4">
        <h2 className="font-medium">Change Password</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input required type="password" placeholder="Current Password" value={pwd.current_password} onChange={(e) => setPwd({ ...pwd, current_password: e.target.value })} className="input-style min-w-0" />
          <input required type="password" placeholder="New Password (8+ chars)" value={pwd.new_password} onChange={(e) => setPwd({ ...pwd, new_password: e.target.value })} className="input-style min-w-0" />
          <input required type="password" placeholder="Confirm New Password" value={pwd.confirm_password} onChange={(e) => setPwd({ ...pwd, confirm_password: e.target.value })} className="input-style min-w-0" />
        </div>
        <button type="submit" className="magic-btn-primary cursor-pointer">Update Password</button>
      </form>
    </div>
  );
}
