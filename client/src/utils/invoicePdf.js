const ascii = (value) => String(value ?? '')
  .replace(/[₹]/g, 'INR ')
  .replace(/[–—]/g, '-')
  .replace(/[’‘]/g, "'")
  .replace(/[“”]/g, '"')
  .replace(/[^\x20-\x7E]/g, ' ');

const amount = (value) => `INR ${(Number(value) || 0).toFixed(2)}`;
const dateText = (value) => value ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(value)) : '—';

function wrapLine(value, max = 92) {
  const text = ascii(value);
  if (text.length <= max) return [text];
  const words = text.split(/\s+/);
  const result = [];
  let line = '';
  for (const word of words) {
    if (!line) line = word;
    else if (`${line} ${word}`.length <= max) line += ` ${word}`;
    else { result.push(line); line = word; }
  }
  if (line) result.push(line);
  return result;
}

function buildInvoiceLines(order) {
  const address = order.customer || {};
  const lines = [
    'NOOR | ABAYA & CROCHET',
    'ORDER INVOICE / PAYMENT SUMMARY',
    'This document is an order summary. It is not a GST tax invoice unless separately issued with approved tax details.',
    '',
    `Order reference: ${order.orderNumber || '—'}`,
    `Order date: ${dateText(order.createdAt)}`,
    `Payment: ${order.paymentMethod === 'RAZORPAY' ? 'Razorpay' : 'Cash on Delivery'} | ${ascii(order.paymentStatus || 'pending').toUpperCase()}`,
    `Fulfilment status: ${ascii(order.status || 'confirmed').toUpperCase()}`,
    '',
    'BILL TO / SHIP TO',
    address.name || 'Customer',
    address.email || '',
    address.phone || '',
    address.address || '',
    address.landmark || '',
    [address.city, address.state, address.postalCode].filter(Boolean).join(', '),
    '',
    'ORDER ITEMS',
  ];
  (order.items || []).forEach((item, index) => {
    const attributes = [item.color, item.bust ? `Bust ${item.bust} in` : '', item.length ? `Length ${item.length} in` : '', item.size].filter(Boolean).join(' / ') || 'One size';
    lines.push(`${index + 1}. ${item.name || 'Product'}`);
    lines.push(`   ${attributes} | Qty ${Number(item.quantity) || 0} | ${amount(item.unitPrice)} each | Line ${amount((Number(item.unitPrice) || 0) * (Number(item.quantity) || 0))}`);
  });
  lines.push('', 'BILL SUMMARY');
  lines.push(`Subtotal: ${amount(order.subtotal)}`);
  (order.charges || []).forEach((charge) => lines.push(`${charge.label || charge.key || 'Charge'}: ${amount(charge.amount)}`));
  if (Number(order.discount) > 0) lines.push(`Discount: -${amount(order.discount)}`);
  lines.push(`TOTAL PAID / PAYABLE: ${amount(order.total)}`);
  if (order.coupon?.code) lines.push(`Coupon code: ${order.coupon.code}`);
  if (order.referral?.code) lines.push(`Creator code: ${order.referral.code}`);
  if (order.shiprocket?.awb) lines.push(`Courier AWB: ${order.shiprocket.awb}`);
  if (order.shiprocket?.courierName) lines.push(`Courier: ${order.shiprocket.courierName}`);
  lines.push('', 'Thank you for choosing NOOR.', 'For order assistance, contact the store through its published contact details.');
  return lines.flatMap((line) => line ? wrapLine(line) : ['']);
}

function makePdf(lines) {
  const chunks = [];
  for (let index = 0; index < lines.length; index += 54) chunks.push(lines.slice(index, index + 54));
  const pageCount = Math.max(1, chunks.length);
  const objects = [];
  const addObject = (body) => { objects.push(body); return objects.length; };
  const catalogId = addObject('');
  const pagesId = addObject('');
  const fontId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const pageIds = [];
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
    const pageId = objects.length + 1;
    const contentId = pageId + 1;
    pageIds.push(pageId);
    objects.push(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`);
    const contentLines = chunks[pageIndex] || [];
    const commands = ['BT', '/F1 9 Tf', '44 800 Td', '12 TL'];
    contentLines.forEach((line) => commands.push(`(${ascii(line).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')}) Tj`, 'T*'));
    commands.push('ET');
    const stream = commands.join('\n');
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  }
  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => { pdf += `${String(offset).padStart(10, '0')} 00000 n \n`; });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([new TextEncoder().encode(pdf)], { type: 'application/pdf' });
}

export function createInvoicePdfBlob(order) {
  if (!order?.orderNumber) throw new Error('An order reference is required to create an invoice.');
  return makePdf(buildInvoiceLines(order));
}

export function downloadInvoicePdf(order) {
  const blob = createInvoicePdfBlob(order);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `NOOR-invoice-${ascii(order.orderNumber).replace(/[^a-zA-Z0-9-]/g, '-')}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}


export function createOrdersReportPdfBlob(orders, { filters = 'All matching orders', generatedAt = new Date() } = {}) {
  if (!Array.isArray(orders) || orders.length === 0) throw new Error('There are no matching orders to export.');
  const paidCount = orders.filter((order) => order.paymentStatus === 'paid').length;
  const pendingCount = orders.filter((order) => order.paymentStatus === 'pending').length;
  const totalValue = orders.reduce((sum, order) => sum + (Number(order.total) || 0), 0);
  const lines = [
    'NOOR | ABAYA & CROCHET',
    'ORDER REGISTER / MANAGEMENT REPORT',
    `Generated: ${dateText(generatedAt)}`,
    `Filters: ${filters}`,
    `Orders in report: ${orders.length} | Paid: ${paidCount} | Pending: ${pendingCount}`,
    `Recorded order value: ${amount(totalValue)}`,
    'This is an operational report, not a tax or accounting statement.',
    '',
  ];
  orders.forEach((order, index) => {
    const customer = order.customer || {};
    lines.push(`${index + 1}. ${order.orderNumber || 'Order'} | ${dateText(order.createdAt)}`);
    lines.push(`   ${customer.name || 'Customer'} | ${customer.phone || customer.email || 'No contact'} | ${ascii(order.status || 'pending').toUpperCase()}`);
    lines.push(`   ${ascii(order.paymentMethod || '—')} / ${ascii(order.paymentStatus || 'pending')} | Total ${amount(order.total)}`);
    const products = (order.items || []).map((item) => `${item.name || 'Item'}${item.color ? ` - ${item.color}` : ''}${item.bust ? ` - Bust ${item.bust} in` : ''}${item.length ? ` - Length ${item.length} in` : ''} x${Number(item.quantity) || 0}`).join('; ');
    if (products) lines.push(`   Items: ${products}`);
    if (order.shiprocket?.awb) lines.push(`   AWB: ${order.shiprocket.awb}${order.shiprocket.courierName ? ` | ${order.shiprocket.courierName}` : ''}`);
    if (order.referral?.code) lines.push(`   Referral: ${order.referral.code} | Commission ${amount(order.referral.commissionAmount)} (${order.referral.commissionStatus || 'pending'})`);
    if (order.demoData) lines.push('   DEMO SAMPLE - not a live customer order');
    lines.push('');
  });
  return makePdf(lines.flatMap((line) => line ? wrapLine(line, 92) : ['']));
}

export function downloadOrdersReportPdf(orders, options = {}) {
  const blob = createOrdersReportPdfBlob(orders, options);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `NOOR-orders-report-${new Date().toISOString().slice(0, 10)}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
