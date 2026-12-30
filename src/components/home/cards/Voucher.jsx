'use client';

import { useState } from 'react';
import { BiCheck, BiCopy, BiTag } from 'react-icons/bi';
import { stripHtml } from '@/components/ui/RichTextContent';
import { toast } from '@/components/ui/Toaster';

function formatDiscountHeadline(voucher) {
  const value = Number(voucher?.discount_value || 0);
  if (voucher?.discount_type === 'percentage') return `${value}% OFF`;
  if (voucher?.discount_type === 'fixed') return `৳${value.toLocaleString()} OFF`;
  return 'FREE SHIPPING';
}

function formatDiscountSublabel(voucher) {
  if (voucher?.discount_type === 'free_shipping') return 'Delivery fee waived';
  const maxCap = Number(voucher?.max_discount_amount || 0);
  if (voucher?.discount_type === 'percentage' && maxCap > 0) {
    return `Up to ৳${maxCap.toLocaleString()} discount`;
  }
  if (voucher?.is_first_order_only) return 'First order offer';
  return 'Promo voucher';
}

function formatExpiry(raw) {
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function VoucherCard({ voucher }) {
  const [copied, setCopied] = useState(false);

  if (!voucher) return null;

  const discountLabel = formatDiscountHeadline(voucher);
  const sublabel = formatDiscountSublabel(voucher);
  const expiryLabel = formatExpiry(voucher.expires_at);
  const minOrder = Number(voucher.min_order_amount || 0);
  const description = voucher.description ? stripHtml(voucher.description) : '';

  async function handleCopy() {
    if (!voucher.code) return;
    try {
      await navigator.clipboard.writeText(voucher.code);
      setCopied(true);
      toast.success(`Copied ${voucher.code}`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Could not copy voucher code.');
    }
  }

  return (
    <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-lg border border-[var(--primary-border)] bg-[var(--bg)] transition-colors hover:border-[var(--primary)]">
      {/* Primary color top stub */}
      <div className="relative bg-[var(--primary)] px-4 py-3.5 text-white">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xl font-medium leading-tight tracking-tight">{discountLabel}</p>
            <p className="mt-0.5 text-[11px] uppercase tracking-wider text-white/90 truncate">
              {sublabel}
            </p>
          </div>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15">
            <BiTag className="text-base text-white" />
          </span>
        </div>

        {/* Ticket side cutouts along the bottom edge */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-2 -left-2 h-4 w-4 rounded-full bg-[var(--bg)]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-2 -right-2 h-4 w-4 rounded-full bg-[var(--bg)]"
        />
      </div>

      {/* Body */}
      <div className="flex-1 space-y-1.5 px-4 pt-3.5 pb-3">
        <h3 className="text-sm font-medium text-[var(--fg)] line-clamp-1">{voucher.title}</h3>

        {description ? (
          <p className="text-xs leading-relaxed text-[var(--fg-muted)] line-clamp-2">
            {description}
          </p>
        ) : null}

        {minOrder > 0 || expiryLabel ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px] text-[var(--fg-subtle)]">
            {minOrder > 0 ? <span>Min order ৳{minOrder.toLocaleString()}</span> : null}
            {expiryLabel ? <span>Valid till {expiryLabel}</span> : null}
          </div>
        ) : null}
      </div>

      {/* Code & Copy footer */}
      <div className="flex items-center gap-2 border-t border-dashed border-[var(--primary-border)] px-4 py-3">
        <span className="min-w-0 flex-1 truncate rounded border border-dashed border-[var(--primary-border)] bg-[var(--primary-soft)] px-2.5 py-1.5 text-center font-mono text-xs tracking-wide text-[var(--primary-dark)] dark:text-[var(--primary-light)]">
          {voucher.code}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className={`inline-flex shrink-0 items-center justify-center gap-1 rounded px-3 py-1.5 text-xs font-medium text-white cursor-pointer transition-colors ${
            copied
              ? 'bg-[var(--secondary)]'
              : 'bg-[var(--primary)] hover:bg-[var(--primary-dark)]'
          }`}
          aria-label={`Copy voucher code ${voucher.code}`}
        >
          {copied ? (
            <>
              <BiCheck className="text-sm" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <BiCopy className="text-sm" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
