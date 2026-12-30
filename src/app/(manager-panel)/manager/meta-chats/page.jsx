'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function ManagerMetaChatsHubPage() {
  const [configured, setConfigured] = useState({});

  useEffect(() => {
    let active = true;
    fetch('/api/manager/meta-chats')
      .then((r) => r.json())
      .then((j) => {
        if (active && j?.ok) setConfigured(j.meta?.configured || {});
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const channels = [
    { key: 'facebook', name: 'Facebook Chats', desc: 'Branch Messenger conversations.', href: '/manager/meta-chats/facebook' },
    { key: 'instagram', name: 'Instagram Chats', desc: 'Branch Instagram DM conversations.', href: '/manager/meta-chats/instagram' },
    { key: 'whatsapp', name: 'WhatsApp Chats', desc: 'Branch WhatsApp Business messages.', href: '/manager/meta-chats/whatsapp' },
  ];

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Social Chats</h1>
          <p className="panel-subtitle">Each channel has its own separate module.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {channels.map((ch) => (
          <Link key={ch.key} href={ch.href} className="panel-card hover:border-[var(--primary)] transition-colors space-y-2 block">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium">{ch.name}</h2>
              <span className="panel-badge !text-[11px]">{configured[ch.key] ? 'Connected' : 'Token missing'}</span>
            </div>
            <p className="text-xs text-[var(--fg-muted)]">{ch.desc}</p>
            <p className="text-xs text-[var(--primary)] pt-1">Open inbox →</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
