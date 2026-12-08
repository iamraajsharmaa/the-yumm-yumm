import type { Order } from '../types.ts';

export function formatOrderIstTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

export function buildAdminOrderWhatsAppText(order: Order, originBaseUrl = ''): string {
  const tableOrLocation =
    order.orderType === 'Dine-In'
      ? `Table No.: #${order.tableNumber || 'N/A'} (This order is Table No. ${order.tableNumber || 'N/A'})`
      : 'Table No.: N/A — Takeaway';

  const paymentLabel =
    order.paymentStatus === 'Paid at Counter'
      ? 'Pay on Counter (Paid at Counter)'
      : 'Pay on Counter (Pending at Counter)';

  const itemsLines = order.items.flatMap((item) => {
    const lines = [`• ${item.quantity} x ${item.name} (${item.portion}) — ₹${item.lineTotal}`];
    if (item.notes) {
      lines.push(`  Note: ${item.notes}`);
    }
    return lines;
  });

  const cleanBase = originBaseUrl.replace(/\/+$/, '');
  const dishImageLines = order.items
    .filter((item) => Boolean(item.imageUrl))
    .map((item) => {
      const url = item.imageUrl!;
      const resolved =
        /^https?:\/\//i.test(url) || !cleanBase
          ? url
          : `${cleanBase}${url.startsWith('/') ? '' : '/'}${url}`;
      return `• ${item.name} (${item.portion}): ${resolved}`;
    });

  return [
    'NEW ORDER AYA HAI — The Yumm Yumm',
    '----------------------------------------',
    `Order ID: #${order.orderNumber}`,
    `Date & Time: ${formatOrderIstTimestamp(order.createdAt)} IST`,
    `Order Type: ${order.orderType}`,
    tableOrLocation,
    `Customer: ${order.customerName} | +91 ${order.whatsappPhone}`,
    `Payment Mode: ${paymentLabel}`,
    `Total Amount: ₹${order.totalAmount}`,
    '----------------------------------------',
    'ORDERED ITEMS:',
    ...itemsLines,
    ...(dishImageLines.length > 0
      ? ['----------------------------------------', 'DISH IMAGES:', ...dishImageLines]
      : []),
  ].join('\n');
}

export function buildAdminOrderWhatsAppLink(
  order: Order,
  adminWhatsappPhone: string = '8595326853',
): string {
  if (order.adminWhatsappDispatch?.waLink) {
    return order.adminWhatsappDispatch.waLink;
  }
  const digits = adminWhatsappPhone.replace(/\D/g, '').slice(-10) || '8595326853';
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const text =
    order.adminWhatsappDispatch?.message || buildAdminOrderWhatsAppText(order, origin);
  return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
}
