'use client';

import { useState } from 'react';
import { BiCheck, BiCopy, BiTag } from 'react-icons/bi';
import { stripHtml } from '@/components/ui/RichTextContent';
import { toast } from '@/components/ui/Toaster';

function formatDiscount(voucher) {
  const value = Number(voucher?.discount_value || 0);
  if (voucher?.discount_type === 'percentage') return `${value}% off`;
  if (voucher?.discount_type === 'fixed') return `৳${value.toLocaleString()} off`;
  return 'Free shipping';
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

  const discountLabel = formatDiscount(voucher);
  const expiryLabel = formatExpiry(voucher.expires_at);
  const minOrder = Number(voucher.min_order_amount || 0);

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
    <div className="flex flex-col justify-between overflow-hidden rounded-md border border-dashed border-[var(--border)] bg-[var(--bg)] hover:border-[var(--primary)] transition-colors">
      <div className="p-4 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <p className="text-lg font-medium leading-tight text-[var(--primary)]">{discountLabel}</p>
          <BiTag className="text-base text-[var(--fg-subtle)] shrink-0 mt-0.5" />
        </div>

        <h3 className="text-sm font-medium text-[var(--fg)] line-clamp-1">{voucher.title}</h3>

        {voucher.description ? (
          <p className="text-xs text-[var(--fg-muted)] line-clamp-2">{stripHtml(voucher.description)}</p>
        ) : null}

        {minOrder > 0 || expiryLabel ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-[var(--fg-subtle)]">
            {minOrder > 0 ? <span>Min order ৳{minOrder.toLocaleString()}</span> : null}
            {expiryLabel ? <span>Ends {expiryLabel}</span> : null}
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-dashed border-[var(--border)] px-4 py-2.5">
        <span className="font-mono text-xs text-[var(--fg)] truncate">{voucher.code}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex shrink-0 items-center gap-1 text-xs text-[var(--fg-muted)] hover:text-[var(--primary)] cursor-pointer transition-colors"
          aria-label={`Copy voucher code ${voucher.code}`}
        >
          {copied ? (
            <>
              <BiCheck className="text-sm text-[var(--secondary)]" />
              <span className="text-[var(--secondary)]">Copied</span>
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
