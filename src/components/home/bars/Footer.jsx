import Link from 'next/link';
import SubscriberForm from '../forms/SubscriberForm';
import { SITE_ADDRESS, SITE_CONTACT, SITE_DESCRIPTION, SITE_EMAIL, SITE_NAME } from '@/lib/database/secret';

const Footer = () => {
  return (
    <footer className="w-full border-t border-[var(--border)] bg-[var(--surface-muted)] text-[var(--fg)] px-4 lg:px-8 py-12 mt-12">
      <div className="max-w-7xl mx-auto space-y-10">
        <SubscriberForm />

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8 text-sm">
          <div className="space-y-2">
            <p className="text-2xl font-bold text-[var(--primary)]">{SITE_NAME}</p>
            <p className="text-[var(--fg-muted)]">{SITE_DESCRIPTION}</p>
            <p className="text-[var(--fg-muted)]">{SITE_ADDRESS}</p>
            <p className="text-[var(--fg-muted)]">{SITE_EMAIL}</p>
            <p className="text-[var(--fg-muted)]">{SITE_CONTACT}</p>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="font-semibold text-[var(--fg)] mb-1">Shop</h3>
            <Link href="/items" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">Products</Link>
            <Link href="/items/category" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">Categories</Link>
            <Link href="/brands" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">Brands</Link>
            <Link href="/vouchers" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">Vouchers</Link>
            <Link href="/reviews" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">Reviews</Link>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="font-semibold text-[var(--fg)] mb-1">Support</h3>
            <Link href="/track-orders" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">Track Order</Link>
            <Link href="/contact" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">Contact</Link>
            <Link href="/contact/request" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">Request</Link>
            <Link href="/contact/report" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">Report</Link>
            <Link href="/faqs" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">FAQs</Link>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="font-semibold text-[var(--fg)] mb-1">Company</h3>
            <Link href="/about" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">About Us</Link>
            <Link href="/branches" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">Branches</Link>
            <Link href="/partners" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">Partners</Link>
            <Link href="/privacy-policy" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">Privacy Policy</Link>
            <Link href="/term-conditions" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">Terms & Conditions</Link>
          </div>
        </div>

        <div className="border-t border-[var(--border)] pt-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--fg-subtle)]">
          <p>© 2026 {SITE_NAME}. All rights reserved.</p>
          <p>Powered by Next.js & Supabase PostgreSQL</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
