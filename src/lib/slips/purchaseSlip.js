import { SITE_NAME, SITE_ADDRESS, SITE_CONTACT, SITE_EMAIL } from '@/lib/database/secret';

const DEFAULT_SHOP = {
  name: SITE_NAME,
  address: SITE_ADDRESS,
  phone: SITE_CONTACT,
  email: SITE_EMAIL,
};

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatMoney(val) {
  return `৳${Number(val || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildPurchaseSlipHtml(purchase, { title = 'Purchase Slip', signLabel = 'Authorized By', shop: shopOverride = null } = {}) {
  const shop = { ...DEFAULT_SHOP, ...(shopOverride || {}) };
  const branchName = purchase?.branch_name || 'Main Headquarters';

  const items = Array.isArray(purchase?.items) ? purchase.items : [];
  const rows = items.map((it, idx) => {
    const label = it.product_name || 'Product';
    const variant = it.variant_name && it.variant_name !== 'Default' ? ` — ${it.variant_name}` : '';
    const qty = Number(it.quantity ?? it.ordered_quantity ?? it.received_quantity ?? 0);
    const cost = Number(it.unit_cost || 0);
    const line = Number(it.line_total ?? qty * cost);
    return `<tr>
      <td>${idx + 1}</td>
      <td>${escapeHtml(label + variant)}</td>
      <td style="text-align:center">${qty}</td>
      <td style="text-align:right">${formatMoney(cost)}</td>
      <td style="text-align:right">${formatMoney(line)}</td>
    </tr>`;
  }).join('');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} — ${escapeHtml(purchase?.purchase_number || '')}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; font-size: 12px; line-height: 1.45; }
  .sheet { max-width: 780px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 6px; padding: 24px; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1F6E43; padding-bottom: 12px; margin-bottom: 12px; }
  .shop-name { font-size: 22px; font-weight: 700; margin: 0; color: #1F6E43; }
  .title { font-size: 16px; font-weight: 600; margin: 0; }
  .muted { color: #555; font-size: 11px; margin: 2px 0; }
  .branch-name { font-size: 12px; font-weight: 600; color: #111; margin: 4px 0 0; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 16px; }
  .box { border: 1px solid #e5e5e5; border-radius: 4px; padding: 10px 12px; }
  .box h4 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #666; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
  th { text-align: left; font-size: 11px; border-bottom: 1px solid #ccc; padding: 8px 6px; background: #fafafa; }
  td { border-bottom: 1px solid #eee; padding: 8px 6px; }
  .totals { margin-left: auto; width: 270px; }
  .totals div { display: flex; justify-content: space-between; padding: 3px 0; }
  .totals .grand { border-top: 1px solid #111; margin-top: 4px; padding-top: 6px; font-size: 14px; font-weight: 600; }
  .sign { display: flex; justify-content: space-between; margin-top: 44px; font-size: 11px; color: #555; }
  .sign span { border-top: 1px solid #999; padding-top: 4px; width: 170px; text-align: center; }
  @media print { .sheet { border: 0; padding: 0; max-width: none; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div>
        <p class="shop-name">${escapeHtml(shop.name)}</p>
        ${shop.address ? `<p class="muted">${escapeHtml(shop.address)}</p>` : ''}
        <p class="muted">${[shop.phone ? `Phone: ${escapeHtml(shop.phone)}` : '', shop.email ? `Email: ${escapeHtml(shop.email)}` : ''].filter(Boolean).join(' • ')}</p>
        <p class="branch-name">${escapeHtml(branchName)}</p>
      </div>
      <div style="text-align:right">
        <p class="title">${escapeHtml(title)}</p>
        <p class="muted">PO #: <strong>${escapeHtml(purchase?.purchase_number || '')}</strong></p>
        ${purchase?.reference_no ? `<p class="muted">Ref: ${escapeHtml(purchase.reference_no)}</p>` : ''}
        <p class="muted">Date: ${escapeHtml(purchase?.purchase_date ? String(purchase.purchase_date).slice(0, 10) : new Date().toISOString().slice(0, 10))}</p>
        <p class="muted">Status: <strong>${escapeHtml(purchase?.status_name || purchase?.status_code || '—')}</strong></p>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <h4>Supplier</h4>
        <p style="margin:0;font-weight:600">${escapeHtml(purchase?.supplier_name || '—')}</p>
        ${purchase?.supplier_phone ? `<p class="muted">${escapeHtml(purchase.supplier_phone)}</p>` : ''}
      </div>
      <div class="box">
        <h4>Payment</h4>
        <p class="muted">Status: ${escapeHtml(String(purchase?.payment_status || '—').replace(/_/g, ' '))}</p>
        ${purchase?.notes ? `<p class="muted">Note: ${escapeHtml(purchase.notes)}</p>` : ''}
      </div>
    </div>
    <table>
      <thead><tr><th>#</th><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Unit Cost</th><th style="text-align:right">Total</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="5" style="text-align:center;color:#777">No line items</td></tr>'}</tbody>
    </table>
    <div class="totals">
      <div><span>Subtotal</span><span>${formatMoney(purchase?.subtotal ?? purchase?.total_amount)}</span></div>
      ${Number(purchase?.discount_amount || 0) > 0 ? `<div><span>Discount</span><span>-${formatMoney(purchase.discount_amount)}</span></div>` : ''}
      ${Number(purchase?.tax_amount || 0) > 0 ? `<div><span>Tax</span><span>${formatMoney(purchase.tax_amount)}</span></div>` : ''}
      ${Number(purchase?.shipping_cost || 0) > 0 ? `<div><span>Shipping</span><span>${formatMoney(purchase.shipping_cost)}</span></div>` : ''}
      <div class="grand"><span>Total</span><span>${formatMoney(purchase?.total_amount)}</span></div>
      <div><span>Paid</span><span>${formatMoney(purchase?.paid_amount)}</span></div>
      <div><span>Due</span><span>${formatMoney(purchase?.due_amount)}</span></div>
    </div>
    <div class="sign"><span>Prepared By</span><span>Supplier Signature</span><span>${escapeHtml(signLabel)}</span></div>
  </div>
</body>
</html>`;
}

export function printPurchaseSlip(purchase, options = {}) {
  if (typeof window === 'undefined' || !purchase) return false;
  const win = window.open('', '_blank', 'width=860,height=720');
  if (!win) return false;
  win.document.open();
  win.document.write(buildPurchaseSlipHtml(purchase, options));
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 250);
  return true;
}
