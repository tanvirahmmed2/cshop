'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

function UserSecurityInner() {
  const [sessions, setSessions] = useState([]);
  const [loginLogs, setLoginLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [revokingId, setRevokingId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/user/security');
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        setSessions(j.data?.sessions || []);
        setLoginLogs(j.data?.login_logs || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function revokeSession(sessionId) {
    setRevokingId(sessionId);
    try {
      const r = await fetch(`/api/user/security?session_id=${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) {
        toast.error(j.error || 'Could not revoke session.');
        return;
      }
      toast.success('Session signed out.');
      await load();
    } catch {
      toast.error('Network error.');
    } finally {
      setRevokingId('');
    }
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Security & Sessions</h1>
          <p className="panel-subtitle">Review active devices signed into your account and recent sign-in history.</p>
        </div>
        <span className="panel-badge">Active: {sessions.length}</span>
      </div>

      <div className="space-y-3">
        <h2 className="font-medium text-base">Active Sessions</h2>
        <div className="panel-table-wrap">
          <table className="panel-table">
            <thead>
              <tr>
                <th>Device / Browser</th>
                <th>OS</th>
                <th>IP Address</th>
                <th>Last Activity</th>
                <th>Expires</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="panel-empty"><span className="loader loader-sm" /></td></tr>
              ) : sessions.length === 0 ? (
                <tr><td colSpan={6} className="panel-empty">No active sessions recorded.</td></tr>
              ) : sessions.map((s) => (
                <tr key={s.id}>
                  <td className="text-xs">
                    <p className="font-medium">{s.device_name || s.device_type || 'Unknown Device'}</p>
                    <p className="text-[var(--fg-muted)]">{s.browser || 'Unknown browser'}</p>
                  </td>
                  <td className="text-xs">{s.os || '—'}</td>
                  <td className="font-mono text-xs">{s.ip_address || '—'}</td>
                  <td className="text-xs text-[var(--fg-muted)]">{s.last_activity_at ? new Date(s.last_activity_at).toLocaleString() : '—'}</td>
                  <td className="text-xs text-[var(--fg-muted)]">{new Date(s.expires_at).toLocaleDateString()}</td>
                  <td>
                    <button
                      type="button"
                      disabled={revokingId === s.id}
                      onClick={() => revokeSession(s.id)}
                      className="magic-btn-secondary !py-1 !px-2.5 text-xs cursor-pointer disabled:opacity-50"
                    >
                      {revokingId === s.id ? 'Revoking...' : 'Sign Out'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="font-medium text-base">Recent Sign-in History</h2>
        <div className="panel-table-wrap">
          <table className="panel-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Device</th>
                <th>IP Address</th>
                <th>Location</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="panel-empty"><span className="loader loader-sm" /></td></tr>
              ) : loginLogs.length === 0 ? (
                <tr><td colSpan={5} className="panel-empty">No sign-in logs yet.</td></tr>
              ) : loginLogs.map((l) => (
                <tr key={l.id}>
                  <td>
                    <span className="panel-badge capitalize">{l.status}</span>
                    {l.failure_reason ? <p className="text-xs text-[var(--fg-subtle)] mt-0.5">{l.failure_reason}</p> : null}
                  </td>
                  <td className="text-xs">
                    {[l.browser, l.os, l.device_type].filter(Boolean).join(' · ') || '—'}
                  </td>
                  <td className="font-mono text-xs">{l.ip_address || '—'}</td>
                  <td className="text-xs">{[l.city, l.country].filter(Boolean).join(', ') || '—'}</td>
                  <td className="text-xs text-[var(--fg-muted)]">{new Date(l.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function UserSecurityPage() {
  return (
    <Suspense fallback={<div className="py-12 flex justify-center"><span className="loader loader-sm" /></div>}>
      <UserSecurityInner />
    </Suspense>
  );
}
