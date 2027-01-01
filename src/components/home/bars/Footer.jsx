import Link from 'next/link';
import { FaBuildingColumns, FaMoneyBillWave } from 'react-icons/fa6';
import SubscriberForm from '../forms/SubscriberForm';
import { SITE_ADDRESS, SITE_CONTACT, SITE_DESCRIPTION, SITE_EMAIL, SITE_NAME } from '@/lib/database/secret';

const PAYMENT_LOGOS = [
  { name: 'bKash', src: '/payments/bkash.svg' },
  { name: 'Nagad', src: '/payments/nagad.svg' },
  { name: 'Rocket', src: '/payments/rocket.svg' },
  { name: 'Upay', src: '/payments/upay.svg' },
  { name: 'Visa', src: '/payments/visa.svg' },
  { name: 'Mastercard', src: '/payments/mastercard.svg' },
  { name: 'American Express', src: '/payments/amex.svg' },
  { name: 'UnionPay', src: '/payments/unionpay.svg' },
  { name: 'JCB', src: '/payments/jcb.svg' },
  { name: 'DBBL Nexus', src: '/payments/dbbl.svg' },
  { name: 'Q-Cash', src: '/payments/qcash.svg' },
  { name: 'Bangla QR', src: '/payments/banglaqr.svg' },
];

const Footer = () => {
  return (
    <footer className="relative z-30 w-full border-t border-[var(--border)] bg-[var(--surface-muted)] text-[var(--fg)] px-4 lg:px-8 py-12 mt-auto">
      <div className="w-full space-y-10">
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
            <Link href="/products" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">Products</Link>
            <Link href="/category" className="text-[var(--fg-muted)] hover:text-[var(--primary)]">Categories</Link>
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

        <div className="border-t border-[var(--border)] pt-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {PAYMENT_LOGOS.map((logo) => (
              <span
                key={logo.name}
                title={logo.name}
                className="inline-flex h-9 w-14 items-center justify-center rounded border border-[var(--border)] bg-white px-2 py-1"
              >
                <img
                  src={logo.src}
                  alt={logo.name}
                  className="max-h-full max-w-full object-contain"
                />
              </span>
            ))}
            <span
              title="Net Banking"
              aria-label="Net Banking"
              className="inline-flex h-9 w-14 items-center justify-center rounded border border-[var(--border)] bg-white text-slate-700"
            >
              <FaBuildingColumns className="text-lg" aria-hidden="true" />
            </span>
            <span
              title="Cash on Delivery"
              aria-label="Cash on Delivery"
              className="inline-flex h-9 w-14 items-center justify-center rounded border border-[var(--border)] bg-white text-emerald-700"
            >
              <FaMoneyBillWave className="text-lg" aria-hidden="true" />
            </span>
          </div>

          <div className="border-t border-[var(--border)] pt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--fg-subtle)]">
            <p>© 2026 {SITE_NAME}. All rights reserved.</p>
            <Link href={'https://cricen.com'}>Developed by <strong>Cricen</strong></Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
