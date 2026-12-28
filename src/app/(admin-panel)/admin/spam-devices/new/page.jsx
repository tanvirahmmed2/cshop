import Link from 'next/link';
import SpamDevicesForm from '@/components/admin/panel/forms/SpamDevices';

export default function NewSpamDevicesPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Block Device / IP</h1>
        <Link href="/admin/spam-devices" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6">
        <SpamDevicesForm />
      </div>
    </div>
  );
}

