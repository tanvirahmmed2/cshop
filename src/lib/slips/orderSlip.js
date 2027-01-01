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

function parseAddress(raw) {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function buildOrderSlipHtml(order, { thermal = false, title = 'Order Slip', shop: shopOverride = null } = {}) {
  const shop = { ...DEFAULT_SHOP, ...(shopOverride || {}) };
  const branchName = order?.branch_name || 'Main Headquarters';

  const addr = parseAddress(order?.shipping_address_snapshot);
  const items = Array.isArray(order?.items) ? order.items : [];
  const addrLine = addr
    ? [addr.address_line_1, addr.address_line_2, addr.state, addr.city, addr.postal_code].filter(Boolean).join(', ')
    : '';
  const shippingCharge = Number(order?.shipping_charge ?? order?.delivery_charge ?? 0);
  const due = order?.due_amount ?? Math.max(Number(order?.total_amount || 0) - Number(order?.paid_amount || 0), 0);

  if (thermal) {
    const rows = items.map((it) => {
      const label = it.product_name_snapshot || it.name || 'Item';
      const variant = it.variant_name_snapshot && it.variant_name_snapshot !== 'Default' ? ` (${it.variant_name_snapshot})` : '';
      const qty = Number(it.quantity || 1);
      const unit = Number(it.unit_price ?? it.selling_price ?? 0);
      const line = Number(it.line_total ?? unit * qty);
      return `<div class="line">
        <div class="name">${escapeHtml(label + variant)}</div>
        <div class="meta"><span>${qty} × ${formatMoney(unit)}</span><span>${formatMoney(line)}</span></div>
      </div>`;
    }).join('');

    return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} — ${escapeHtml(order?.order_number || '')}</title>
<style>
  @page { size: 80mm auto; margin: 4mm; }
  body { margin: 0 auto; max-width: 72mm; font-family: monospace; font-size: 11px; color: #000; background: #fff; overflow-wrap: anywhere; }
  .center { text-align: center; }
  .hr { border-top: 1px dashed #000; margin: 6px 0; }
  .row, .meta { display: flex; justify-content: space-between; gap: 6px; }
  .line { margin: 4px 0; break-inside: avoid; page-break-inside: avoid; }
  .name { font-weight: 600; overflow-wrap: anywhere; }
  .big { font-size: 13px; font-weight: 700; }
  .shop { font-size: 15px; font-weight: 700; letter-spacing: 0.02em; }
  .small { font-size: 10px; }
</style>
</head>
<body>
  <div class="center">
    <div class="shop">${escapeHtml(shop.name)}</div>
    ${shop.address ? `<div class="small">${escapeHtml(shop.address)}</div>` : ''}
    <div class="small">${[shop.phone ? `Tel: ${escapeHtml(shop.phone)}` : '', shop.email ? escapeHtml(shop.email) : ''].filter(Boolean).join(' | ')}</div>
  </div>
  <div class="hr"></div>
  <div class="center">
    <div class="name">${escapeHtml(branchName)}</div>
  </div>
  <div class="hr"></div>
  <div>Invoice: ${escapeHtml(order?.order_number || '')}</div>
  <div>Date: ${escapeHtml(order?.placed_at ? new Date(order.placed_at).toLocaleString() : new Date().toLocaleString())}</div>
  <div>Customer: ${escapeHtml(order?.customer_name_snapshot || order?.customer?.name || 'Walk-in Customer')}</div>
  <div>Phone: ${escapeHtml(order?.customer_phone_snapshot || order?.customer?.phone || '—')}</div>
  <div class="hr"></div>
  ${rows || '<div class="center">No items</div>'}
  <div class="hr"></div>
  <div class="row"><span>Subtotal</span><span>${formatMoney(order?.subtotal ?? order?.total_amount)}</span></div>
  ${Number(order?.discount_amount || 0) > 0 ? `<div class="row"><span>Discount${order?.coupon_code ? ` (${escapeHtml(order.coupon_code)})` : ''}</span><span>-${formatMoney(order.discount_amount)}</span></div>` : ''}
  ${shippingCharge > 0 ? `<div class="row"><span>Delivery</span><span>${formatMoney(shippingCharge)}</span></div>` : ''}
  ${Number(order?.tax_amount || 0) > 0 ? `<div class="row"><span>Tax</span><span>${formatMoney(order.tax_amount)}</span></div>` : ''}
  <div class="row big"><span>TOTAL</span><span>${formatMoney(order?.total_amount)}</span></div>
  ${Number(order?.received_amount || 0) > Number(order?.total_amount || 0) ? `<div class="row"><span>Received (${escapeHtml(order?.payment_method || 'cash')})</span><span>${formatMoney(order.received_amount)}</span></div>` : `<div class="row"><span>Paid (${escapeHtml(order?.payment_method || 'cash')})</span><span>${formatMoney(order?.paid_amount)}</span></div>`}
  ${Number(order?.change_amount || 0) > 0 ? `<div class="row"><span>Change</span><span>${formatMoney(order.change_amount)}</span></div>` : ''}
  ${Number(due) > 0 ? `<div class="row"><span>Due</span><span>${formatMoney(due)}</span></div>` : ''}
  <div class="hr"></div>
  <div class="center">Thank you for shopping with ${escapeHtml(shop.name)}!</div>
</body>
</html>`;
  }

  const rows = items.map((it, idx) => {
    const label = it.product_name_snapshot || it.name || 'Product';
    const variant = it.variant_name_snapshot && it.variant_name_snapshot !== 'Default' ? ` — ${it.variant_name_snapshot}` : '';
    const unit = Number(it.unit_price ?? it.selling_price ?? 0);
    const disc = Number(it.discount_amount ?? it.unit_discount ?? 0);
    const line = Number(it.line_total ?? unit * Number(it.quantity || 1) - disc);
    return `<tr>
      <td>${idx + 1}</td>
      <td>${escapeHtml(label + variant)}</td>
      <td style="text-align:center">${Number(it.quantity || 0)}</td>
      <td style="text-align:right">${formatMoney(unit)}</td>
      <td style="text-align:right">${formatMoney(disc)}</td>
      <td style="text-align:right">${formatMoney(line)}</td>
    </tr>`;
  }).join('');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} — ${escapeHtml(order?.order_number || '')}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; font-size: 12px; line-height: 1.45; }
  .sheet { max-width: 780px; margin: 0 auto; border: 1px solid #e5e5e5; border-radius: 6px; padding: 24px; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #F48721; padding-bottom: 12px; margin-bottom: 12px; }
  .shop-name { font-size: 22px; font-weight: 700; margin: 0; color: #F48721; }
  .title { font-size: 16px; font-weight: 600; margin: 0; }
  .muted { color: #555; font-size: 11px; margin: 2px 0; overflow-wrap: anywhere; }
  .branch-name { font-size: 12px; font-weight: 600; color: #111; margin: 4px 0 0; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
  .box { border: 1px solid #e5e5e5; border-radius: 4px; padding: 10px 12px; break-inside: avoid; page-break-inside: avoid; overflow-wrap: anywhere; }
  .box h4 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #666; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  th { text-align: left; font-size: 11px; color: #555; border-bottom: 1px solid #ccc; padding: 8px 6px; background: #fafafa; }
  td { border-bottom: 1px solid #eee; padding: 8px 6px; vertical-align: top; overflow-wrap: anywhere; }
  .totals { margin-left: auto; width: 270px; break-inside: avoid; page-break-inside: avoid; }
  .totals div { display: flex; justify-content: space-between; padding: 4px 0; font-size: 12px; }
  .totals .grand { border-top: 1px solid #111; margin-top: 4px; padding-top: 8px; font-size: 14px; font-weight: 600; }
  .foot { margin-top: 22px; padding-top: 10px; border-top: 1px dashed #ccc; text-align: center; font-size: 11px; color: #666; break-inside: avoid; page-break-inside: avoid; }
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
        <p class="muted">Order #: <strong>${escapeHtml(order?.order_number || '')}</strong></p>
        <p class="muted">Date: ${escapeHtml(order?.placed_at ? new Date(order.placed_at).toLocaleString() : new Date().toLocaleString())}</p>
        <p class="muted">Status: <strong>${escapeHtml(order?.status_name || order?.status_code || 'pending')}</strong></p>
        <p class="muted">Payment: ${escapeHtml(String(order?.payment_method || 'cod').toUpperCase())} (${escapeHtml(order?.payment_status || 'unpaid')})</p>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <h4>Customer</h4>
        <p style="margin:0;font-weight:600">${escapeHtml(addr?.recipient_name || order?.customer_name_snapshot || 'Walk-in')}</p>
        <p class="muted">${escapeHtml(addr?.phone || order?.customer_phone_snapshot || '—')}</p>
        ${order?.customer_email_snapshot ? `<p class="muted">${escapeHtml(order.customer_email_snapshot)}</p>` : ''}
        ${addrLine ? `<p class="muted">${escapeHtml(addrLine)}</p>` : ''}
      </div>
      <div class="box">
        <h4>Delivery &amp; Tracking</h4>
        <p class="muted">Channel: ${escapeHtml(String(order?.channel || 'online').toUpperCase())}</p>
        <p class="muted">Courier: ${escapeHtml(order?.courier_name || order?.courier_provider || 'Standard')}</p>
        ${order?.courier_consignment_id ? `<p class="muted">Consignment: ${escapeHtml(order.courier_consignment_id)}</p>` : ''}
        ${order?.tracking_number || order?.courier_tracking_code ? `<p class="muted">Tracking: ${escapeHtml(order.tracking_number || order.courier_tracking_code)}</p>` : ''}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:32px">#</th>
          <th>Item</th>
          <th style="text-align:center;width:60px">Qty</th>
          <th style="text-align:right;width:95px">Unit Price</th>
          <th style="text-align:right;width:85px">Discount</th>
          <th style="text-align:right;width:105px">Total</th>
        </tr>
      </thead>
      <tbody>${rows || '<tr><td colspan="6" style="text-align:center;color:#777">No line items</td></tr>'}</tbody>
    </table>

    <div class="totals">
      <div><span>Subtotal</span><span>${formatMoney(order?.subtotal ?? order?.total_amount)}</span></div>
      ${Number(order?.discount_amount || 0) > 0 ? `<div><span>Discount${order?.coupon_code ? ` (${escapeHtml(order.coupon_code)})` : ''}</span><span>-${formatMoney(order.discount_amount)}</span></div>` : ''}
      ${shippingCharge > 0 ? `<div><span>Delivery Charge</span><span>${formatMoney(shippingCharge)}</span></div>` : ''}
      ${Number(order?.tax_amount || 0) > 0 ? `<div><span>Tax</span><span>${formatMoney(order.tax_amount)}</span></div>` : ''}
      <div class="grand"><span>Grand Total</span><span>${formatMoney(order?.total_amount)}</span></div>
      ${Number(order?.received_amount || 0) > Number(order?.total_amount || 0) ? `<div><span>Received</span><span>${formatMoney(order.received_amount)}</span></div>` : `<div><span>Paid</span><span>${formatMoney(order?.paid_amount)}</span></div>`}
      ${Number(order?.change_amount || 0) > 0 ? `<div><span>Change</span><span>${formatMoney(order.change_amount)}</span></div>` : ''}
      <div><span>Due</span><span>${formatMoney(due)}</span></div>
    </div>

    <div class="foot">Thank you for shopping with ${escapeHtml(shop.name)}. Save as PDF using your browser print dialog.</div>
  </div>
</body>
</html>`;
}

export function printOrderSlip(order, options = {}) {
  if (typeof window === 'undefined' || !order) return false;
  const width = options.thermal ? 420 : 860;
  const win = window.open('', '_blank', `width=${width},height=720`);
  if (!win) return false;
  win.document.open();
  win.document.write(buildOrderSlipHtml(order, options));
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 250);
  return true;
}
