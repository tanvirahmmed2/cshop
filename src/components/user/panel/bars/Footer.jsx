import Link from 'next/link';
import { SITE_EMAIL, SITE_NAME } from '@/lib/database/secret';

export default function UserFooter() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)] px-6 py-4 text-xs text-[var(--fg-muted)] flex flex-col sm:flex-row items-center justify-between gap-2">
      <p>© 2026 {SITE_NAME}. Support: {SITE_EMAIL}</p>
      <div className="flex items-center gap-4">
        <Link href="/help" className="hover:text-[var(--primary)]">Help</Link>
        <Link href="/privacy-policy" className="hover:text-[var(--primary)]">Privacy</Link>
        <Link href="/term-conditions" className="hover:text-[var(--primary)]">Terms</Link>
      </div>
    </footer>
  );
}
