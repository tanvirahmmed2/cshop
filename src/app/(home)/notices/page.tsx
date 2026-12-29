'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function HomeNoticesPage() {
  const [notices, setNotices] = useState([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/home/notices${filter ? `?type=${encodeURIComponent(filter)}` : ''}`)
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        if (json?.ok) setNotices(json.data || []);
        else setError(json?.error || 'Could not load notices.');
      })
      .catch(() => active && setError('Network error while loading notices.'))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [filter]);

  const types = ['', 'general', 'announcement', 'offer', 'maintenance', 'holiday', 'policy'];

  return (
    <div className="w-full px-4 sm:px-6 lg:px-10 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <h1 className="text-3xl font-bold text-[var(--fg)]">Notices & Announcements</h1>
          <p className="text-sm text-[var(--fg-muted)] mt-1">
            Official updates, offers, holidays, and policy announcements from Monihari.
          </p>
        </div>
        <Link href="/" className="magic-btn-secondary shrink-0">Back to Home</Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {types.map((t) => (
          <button
            key={t || 'all'}
            type="button"
            onClick={() => setFilter(t)}
            className={`cursor-pointer capitalize ${filter === t ? 'magic-btn-primary' : 'magic-btn-secondary'}`}
          >
            {t || 'All'}
          </button>
        ))}
      </div>

      {error ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="py-16 flex justify-center"><span className="loader loader-md" /></div>
      ) : notices.length === 0 ? (
        <div className="magic-card p-10 text-center text-[var(--fg-muted)]">
          No published notices right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 w-full">
          {notices.map((n) => (
            <article key={n.id} className="magic-card p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className={`magic-pill capitalize ${n.is_pinned ? 'magic-pill-primary' : 'magic-pill-secondary'}`}>
                  {n.is_pinned ? 'Pinned • ' : ''}{n.notice_type}
                </span>
                <span className="text-xs text-[var(--fg-subtle)]">
                  {new Date(n.starts_at).toLocaleDateString()}
                </span>
              </div>
              <h2 className="text-lg font-semibold text-[var(--fg)]">{n.title}</h2>
              <p className="text-sm text-[var(--fg-muted)] whitespace-pre-line flex-1">{n.content}</p>
              {n.expires_at ? (
                <p className="text-[11px] text-[var(--fg-subtle)] border-t border-[var(--border)] pt-2">
                  Valid until {new Date(n.expires_at).toLocaleDateString()}
                </p>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
