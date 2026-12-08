import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  generateVAPIDKeys,
  sendNotification,
  setVapidDetails,
  type PushSubscription as WebPushSubscription,
} from 'web-push';
import { getDishVisual } from './src/data/dishVisuals.ts';
import { MENU_ITEMS } from './src/data/menuCatalog.ts';
import {
  LOYALTY_DISCOUNT_PERCENT_PER_REWARD,
  LOYALTY_POINTS_PER_REWARD,
  type ContactSubmission,
  type FeedbackEntry,
  type FeedbackSummary,
  type LoyaltyAccount,
  type Order,
  type OrderHistoryResponse,
  type OrderItemInput,
  type OrderLineItem,
  type OrderStatus,
  type OrderType,
  type PaymentMethod,
  type PaymentStatus,
  type WhatsAppDishImage,
  type WhatsAppDispatchResult,
  type WhatsAppLogEntry,
} from './src/types.ts';

const RETENTION_POLICY_VALUE = '10000_YEARS' as const;
const RETENTION_YEARS = 10000;

interface StoreData {
  orderSequence: number;
  retentionPolicy: '10000_YEARS';
  retentionYears: number;
  autoPurge: boolean;
  orders: Order[];
  orderHistory: Order[];
  unavailableItems: Record<string, boolean>;
  loyaltyAccounts: Record<string, LoyaltyAccount>;
  contacts: ContactSubmission[];
  feedbacks: FeedbackEntry[];
  whatsappLogs: WhatsAppLogEntry[];
  adminCredentialHash: string | null;
  adminWhatsappPhone?: string;
  vapidKeys?: { publicKey: string; privateKey: string };
  adminPushSubscriptions?: WebPushSubscription[];
}

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const IN_MEMORY_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const DEFAULT_ADMIN_WHATSAPP_PHONE = '8595326853';

const VALID_ORDER_TYPES: OrderType[] = ['Dine-In', 'Takeaway'];
const VALID_ORDER_STATUSES: OrderStatus[] = [
  'Order Placed',
  'Preparing in Kitchen',
  'Ready for Pickup / Serve',
  'Served / Picked Up',
];
const VALID_PAYMENT_METHODS: PaymentMethod[] = ['Pay on Counter'];
const VALID_PAYMENT_STATUSES: PaymentStatus[] = [
  'Pay on Counter (Pending at Counter)',
  'Paid at Counter',
];

function getSessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET?.trim() || IN_MEMORY_SESSION_SECRET;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function normalizeStoredOrder(rawOrd: Order): Order {
  const rec = rawOrd as unknown as Record<string, unknown>;
  const rawPayStatus = String(rec.paymentStatus || '');
  const normalizedPaymentStatus: PaymentStatus =
    rawPayStatus === 'Paid' || rawPayStatus === 'Paid at Counter'
      ? 'Paid at Counter'
      : 'Pay on Counter (Pending at Counter)';
  const rawOrderType = String(rec.orderType || '');
  const normalizedOrderType: OrderType =
    rawOrderType === 'Takeaway' || rawOrderType === 'Local Delivery'
      ? 'Takeaway'
      : 'Dine-In';
  const rawOrderStatus = String(rec.status || '');
  let normalizedOrderStatus: OrderStatus = 'Order Placed';
  if (rawOrderStatus === 'Preparing in Kitchen') {
    normalizedOrderStatus = 'Preparing in Kitchen';
  } else if (
    rawOrderStatus === 'Ready / Out for Delivery' ||
    rawOrderStatus === 'Ready for Pickup / Serve'
  ) {
    normalizedOrderStatus = 'Ready for Pickup / Serve';
  } else if (
    rawOrderStatus === 'Served / Delivered' ||
    rawOrderStatus === 'Served / Picked Up'
  ) {
    normalizedOrderStatus = 'Served / Picked Up';
  }
  const cleaned = { ...rawOrd } as Record<string, unknown>;
  delete cleaned.deliveryAddress;
  const baseOrder = cleaned as unknown as Order;
  const orderedAt = baseOrder.orderedAt || baseOrder.createdAt;
  const paidAt =
    baseOrder.paidAt ||
    (normalizedPaymentStatus === 'Paid at Counter'
      ? baseOrder.paymentDoneWhatsappDispatch?.dispatchedAt || baseOrder.updatedAt
      : undefined);

  return {
    ...baseOrder,
    orderType: normalizedOrderType,
    status: normalizedOrderStatus,
    paymentMethod: 'Pay on Counter',
    paymentStatus: normalizedPaymentStatus,
    orderedAt,
    ...(paidAt ? { paidAt } : {}),
    retentionPolicy: RETENTION_POLICY_VALUE,
  };
}

function sanitizePublicOrder(order: Order): Order {
  const { adminWhatsappDispatch: _omitted, ...publicOrder } = order;
  return publicOrder;
}

function upsertOrderHistory(store: StoreData, order: Order): void {
  const snapshot: Order = {
    ...order,
    orderedAt: order.orderedAt || order.createdAt,
    retentionPolicy: RETENTION_POLICY_VALUE,
    items: order.items.map((it) => ({ ...it })),
  };
  const existingIdx = store.orderHistory.findIndex((entry) => entry.id === snapshot.id);
  if (existingIdx >= 0) {
    store.orderHistory[existingIdx] = snapshot;
  } else {
    store.orderHistory.unshift(snapshot);
  }
  store.orderHistory.sort((a, b) =>
    (b.orderedAt || b.createdAt).localeCompare(a.orderedAt || a.createdAt),
  );
}

function readStore(): StoreData {
  ensureDataDir();
  if (!fs.existsSync(STORE_PATH)) {
    const initial: StoreData = {
      orderSequence: 1001,
      retentionPolicy: RETENTION_POLICY_VALUE,
      retentionYears: RETENTION_YEARS,
      autoPurge: false,
      orders: [],
      orderHistory: [],
      unavailableItems: {},
      loyaltyAccounts: {},
      contacts: [],
      feedbacks: [],
      whatsappLogs: [],
      adminCredentialHash: null,
    };
    writeStore(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    const parsedOrders: Order[] = Array.isArray(parsed.orders)
      ? parsed.orders.map(normalizeStoredOrder)
      : [];
    const parsedHistory: Order[] = Array.isArray(parsed.orderHistory)
      ? parsed.orderHistory.map(normalizeStoredOrder)
      : [];

    // Ensure every active order is synced into the permanent orderHistory archive
    const historyById = new Map<string, Order>();
    for (const hist of parsedHistory) {
      historyById.set(hist.id, hist);
    }
    for (const active of parsedOrders) {
      const existing = historyById.get(active.id);
      if (!existing || active.updatedAt > existing.updatedAt) {
        historyById.set(active.id, active);
      }
    }
    const mergedHistory = Array.from(historyById.values()).sort((a, b) =>
      (b.orderedAt || b.createdAt).localeCompare(a.orderedAt || a.createdAt),
    );

    const parsedFeedbacks: FeedbackEntry[] = Array.isArray(parsed.feedbacks)
      ? parsed.feedbacks
          .filter(
            (fb): fb is FeedbackEntry =>
              Boolean(fb) &&
              typeof fb.id === 'string' &&
              typeof fb.customerName === 'string' &&
              typeof fb.message === 'string',
          )
          .sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''))
      : [];

    return {
      orderSequence: typeof parsed.orderSequence === 'number' ? parsed.orderSequence : 1001,
      retentionPolicy: RETENTION_POLICY_VALUE,
      retentionYears: RETENTION_YEARS,
      autoPurge: false,
      orders: parsedOrders,
      orderHistory: mergedHistory,
      unavailableItems:
        parsed.unavailableItems && typeof parsed.unavailableItems === 'object'
          ? parsed.unavailableItems
          : {},
      loyaltyAccounts:
        parsed.loyaltyAccounts && typeof parsed.loyaltyAccounts === 'object'
          ? parsed.loyaltyAccounts
          : {},
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
      feedbacks: parsedFeedbacks,
      whatsappLogs: Array.isArray(parsed.whatsappLogs) ? parsed.whatsappLogs : [],
      adminCredentialHash:
        typeof parsed.adminCredentialHash === 'string' ? parsed.adminCredentialHash : null,
      adminWhatsappPhone:
        typeof parsed.adminWhatsappPhone === 'string'
          ? parsed.adminWhatsappPhone
          : undefined,
      vapidKeys:
        parsed.vapidKeys &&
        typeof parsed.vapidKeys.publicKey === 'string' &&
        typeof parsed.vapidKeys.privateKey === 'string'
          ? parsed.vapidKeys
          : undefined,
      adminPushSubscriptions: Array.isArray(parsed.adminPushSubscriptions)
        ? parsed.adminPushSubscriptions.filter(
            (sub) =>
              sub &&
              typeof sub.endpoint === 'string' &&
              sub.keys &&
              typeof sub.keys.p256dh === 'string' &&
              typeof sub.keys.auth === 'string',
          )
        : [],
    };
  } catch {
    return {
      orderSequence: 1001,
      retentionPolicy: RETENTION_POLICY_VALUE,
      retentionYears: RETENTION_YEARS,
      autoPurge: false,
      orders: [],
      orderHistory: [],
      unavailableItems: {},
      loyaltyAccounts: {},
      contacts: [],
      feedbacks: [],
      whatsappLogs: [],
      adminCredentialHash: null,
      adminPushSubscriptions: [],
    };
  }
}

const adminOrderStreamClients = new Set<Response>();

function ensureVapidKeys(store: StoreData): { publicKey: string; privateKey: string } {
  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (envPub && envPriv) {
    return { publicKey: envPub, privateKey: envPriv };
  }
  if (store.vapidKeys?.publicKey && store.vapidKeys?.privateKey) {
    return store.vapidKeys;
  }
  const generated = generateVAPIDKeys();
  store.vapidKeys = generated;
  writeStore(store);
  return generated;
}

function buildAdminPushPayload(order: Order) {
  const dishList = order.items
    .map((item) => `${item.quantity}x ${item.name} (${item.portion})`)
    .join(', ');
  const isDineIn = order.orderType === 'Dine-In';
  const tableNo = order.tableNumber || 'N/A';

  const title = isDineIn
    ? `NEW ORDER AYA HAI — Table No. #${tableNo} (The Yumm Yumm)`
    : 'NEW ORDER AYA HAI — Takeaway (The Yumm Yumm)';

  const body = isDineIn
    ? `Table #${tableNo} se naya order aaya hai: ${dishList} | Total: ₹${order.totalAmount} (Pay on Counter). Tap to view & start preparing!`
    : `Takeaway se naya order aaya hai: ${dishList} | Total: ₹${order.totalAmount} (Pay on Counter). Tap to view & start preparing!`;

  return {
    title,
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: `yumm-order-${order.id}`,
    vibrate: [250, 120, 250, 120, 400],
    url: `/?adminOrder=${encodeURIComponent(order.id)}`,
    orderId: order.id,
    orderNumber: order.orderNumber,
  };
}

function broadcastAdminOrderEvent(order: Order): void {
  const chunk = `event: new-order\ndata: ${JSON.stringify({ order })}\n\n`;
  for (const client of adminOrderStreamClients) {
    try {
      client.write(chunk);
    } catch {
      adminOrderStreamClients.delete(client);
    }
  }
}

async function sendAdminWebPush(
  store: StoreData,
  order: Order,
): Promise<{ sent: number; failed: number }> {
  const subscriptions = store.adminPushSubscriptions || [];
  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0 };
  }

  const vapid = ensureVapidKeys(store);
  setVapidDetails('mailto:admin@theyummyumm.in', vapid.publicKey, vapid.privateKey);
  const payloadStr = JSON.stringify(buildAdminPushPayload(order));

  let sent = 0;
  let failed = 0;
  const surviving: WebPushSubscription[] = [];

  for (const sub of subscriptions) {
    try {
      await sendNotification(sub, payloadStr, {
        TTL: 300,
        urgency: 'high',
      });
      sent += 1;
      surviving.push(sub);
    } catch (err: unknown) {
      failed += 1;
      const statusCode =
        typeof err === 'object' && err !== null && 'statusCode' in err
          ? Number((err as { statusCode?: number }).statusCode)
          : 0;
      // Remove expired/unsubscribed endpoints (404 / 410)
      if (statusCode !== 404 && statusCode !== 410) {
        surviving.push(sub);
      }
    }
  }

  store.adminPushSubscriptions = surviving;
  return { sent, failed };
}

function getAdminWhatsappPhone(store: StoreData): string {
  const fromStore = normalizePhone(store.adminWhatsappPhone);
  if (fromStore) return fromStore;
  const fromEnv = normalizePhone(process.env.ADMIN_WHATSAPP_NUMBER);
  if (fromEnv) return fromEnv;
  return DEFAULT_ADMIN_WHATSAPP_PHONE;
}

function writeStore(data: StoreData): void {
  ensureDataDir();
  const tmpPath = path.resolve(DATA_DIR, `store.${process.pid}.${Date.now()}.tmp`);
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function normalizePhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/\D/g, '');
  const normalized = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (!/^\d{10}$/.test(normalized)) return null;
  return normalized;
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyScryptPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(keyHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyEnvPasscode(candidate: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function signAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      iat: Date.now(),
      exp: Date.now() + 12 * 60 * 60 * 1000,
    }),
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return false;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

const ADMIN_SESSION_COOKIE = 'yumm_admin_session';

function parseCookies(req: Request): Record<string, string> {
  const rawCookie = req.headers.cookie;
  if (!rawCookie) return {};
  const result: Record<string, string> = {};
  for (const part of rawCookie.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function isRequestHttps(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || forwardedProto.split(',').some((p) => p.trim() === 'https');
}

function setAdminSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = isRequestHttps(req);
  const parts = [
    `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${12 * 60 * 60}`,
  ];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function clearAdminSessionCookie(req: Request, res: Response): void {
  const isHttps = isRequestHttps(req);
  const parts = [`${ADMIN_SESSION_COOKIE}=`, 'Path=/', 'HttpOnly', 'Max-Age=0'];
  if (isHttps) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

function isCsrfSafeForCookieAuth(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  if (req.headers['x-requested-with']) return true;
  const origin = req.headers.origin;
  const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (origin && expectedHost) {
    try {
      return new URL(origin).host === expectedHost;
    } catch {
      return false;
    }
  }
  return false;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const bearerToken = header.slice('Bearer '.length).trim();
    if (verifyAdminToken(bearerToken)) {
      next();
      return;
    }
    res.status(401).json({ error: 'Invalid or expired admin session.' });
    return;
  }

  const cookies = parseCookies(req);
  const cookieToken = cookies[ADMIN_SESSION_COOKIE];
  if (cookieToken && verifyAdminToken(cookieToken)) {
    if (!isCsrfSafeForCookieAuth(req)) {
      res.status(403).json({ error: 'Cross-site state change blocked.' });
      return;
    }
    next();
    return;
  }

  res.status(401).json({ error: 'Admin authentication required.' });
}

function isSafeWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function formatIstTimestamp(iso: string): string {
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

function resolveAbsoluteMediaUrl(rawPath: string, req?: Request): string {
  if (/^https?:\/\//i.test(rawPath)) return rawPath;
  const normalizedPath = rawPath.startsWith('/') ? rawPath : `/${rawPath}`;
  const envAppUrl = process.env.APP_URL?.trim();
  if (envAppUrl && envAppUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(envAppUrl)) {
    return `${envAppUrl.replace(/\/+$/, '')}${normalizedPath}`;
  }
  const host = req?.get('host');
  if (req && host) {
    const proto = req.get('x-forwarded-proto')?.split(',')[0]?.trim() || req.protocol || 'https';
    return `${proto}://${host}${normalizedPath}`;
  }
  return `http://localhost:${PORT}${normalizedPath}`;
}

function collectOrderDishImages(order: Order): WhatsAppDishImage[] {
  const seen = new Set<string>();
  const result: WhatsAppDishImage[] = [];
  const menuById = new Map(MENU_ITEMS.map((m) => [m.id, m]));

  for (const item of order.items) {
    let imageUrl = item.imageUrl;
    if (!imageUrl) {
      const catalogItem = menuById.get(item.menuItemId);
      if (catalogItem) {
        imageUrl = getDishVisual(catalogItem).src;
      }
    }
    if (!imageUrl) continue;
    const dedupeKey = `${item.name}::${imageUrl}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    result.push({
      name: item.name,
      portion: item.portion,
      imageUrl,
    });
  }
  return result;
}

function formatOrderedDishNamesList(order: Order): string {
  return order.items
    .map((item) => `${item.quantity}x ${item.name} (${item.portion})`)
    .join(', ');
}

function buildOrderMessageLines(
  order: Order,
  role: 'customer' | 'admin',
  req?: Request,
): string[] {
  const tableLine =
    order.orderType === 'Dine-In'
      ? `Table No.: #${order.tableNumber || 'N/A'} (This order is Table No. ${order.tableNumber || 'N/A'})`
      : 'Table No.: N/A — Takeaway';

  const locationSummary =
    order.orderType === 'Dine-In'
      ? `Dine-In Table #${order.tableNumber || 'N/A'}`
      : 'Takeaway';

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

  const dishImages = collectOrderDishImages(order);
  const dishImageLines = dishImages.map(
    (img) => `• ${img.name} (${img.portion}): ${resolveAbsoluteMediaUrl(img.imageUrl, req)}`,
  );

  if (role === 'admin') {
    return [
      'NEW ORDER AYA HAI — The Yumm Yumm',
      '----------------------------------------',
      `Order ID: #${order.orderNumber}`,
      `Date & Time: ${formatIstTimestamp(order.createdAt)} IST`,
      `Order Type: ${order.orderType}`,
      tableLine,
      `Customer: ${order.customerName} | +91 ${order.whatsappPhone}`,
      `Payment Mode: ${paymentLabel}`,
      `Total Amount: ₹${order.totalAmount}`,
      '----------------------------------------',
      'ORDERED ITEMS:',
      ...itemsLines,
      ...(dishImageLines.length > 0
        ? ['----------------------------------------', 'DISH IMAGES:', ...dishImageLines]
        : []),
    ];
  }

  const dishNamesList = formatOrderedDishNamesList(order);
  return [
    `Thank you for ordering at The Yumm Yumm, please wait a few minutes! Your order (#${order.orderNumber}) for ${dishNamesList} (${locationSummary}) has been received. Total: ₹${order.totalAmount} (Pay on Counter).`,
    '----------------------------------------',
    `Order ID: #${order.orderNumber}`,
    `Date & Time: ${formatIstTimestamp(order.createdAt)} IST`,
    `Order Type: ${locationSummary}`,
    `Customer: ${order.customerName} | +91 ${order.whatsappPhone}`,
    `Payment Mode: ${paymentLabel}`,
    'ORDERED ITEMS:',
    ...itemsLines,
    `Total Amount: ₹${order.totalAmount}`,
  ];
}

function buildPaymentDoneWhatsAppMessage(order: Order): string {
  const dishNamesList = formatOrderedDishNamesList(order);
  return [
    `Thank you for dining with The Yumm Yumm! Your payment of ₹${order.totalAmount} for Order #${order.orderNumber} (${dishNamesList}) has been received. Have a nice day!`,
    '----------------------------------------',
    'The Yumm Yumm · 124/A-1, Katwaria Sarai, New Delhi 110016 · 080760 20481',
  ].join('\n');
}

function buildWhatsAppMessage(order: Order, req?: Request): string {
  return buildOrderMessageLines(order, 'customer', req).join('\n');
}

function buildAdminOrderWhatsAppMessage(order: Order, req?: Request): string {
  return buildOrderMessageLines(order, 'admin', req).join('\n');
}

async function sendWhatsAppPayload(
  recipientPhone10: string,
  message: string,
  order: Order,
  recipientRole: 'customer' | 'admin',
  req?: Request,
  options?: { includeMedia?: boolean },
): Promise<WhatsAppDispatchResult> {
  const includeMedia = options?.includeMedia ?? true;
  const dishImages = includeMedia ? collectOrderDishImages(order) : [];
  const absoluteMediaUrls = includeMedia
    ? Array.from(new Set(dishImages.map((img) => resolveAbsoluteMediaUrl(img.imageUrl, req))))
    : [];
  const waLink = `https://wa.me/91${recipientPhone10}?text=${encodeURIComponent(message)}`;
  const dispatchedAt = new Date().toISOString();

  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom = process.env.TWILIO_WHATSAPP_FROM?.trim();

  if (twilioSid && twilioToken && twilioFrom) {
    try {
      const fromAddr = twilioFrom.startsWith('whatsapp:') ? twilioFrom : `whatsapp:${twilioFrom}`;
      const toAddr = `whatsapp:+91${recipientPhone10}`;
      const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
      const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`;

      const textBody = new URLSearchParams({
        From: fromAddr,
        To: toAddr,
        Body: message,
      });
      if (absoluteMediaUrls.length === 1) {
        textBody.append('MediaUrl', absoluteMediaUrls[0]);
      }

      const resp = await fetch(twilioUrl, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: textBody.toString(),
      });

      if (resp.ok) {
        // When multiple dishes are ordered, send a dedicated WhatsApp media message per dish image
        if (absoluteMediaUrls.length > 1) {
          for (const dishImg of dishImages.slice(0, 10)) {
            const mediaParams = new URLSearchParams({
              From: fromAddr,
              To: toAddr,
              Body: `${dishImg.name} (${dishImg.portion}) — Order #${order.orderNumber}`,
              MediaUrl: resolveAbsoluteMediaUrl(dishImg.imageUrl, req),
            });
            await fetch(twilioUrl, {
              method: 'POST',
              headers: {
                Authorization: `Basic ${auth}`,
                'Content-Type': 'application/x-www-form-urlencoded',
              },
              body: mediaParams.toString(),
            }).catch(() => {});
          }
        }
        return {
          sent: true,
          provider: 'twilio',
          message,
          waLink,
          mediaUrls: absoluteMediaUrls,
          dishImages,
          dispatchedAt,
        };
      }
    } catch {
      // Fall through cleanly to preview/waLink fallback
    }
  }

  const webhookUrl = process.env.WHATSAPP_BUSINESS_API_URL?.trim();
  const webhookToken = process.env.WHATSAPP_BUSINESS_TOKEN?.trim();
  if (webhookUrl && isSafeWebhookUrl(webhookUrl)) {
    try {
      const resp = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(webhookToken ? { Authorization: `Bearer ${webhookToken}` } : {}),
        },
        body: JSON.stringify({
          to: `+91${recipientPhone10}`,
          recipientRole,
          restaurantName: 'The Yumm Yumm',
          orderId: order.id,
          orderNumber: order.orderNumber,
          orderType: order.orderType,
          tableNumber: order.tableNumber || null,
          customerName: order.customerName,
          customerPhone: `+91${order.whatsappPhone}`,
          items: order.items.map((it) => ({
            name: it.name,
            portion: it.portion,
            qty: it.quantity,
            price: it.unitPrice,
            lineTotal: it.lineTotal,
            imageUrl: it.imageUrl ? resolveAbsoluteMediaUrl(it.imageUrl, req) : null,
          })),
          mediaUrls: absoluteMediaUrls,
          subtotal: order.subtotal,
          taxAmount: order.taxAmount,
          totalAmount: order.totalAmount,
          paymentStatus: order.paymentStatus,
          message,
        }),
      });
      if (resp.ok) {
        return {
          sent: true,
          provider: 'webhook',
          message,
          waLink,
          mediaUrls: absoluteMediaUrls,
          dishImages,
          dispatchedAt,
        };
      }
    } catch {
      // Fall through cleanly to preview/waLink fallback
    }
  }

  return {
    sent: true,
    provider: 'preview',
    message,
    waLink,
    mediaUrls: absoluteMediaUrls,
    dishImages,
    dispatchedAt,
  };
}

function appendWhatsappLog(
  store: StoreData,
  order: Order,
  recipientRole: 'admin' | 'customer',
  recipientPhone: string,
  dispatch: WhatsAppDispatchResult,
  eventType?: WhatsAppLogEntry['eventType'],
): void {
  const resolvedEventType: WhatsAppLogEntry['eventType'] =
    eventType ||
    (recipientRole === 'admin' ? 'admin_new_order' : 'customer_order_confirmation');
  const entry: WhatsAppLogEntry = {
    id: `wa_${crypto.randomUUID().slice(0, 8)}`,
    orderId: order.id,
    orderNumber: order.orderNumber,
    recipientRole,
    eventType: resolvedEventType,
    recipientPhone,
    provider: dispatch.provider,
    message: dispatch.message,
    mediaUrls: dispatch.mediaUrls || [],
    dishImages: dispatch.dishImages || [],
    waLink: dispatch.waLink,
    createdAt: dispatch.dispatchedAt,
  };
  store.whatsappLogs.unshift(entry);
}

async function triggerWhatsAppDispatch(
  order: Order,
  req?: Request,
): Promise<WhatsAppDispatchResult> {
  return sendWhatsAppPayload(
    order.whatsappPhone,
    buildWhatsAppMessage(order, req),
    order,
    'customer',
    req,
  );
}

async function triggerPaymentDoneWhatsAppDispatch(
  order: Order,
  req?: Request,
): Promise<WhatsAppDispatchResult> {
  return sendWhatsAppPayload(
    order.whatsappPhone,
    buildPaymentDoneWhatsAppMessage(order),
    order,
    'customer',
    req,
    { includeMedia: false },
  );
}

async function triggerAdminWhatsAppDispatch(
  order: Order,
  adminPhone10: string,
  req?: Request,
): Promise<WhatsAppDispatchResult> {
  return sendWhatsAppPayload(
    adminPhone10,
    buildAdminOrderWhatsAppMessage(order, req),
    order,
    'admin',
    req,
  );
}

function getOrCreateLoyaltyAccount(
  store: StoreData,
  phone: string,
  name?: string,
): LoyaltyAccount {
  const existing = store.loyaltyAccounts[phone];
  if (existing) {
    if (name && !existing.name) existing.name = name;
    existing.rewardAvailable = existing.points >= LOYALTY_POINTS_PER_REWARD;
    return existing;
  }
  const created: LoyaltyAccount = {
    phone,
    name: name || 'Guest',
    points: 0,
    lifetimePointsEarned: 0,
    lifetimeSpent: 0,
    rewardAvailable: false,
    transactions: [],
    updatedAt: new Date().toISOString(),
  };
  store.loyaltyAccounts[phone] = created;
  return created;
}

function creditOrderLoyaltyPoints(store: StoreData, order: Order): void {
  if (order.pointsCredited) return;
  const account = getOrCreateLoyaltyAccount(
    store,
    order.whatsappPhone,
    order.customerName,
  );
  account.name = order.customerName || account.name;
  account.lifetimeSpent += order.totalAmount;
  if (order.pointsEarned > 0) {
    account.points += order.pointsEarned;
    account.lifetimePointsEarned += order.pointsEarned;
    account.transactions.unshift({
      id: `tx_${crypto.randomUUID().slice(0, 8)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      type: 'earn',
      points: order.pointsEarned,
      amountSpent: order.totalAmount,
      description: `Earned ${order.pointsEarned} pt${order.pointsEarned === 1 ? '' : 's'} on Order #${order.orderNumber} (₹${order.totalAmount})`,
      createdAt: new Date().toISOString(),
    });
  }
  account.rewardAvailable = account.points >= LOYALTY_POINTS_PER_REWARD;
  account.updatedAt = new Date().toISOString();
  order.pointsCredited = true;
}

function computeFeedbackSummary(feedbacks: FeedbackEntry[]): FeedbackSummary {
  const totalFeedbacks = feedbacks.length;
  if (totalFeedbacks === 0) {
    return {
      totalFeedbacks: 0,
      averageRating: 0,
      fiveStarCount: 0,
      lowRatingCount: 0,
    };
  }
  let ratingSum = 0;
  let fiveStarCount = 0;
  let lowRatingCount = 0;
  for (const fb of feedbacks) {
    ratingSum += fb.rating;
    if (fb.rating === 5) fiveStarCount += 1;
    if (fb.rating <= 3) lowRatingCount += 1;
  }
  return {
    totalFeedbacks,
    averageRating: Math.round((ratingSum / totalFeedbacks) * 10) / 10,
    fiveStarCount,
    lowRatingCount,
  };
}

function getIstDateKey(isoTimestamp: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(isoTimestamp));
}

function shiftIstDateKey(istDateKey: string, deltaDays: number): string {
  const [y, m, d] = istDateKey.split('-').map(Number);
  const utc = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  return utc.toISOString().slice(0, 10);
}

function createServerValidatedOrder(
  store: StoreData,
  body: Record<string, unknown>,
): { error?: { status: number; message: string }; order?: Order; loyaltyAccount?: LoyaltyAccount } {
  const customerName = sanitizeText(body.customerName, 80);
  const whatsappPhone = normalizePhone(body.whatsappPhone);
  const orderType = body.orderType as OrderType;
  const tableNumber = sanitizeText(body.tableNumber, 24);
  const rawRewardCount = Number(body.redeemRewardCount);
  const requestedRewards =
    Number.isFinite(rawRewardCount) && rawRewardCount > 0
      ? Math.min(10, Math.floor(rawRewardCount))
      : body.redeemLoyalty
        ? 1
        : 0;
  const rawItems = Array.isArray(body.items) ? (body.items as OrderItemInput[]) : [];

  if (!customerName) {
    return { error: { status: 400, message: 'Customer name is required.' } };
  }
  if (!whatsappPhone) {
    return {
      error: { status: 400, message: 'A valid 10-digit WhatsApp mobile number is required.' },
    };
  }
  if (!VALID_ORDER_TYPES.includes(orderType)) {
    return {
      error: { status: 400, message: 'Select Dine-In or Takeaway.' },
    };
  }
  if (orderType === 'Dine-In' && !tableNumber) {
    return {
      error: { status: 400, message: 'Table Number is required for Dine-In orders.' },
    };
  }
  if (rawItems.length === 0) {
    return { error: { status: 400, message: 'Your cart is empty.' } };
  }

  const menuById = new Map(MENU_ITEMS.map((item) => [item.id, item]));
  const lineItems: OrderLineItem[] = [];

  for (const entry of rawItems) {
    if (!entry || typeof entry.menuItemId !== 'string') {
      return { error: { status: 400, message: 'Invalid item in cart.' } };
    }
    const dish = menuById.get(entry.menuItemId);
    if (!dish) {
      return { error: { status: 400, message: `Unknown menu item: ${entry.menuItemId}` } };
    }
    if (store.unavailableItems[dish.id]) {
      return { error: { status: 400, message: `${dish.name} is currently sold out.` } };
    }
    const quantity = Number(entry.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      return { error: { status: 400, message: `Invalid quantity for ${dish.name}.` } };
    }

    let unitPrice: number | undefined;
    if (entry.portion === 'Half') unitPrice = dish.priceHalf;
    else if (entry.portion === 'Full') unitPrice = dish.priceFull;
    else unitPrice = dish.priceSingle ?? dish.priceFull ?? dish.priceHalf;

    if (typeof unitPrice !== 'number') {
      return { error: { status: 400, message: `Invalid portion selected for ${dish.name}.` } };
    }

    lineItems.push({
      menuItemId: dish.id,
      name: dish.name,
      portion: entry.portion,
      unitPrice,
      quantity,
      lineTotal: unitPrice * quantity,
      imageUrl: getDishVisual(dish).src,
      ...(typeof entry.notes === 'string' && entry.notes.trim()
        ? { notes: entry.notes.trim().slice(0, 140) }
        : {}),
    });
  }

  const subtotal = lineItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const loyaltyAccount = getOrCreateLoyaltyAccount(
    store,
    whatsappPhone,
    customerName,
  );
  loyaltyAccount.name = customerName;

  let loyaltyDiscountApplied = false;
  let loyaltyDiscountPercent = 0;
  let loyaltyDiscountAmount = 0;
  let pointsRedeemed = 0;

  if (requestedRewards > 0) {
    const requiredPoints = requestedRewards * LOYALTY_POINTS_PER_REWARD;
    if (loyaltyAccount.points < requiredPoints) {
      return {
        error: {
          status: 400,
          message: `${requiredPoints.toLocaleString('en-IN')} loyalty points are required for this reward (1,000 pts = 10% OFF).`,
        },
      };
    }
    loyaltyDiscountApplied = true;
    loyaltyDiscountPercent = Math.min(
      100,
      requestedRewards * LOYALTY_DISCOUNT_PERCENT_PER_REWARD,
    );
    loyaltyDiscountAmount = Math.round(subtotal * (loyaltyDiscountPercent / 100));
    pointsRedeemed = requiredPoints;
    loyaltyAccount.points -= requiredPoints;
    loyaltyAccount.rewardAvailable = loyaltyAccount.points >= LOYALTY_POINTS_PER_REWARD;
  }

  const discountedSubtotal = Math.max(0, subtotal - loyaltyDiscountAmount);
  const taxAmount = Math.round(discountedSubtotal * 0.05);
  const totalAmount = discountedSubtotal + taxAmount;
  const pointsEarned = Math.floor(totalAmount / 100);

  const orderNumber = `TY-${store.orderSequence}`;
  store.orderSequence += 1;
  const now = new Date().toISOString();

  const order: Order = {
    id: `ord_${crypto.randomUUID().slice(0, 10)}`,
    orderNumber,
    customerName,
    whatsappPhone,
    orderType,
    ...(orderType === 'Dine-In' ? { tableNumber } : {}),
    items: lineItems,
    subtotal,
    loyaltyDiscountApplied,
    ...(loyaltyDiscountApplied ? { loyaltyDiscountPercent } : {}),
    loyaltyDiscountAmount,
    taxAmount,
    totalAmount,
    pointsEarned,
    pointsRedeemed,
    pointsCredited: false,
    paymentMethod: 'Pay on Counter',
    paymentStatus: 'Pay on Counter (Pending at Counter)',
    status: 'Order Placed',
    orderedAt: now,
    retentionPolicy: RETENTION_POLICY_VALUE,
    createdAt: now,
    updatedAt: now,
  };

  if (loyaltyDiscountApplied) {
    loyaltyAccount.transactions.unshift({
      id: `tx_${crypto.randomUUID().slice(0, 8)}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      type: 'redeem',
      points: -pointsRedeemed,
      amountSpent: order.totalAmount,
      description: `Redeemed ${pointsRedeemed.toLocaleString('en-IN')} pts for ${loyaltyDiscountPercent}% OFF (-₹${loyaltyDiscountAmount}) on Order #${order.orderNumber}`,
      createdAt: now,
    });
    loyaltyAccount.updatedAt = now;
  }

  return { order, loyaltyAccount };
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Public menu availability endpoint
  app.get('/api/menu-availability', (_req, res) => {
    const store = readStore();
    const unavailableIds = Object.keys(store.unavailableItems).filter(
      (id) => store.unavailableItems[id],
    );
    res.json({ unavailableIds });
  });

  // Loyalty account lookup
  app.get('/api/loyalty/:phone', (req, res) => {
    const phone = normalizePhone(req.params.phone);
    if (!phone) {
      res.status(400).json({ error: 'Enter a valid 10-digit mobile number.' });
      return;
    }
    const store = readStore();
    const account = store.loyaltyAccounts[phone];
    if (!account) {
      res.json({
        account: {
          phone,
          name: '',
          points: 0,
          lifetimePointsEarned: 0,
          lifetimeSpent: 0,
          rewardAvailable: false,
          transactions: [],
          updatedAt: new Date().toISOString(),
        } satisfies LoyaltyAccount,
        orders: [],
      });
      return;
    }
    account.rewardAvailable = account.points >= LOYALTY_POINTS_PER_REWARD;
    const customerOrders = store.orders
      .filter((o) => o.whatsappPhone === phone)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 15)
      .map(sanitizePublicOrder);
    res.json({ account, orders: customerOrders });
  });

  // Create or update user profile (never allows tampering with point balances)
  app.post('/api/loyalty/profile', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const phone = normalizePhone(body.phone);
    const name = sanitizeText(body.name, 80);
    const email = sanitizeText(body.email, 120);

    if (!phone) {
      res.status(400).json({ error: 'Please enter a valid 10-digit WhatsApp mobile number.' });
      return;
    }
    if (!name) {
      res.status(400).json({ error: 'Please enter your name.' });
      return;
    }

    const store = readStore();
    const account = getOrCreateLoyaltyAccount(store, phone, name);
    account.name = name;
    if (email) account.email = email;
    account.rewardAvailable = account.points >= LOYALTY_POINTS_PER_REWARD;
    account.updatedAt = new Date().toISOString();
    writeStore(store);

    const customerOrders = store.orders
      .filter((o) => o.whatsappPhone === phone)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 15)
      .map(sanitizePublicOrder);
    res.json({ account, orders: customerOrders });
  });

  // Public Customer Feedback submission (long-term retention, no auto-deletion)
  app.post('/api/feedback', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const customerName = sanitizeText(body.customerName, 80);
    const rawPhone = sanitizeText(body.customerPhone, 20);
    const customerPhone = rawPhone ? normalizePhone(rawPhone) : undefined;
    const ratingNum = Number(body.rating);
    const orderId = sanitizeText(body.orderId, 40).replace(/^#/, '');
    const tableNumber = sanitizeText(body.tableNumber, 24);
    const message = sanitizeText(body.message, 1000);

    if (!customerName) {
      res.status(400).json({ error: 'Your name is required to submit feedback.' });
      return;
    }
    if (rawPhone && !customerPhone) {
      res.status(400).json({ error: 'Enter a valid 10-digit mobile number or leave it blank.' });
      return;
    }
    if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      res.status(400).json({ error: 'Please select a rating between 1 and 5 stars.' });
      return;
    }
    if (!message || message.length < 3) {
      res.status(400).json({ error: 'Please write a short feedback message.' });
      return;
    }

    const store = readStore();
    const entry: FeedbackEntry = {
      id: `fb_${crypto.randomUUID().slice(0, 10)}`,
      customerName,
      ...(customerPhone ? { customerPhone } : {}),
      rating: ratingNum as 1 | 2 | 3 | 4 | 5,
      ...(orderId ? { orderId } : {}),
      ...(tableNumber ? { tableNumber } : {}),
      message,
      submittedAt: new Date().toISOString(),
    };

    store.feedbacks.unshift(entry);
    writeStore(store);

    res.status(201).json({ ok: true, feedback: entry });
  });

  // Create order with server-side price & loyalty computation (Pay on Counter only)
  app.post('/api/orders', async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const store = readStore();
    const built = createServerValidatedOrder(store, body);
    if (built.error || !built.order || !built.loyaltyAccount) {
      res.status(built.error?.status || 400).json({ error: built.error?.message || 'Invalid order.' });
      return;
    }

    const { order, loyaltyAccount } = built;

    const adminPhone = getAdminWhatsappPhone(store);
    order.adminWhatsappDispatch = await triggerAdminWhatsAppDispatch(order, adminPhone, req);
    appendWhatsappLog(
      store,
      order,
      'admin',
      adminPhone,
      order.adminWhatsappDispatch,
      'admin_new_order',
    );
    order.whatsappDispatch = await triggerWhatsAppDispatch(order, req);
    appendWhatsappLog(
      store,
      order,
      'customer',
      order.whatsappPhone,
      order.whatsappDispatch,
      'customer_order_confirmation',
    );

    store.orders.unshift(order);
    upsertOrderHistory(store, order);
    await sendAdminWebPush(store, order);
    writeStore(store);

    broadcastAdminOrderEvent(order);

    res.status(201).json({ order: sanitizePublicOrder(order), loyaltyAccount });
  });

  // Dedicated Protected Admin WhatsApp Notification Endpoint
  app.post('/api/notify-admin-whatsapp', requireAdmin, async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const rawOrderId = sanitizeText(body.orderId, 64);
    const store = readStore();
    const existingOrder = rawOrderId
      ? store.orders.find((o) => o.id === rawOrderId || o.orderNumber === rawOrderId)
      : undefined;

    let targetOrder: Order;
    if (existingOrder) {
      targetOrder = existingOrder;
    } else {
      const orderType = (body.orderType as OrderType) || 'Dine-In';
      const tableNumber = sanitizeText(body.tableNumber, 24);
      const customerName = sanitizeText(body.customerName, 80);
      const customerPhone = normalizePhone(body.customerPhone);
      const rawItems = Array.isArray(body.items) ? (body.items as Array<Record<string, unknown>>) : [];
      if (!customerName || !customerPhone || rawItems.length === 0) {
        res.status(400).json({ error: 'orderId or valid order payload is required.' });
        return;
      }
      const menuById = new Map(MENU_ITEMS.map((m) => [m.id, m]));
      const parsedItems: OrderLineItem[] = rawItems.map((entry, idx) => {
        const menuItemId = sanitizeText(entry.menuItemId, 60) || `custom-${idx}`;
        const catalogDish = menuById.get(menuItemId);
        const name = sanitizeText(entry.name, 100) || catalogDish?.name || `Dish #${idx + 1}`;
        const portionRaw = sanitizeText(entry.portion, 20);
        const portion =
          portionRaw === 'Half' || portionRaw === 'Full' || portionRaw === 'Piece'
            ? portionRaw
            : 'Single';
        const qty = Math.max(1, Math.min(50, Number(entry.qty ?? entry.quantity ?? 1) || 1));
        const unitPrice = Math.max(0, Number(entry.price ?? entry.unitPrice ?? 0) || 0);
        const imageUrl =
          sanitizeText(entry.imageUrl, 300) || (catalogDish ? getDishVisual(catalogDish).src : undefined);
        return {
          menuItemId,
          name,
          portion,
          unitPrice,
          quantity: qty,
          lineTotal: unitPrice * qty,
          ...(imageUrl ? { imageUrl } : {}),
          ...(typeof entry.notes === 'string' && entry.notes.trim()
            ? { notes: entry.notes.trim().slice(0, 140) }
            : {}),
        };
      });
      const subtotal = parsedItems.reduce((sum, it) => sum + it.lineTotal, 0);
      const taxAmount = Math.round(subtotal * 0.05);
      const totalAmount = Number(body.totalAmount) >= 0 ? Number(body.totalAmount) : subtotal + taxAmount;
      const paymentStatus: PaymentStatus =
        body.paymentStatus === 'Paid at Counter' || body.paymentStatus === 'Paid'
          ? 'Paid at Counter'
          : 'Pay on Counter (Pending at Counter)';
      const paymentMethod: PaymentMethod = 'Pay on Counter';

      targetOrder = {
        id: rawOrderId || `wa_ord_${crypto.randomUUID().slice(0, 8)}`,
        orderNumber: rawOrderId || `TY-${store.orderSequence}`,
        customerName,
        whatsappPhone: customerPhone,
        orderType: VALID_ORDER_TYPES.includes(orderType) ? orderType : 'Dine-In',
        ...(orderType === 'Dine-In' ? { tableNumber: tableNumber || 'N/A' } : {}),
        items: parsedItems,
        subtotal,
        loyaltyDiscountApplied: false,
        loyaltyDiscountAmount: 0,
        taxAmount,
        totalAmount,
        pointsEarned: Math.floor(totalAmount / 100),
        pointsRedeemed: 0,
        pointsCredited: false,
        paymentMethod,
        paymentStatus,
        status: 'Order Placed',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    const adminPhone = getAdminWhatsappPhone(store);
    const adminDispatch = await triggerAdminWhatsAppDispatch(targetOrder, adminPhone, req);
    appendWhatsappLog(store, targetOrder, 'admin', adminPhone, adminDispatch);
    if (existingOrder) {
      existingOrder.adminWhatsappDispatch = adminDispatch;
      existingOrder.updatedAt = new Date().toISOString();
      upsertOrderHistory(store, existingOrder);
    }
    writeStore(store);

    res.json({
      ok: true,
      orderNumber: targetOrder.orderNumber,
      adminWhatsappPhone: adminPhone,
      adminDispatch,
    });
  });

  // Dedicated Protected WhatsApp Order & Dish Image Endpoint
  app.post('/api/send-whatsapp-order', requireAdmin, async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const rawOrderId = sanitizeText(body.orderId, 64);
    const orderType = (body.orderType as OrderType) || 'Dine-In';
    const tableNumber = sanitizeText(body.tableNumber, 24);
    const customerName = sanitizeText(body.customerName, 80);
    const customerPhone = normalizePhone(body.customerPhone);
    const rawItems = Array.isArray(body.items) ? (body.items as Array<Record<string, unknown>>) : [];
    const recipientRole =
      body.recipientRole === 'admin' || body.recipientRole === 'customer'
        ? body.recipientRole
        : 'both';

    const store = readStore();
    const existingOrder = rawOrderId
      ? store.orders.find((o) => o.id === rawOrderId || o.orderNumber === rawOrderId)
      : undefined;

    let targetOrder: Order;
    if (existingOrder) {
      targetOrder = existingOrder;
    } else {
      if (!customerName) {
        res.status(400).json({ error: 'customerName is required.' });
        return;
      }
      if (!customerPhone) {
        res.status(400).json({ error: 'A valid 10-digit customerPhone is required.' });
        return;
      }
      if (!VALID_ORDER_TYPES.includes(orderType)) {
        res.status(400).json({ error: 'Valid orderType is required.' });
        return;
      }
      if (orderType === 'Dine-In' && !tableNumber) {
        res.status(400).json({ error: 'tableNumber is required for Dine-In.' });
        return;
      }
      if (rawItems.length === 0) {
        res.status(400).json({ error: 'At least one ordered item is required.' });
        return;
      }

      const parsedItems: OrderLineItem[] = rawItems.map((entry, idx) => {
        const name = sanitizeText(entry.name, 100) || `Dish #${idx + 1}`;
        const portionRaw = sanitizeText(entry.portion, 20);
        const portion =
          portionRaw === 'Half' || portionRaw === 'Full' || portionRaw === 'Piece'
            ? portionRaw
            : 'Single';
        const qty = Math.max(1, Math.min(50, Number(entry.qty ?? entry.quantity ?? 1) || 1));
        const unitPrice = Math.max(0, Number(entry.price ?? entry.unitPrice ?? 0) || 0);
        const imageUrl = sanitizeText(entry.imageUrl, 300) || undefined;
        return {
          menuItemId: sanitizeText(entry.menuItemId, 60) || `custom-${idx}`,
          name,
          portion,
          unitPrice,
          quantity: qty,
          lineTotal: unitPrice * qty,
          ...(imageUrl ? { imageUrl } : {}),
        };
      });

      const computedSubtotal = parsedItems.reduce((sum, it) => sum + it.lineTotal, 0);
      const subtotal = Number(body.subtotal) >= 0 ? Number(body.subtotal) : computedSubtotal;
      const taxAmount =
        Number(body.taxAmount) >= 0 ? Number(body.taxAmount) : Math.round(subtotal * 0.05);
      const totalAmount =
        Number(body.totalAmount) >= 0 ? Number(body.totalAmount) : subtotal + taxAmount;
      const paymentStatus: PaymentStatus =
        body.paymentStatus === 'Paid at Counter' || body.paymentStatus === 'Paid'
          ? 'Paid at Counter'
          : 'Pay on Counter (Pending at Counter)';

      targetOrder = {
        id: rawOrderId || `wa_ord_${crypto.randomUUID().slice(0, 8)}`,
        orderNumber: rawOrderId || `TY-${store.orderSequence}`,
        customerName,
        whatsappPhone: customerPhone,
        orderType,
        ...(orderType === 'Dine-In' ? { tableNumber } : {}),
        items: parsedItems,
        subtotal,
        loyaltyDiscountApplied: false,
        loyaltyDiscountAmount: 0,
        taxAmount,
        totalAmount,
        pointsEarned: Math.floor(totalAmount / 100),
        pointsRedeemed: 0,
        pointsCredited: false,
        paymentMethod: 'Pay on Counter',
        paymentStatus,
        status: 'Order Placed',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    const adminPhone = getAdminWhatsappPhone(store);
    let adminDispatch: WhatsAppDispatchResult | undefined;
    let customerDispatch: WhatsAppDispatchResult | undefined;

    if (recipientRole === 'admin' || recipientRole === 'both') {
      adminDispatch = await triggerAdminWhatsAppDispatch(targetOrder, adminPhone, req);
      appendWhatsappLog(store, targetOrder, 'admin', adminPhone, adminDispatch);
      if (existingOrder) existingOrder.adminWhatsappDispatch = adminDispatch;
    }

    if (recipientRole === 'customer' || recipientRole === 'both') {
      customerDispatch = await triggerWhatsAppDispatch(targetOrder, req);
      appendWhatsappLog(
        store,
        targetOrder,
        'customer',
        targetOrder.whatsappPhone,
        customerDispatch,
      );
      if (existingOrder) existingOrder.whatsappDispatch = customerDispatch;
    }

    if (existingOrder) {
      existingOrder.updatedAt = new Date().toISOString();
      upsertOrderHistory(store, existingOrder);
    }
    writeStore(store);

    res.json({
      ok: true,
      orderNumber: targetOrder.orderNumber,
      adminWhatsappPhone: adminPhone,
      adminDispatch,
      customerDispatch,
    });
  });

  // Public Order Tracking by Order Number or 10-digit WhatsApp Phone
  app.get('/api/orders/track', (req, res) => {
    const rawQuery = sanitizeText(req.query.query, 64);
    if (!rawQuery) {
      res.status(400).json({ error: 'Enter an Order ID (e.g. TY-1001) or 10-digit WhatsApp number.' });
      return;
    }

    const store = readStore();
    const normalizedPhone = normalizePhone(rawQuery);
    const upperQuery = rawQuery.replace(/^#/, '').toUpperCase();

    const matches = store.orders
      .filter((o) => {
        if (normalizedPhone && o.whatsappPhone === normalizedPhone) return true;
        const orderNum = o.orderNumber.toUpperCase();
        return orderNum === upperQuery || orderNum === `TY-${upperQuery}` || o.id.toUpperCase() === upperQuery;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(sanitizePublicOrder);

    res.json({ orders: matches });
  });

  // Contact form submission
  app.post('/api/contact', (req, res) => {
    const body = req.body as Record<string, unknown>;
    const name = sanitizeText(body.name, 80);
    const phone = normalizePhone(body.phone);
    const email = sanitizeText(body.email, 120);
    const subject = sanitizeText(body.subject, 120) || 'General Inquiry';
    const message = sanitizeText(body.message, 1000);

    if (!name || !message) {
      res.status(400).json({ error: 'Name and message are required.' });
      return;
    }
    if (!phone) {
      res.status(400).json({ error: 'Please provide a valid 10-digit mobile number.' });
      return;
    }

    const store = readStore();
    const submission: ContactSubmission = {
      id: `msg_${crypto.randomUUID().slice(0, 8)}`,
      name,
      phone,
      ...(email ? { email } : {}),
      subject,
      message,
      createdAt: new Date().toISOString(),
    };
    store.contacts.unshift(submission);
    writeStore(store);
    res.status(201).json({ submission });
  });

  // Admin auth status
  app.get('/api/admin/auth-status', (_req, res) => {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      res.json({ configured: true, mode: 'env' });
      return;
    }
    const store = readStore();
    if (store.adminCredentialHash) {
      res.json({ configured: true, mode: 'claimed' });
      return;
    }
    res.json({ configured: false, mode: 'unclaimed' });
  });

  // Persistent Admin session restore check (reads HttpOnly cookie only)
  app.get('/api/admin/session', (req, res) => {
    const cookies = parseCookies(req);
    const cookieToken = cookies[ADMIN_SESSION_COOKIE];
    if (!cookieToken || !verifyAdminToken(cookieToken)) {
      res.json({ authenticated: false });
      return;
    }
    const refreshedToken = signAdminToken();
    setAdminSessionCookie(req, res, refreshedToken);
    res.json({ authenticated: true, token: refreshedToken });
  });

  // First-run admin passcode claim (only when ADMIN_PASSCODE is unset & unclaimed)
  app.post('/api/admin/claim', (req, res) => {
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      res.status(403).json({ error: 'Admin passcode is configured via environment settings.' });
      return;
    }
    const store = readStore();
    if (store.adminCredentialHash) {
      res.status(403).json({ error: 'Admin passcode has already been claimed.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 64) {
      res.status(400).json({ error: 'Passcode must be between 6 and 64 characters.' });
      return;
    }
    store.adminCredentialHash = hashPassword(passcode);
    writeStore(store);
    const token = signAdminToken();
    setAdminSessionCookie(req, res, token);
    res.status(201).json({ token });
  });

  // Admin login
  app.post('/api/admin/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Passcode is required.' });
      return;
    }
    const envPass = process.env.ADMIN_PASSCODE?.trim();
    if (envPass) {
      if (!verifyEnvPasscode(passcode, envPass)) {
        res.status(401).json({ error: 'Incorrect admin passcode.' });
        return;
      }
      const token = signAdminToken();
      setAdminSessionCookie(req, res, token);
      res.json({ token });
      return;
    }
    const store = readStore();
    if (!store.adminCredentialHash) {
      res.status(400).json({ error: 'No admin passcode configured yet. Set one up first.' });
      return;
    }
    if (!verifyScryptPassword(passcode, store.adminCredentialHash)) {
      res.status(401).json({ error: 'Incorrect admin passcode.' });
      return;
    }
    const token = signAdminToken();
    setAdminSessionCookie(req, res, token);
    res.json({ token });
  });

  // Admin logout
  app.post('/api/admin/logout', (req, res) => {
    clearAdminSessionCookie(req, res);
    res.json({ ok: true });
  });

  // Protected Admin dashboard state
  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    const store = readStore();
    const todayIst = getIstDateKey(new Date().toISOString());
    const todayOrders = store.orders.filter((o) => getIstDateKey(o.createdAt) === todayIst);

    const todayRevenue = todayOrders
      .filter((o) => o.paymentStatus === 'Paid at Counter')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const totalRevenueAll = store.orders
      .filter((o) => o.paymentStatus === 'Paid at Counter')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const activeKitchenCount = store.orders.filter(
      (o) => o.status !== 'Served / Picked Up',
    ).length;
    const paidCounterCount = store.orders.filter(
      (o) => o.paymentStatus === 'Paid at Counter',
    ).length;

    const feedbackSummary = computeFeedbackSummary(store.feedbacks);

    res.json({
      orders: store.orders,
      contacts: store.contacts,
      feedbacks: store.feedbacks,
      feedbackSummary,
      whatsappLogs: store.whatsappLogs,
      unavailableIds: Object.keys(store.unavailableItems).filter(
        (id) => store.unavailableItems[id],
      ),
      adminWhatsappPhone: getAdminWhatsappPhone(store),
      metrics: {
        todayRevenue,
        totalRevenueAll,
        todayOrderCount: todayOrders.length,
        totalOrderCount: store.orders.length,
        activeKitchenCount,
        paidCounterCount,
      },
    });
  });

  // Protected Admin live orders alias
  app.get('/api/orders', requireAdmin, (_req, res) => {
    const store = readStore();
    res.json({ orders: store.orders });
  });

  // Protected Admin Customer Feedback Archive handler (shared between /api/admin/feedbacks & /api/feedback)
  const handleGetAdminFeedbacks = (req: Request, res: Response) => {
    const store = readStore();
    const q = sanitizeText(req.query.q, 80).toLowerCase();
    const ratingFilter = sanitizeText(req.query.rating, 16) || 'all';
    const summary = computeFeedbackSummary(store.feedbacks);

    const filtered = store.feedbacks.filter((fb) => {
      if (ratingFilter === '5' && fb.rating !== 5) return false;
      if (ratingFilter === '4' && fb.rating !== 4) return false;
      if (ratingFilter === 'low' && fb.rating > 3) return false;

      if (q) {
        const cleanQ = q.replace(/^#/, '');
        const matchesName = fb.customerName.toLowerCase().includes(q);
        const matchesPhone = fb.customerPhone ? fb.customerPhone.toLowerCase().includes(cleanQ) : false;
        const matchesOrder = fb.orderId ? fb.orderId.toLowerCase().includes(cleanQ) : false;
        const matchesTable = fb.tableNumber ? fb.tableNumber.toLowerCase().includes(cleanQ) : false;
        const matchesMsg = fb.message.toLowerCase().includes(q);
        if (!matchesName && !matchesPhone && !matchesOrder && !matchesTable && !matchesMsg) {
          return false;
        }
      }
      return true;
    });

    res.json({
      summary,
      feedbacks: filtered,
    });
  };

  // Protected Admin Customer Feedback Archive endpoints
  app.get('/api/admin/feedbacks', requireAdmin, handleGetAdminFeedbacks);
  app.get('/api/feedback', requireAdmin, handleGetAdminFeedbacks);

  // Protected Admin Permanent Order History Archive (10,000-Year Retention, No Auto-Purge)
  app.get('/api/orders/history', requireAdmin, (req, res) => {
    const store = readStore();
    const rawQuery = sanitizeText(req.query.q, 80).toLowerCase();
    const presetRaw = sanitizeText(req.query.preset, 20) || 'all';
    const preset = ['all', 'today', 'week', 'month', 'custom'].includes(presetRaw)
      ? presetRaw
      : 'all';
    const fromDate = sanitizeText(req.query.from, 16);
    const toDate = sanitizeText(req.query.to, 16);
    const orderTypeFilter = sanitizeText(req.query.orderType, 24) || 'all';
    const paymentStatusFilter = sanitizeText(req.query.paymentStatus, 48) || 'all';
    const rawLimit = sanitizeText(req.query.limit, 16);
    const exportAll = rawLimit === 'all';
    const parsedLimit = exportAll
      ? 10000
      : Math.max(1, Math.min(200, Number.parseInt(rawLimit || '25', 10) || 25));
    const parsedPage = exportAll ? 1 : Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);

    const todayIst = getIstDateKey(new Date().toISOString());
    const weekStartIst = shiftIstDateKey(todayIst, -6);
    const monthStartIst = `${todayIst.slice(0, 7)}-01`;

    // Merge store.orderHistory and store.orders so Day-1 archive is complete and deduplicated
    const mergedMap = new Map<string, Order>();
    for (const entry of store.orderHistory) {
      mergedMap.set(entry.id, entry);
    }
    for (const active of store.orders) {
      const existing = mergedMap.get(active.id);
      if (!existing || active.updatedAt > existing.updatedAt) {
        mergedMap.set(active.id, active);
      }
    }

    const allArchiveOrders = Array.from(mergedMap.values()).sort((a, b) =>
      (b.orderedAt || b.createdAt).localeCompare(a.orderedAt || a.createdAt),
    );

    const filtered = allArchiveOrders.filter((order) => {
      const orderIstDate = getIstDateKey(order.orderedAt || order.createdAt);

      if (preset === 'today' && orderIstDate !== todayIst) return false;
      if (preset === 'week' && (orderIstDate < weekStartIst || orderIstDate > todayIst)) {
        return false;
      }
      if (preset === 'month' && (orderIstDate < monthStartIst || orderIstDate > todayIst)) {
        return false;
      }
      if (preset === 'custom' || fromDate || toDate) {
        if (fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate) && orderIstDate < fromDate) {
          return false;
        }
        if (toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate) && orderIstDate > toDate) {
          return false;
        }
      }

      if (orderTypeFilter !== 'all' && order.orderType !== orderTypeFilter) {
        return false;
      }
      if (paymentStatusFilter !== 'all' && order.paymentStatus !== paymentStatusFilter) {
        return false;
      }

      if (rawQuery) {
        const cleanQ = rawQuery.replace(/^#/, '');
        const matchesId =
          order.id.toLowerCase().includes(cleanQ) ||
          order.orderNumber.toLowerCase().includes(cleanQ);
        const matchesCustomer =
          order.customerName.toLowerCase().includes(rawQuery) ||
          order.whatsappPhone.toLowerCase().includes(cleanQ);
        const matchesTable =
          order.tableNumber ? order.tableNumber.toLowerCase().includes(cleanQ) : false;
        const matchesDish = order.items.some((item) =>
          item.name.toLowerCase().includes(rawQuery),
        );
        if (!matchesId && !matchesCustomer && !matchesTable && !matchesDish) {
          return false;
        }
      }

      return true;
    });

    const summary = filtered.reduce(
      (acc, order) => {
        acc.totalOrders += 1;
        acc.totalRevenue += order.totalAmount;
        if (order.paymentStatus === 'Paid at Counter') {
          acc.paidOrdersCount += 1;
          acc.paidRevenue += order.totalAmount;
        } else {
          acc.pendingOrdersCount += 1;
          acc.pendingRevenue += order.totalAmount;
        }
        return acc;
      },
      {
        totalOrders: 0,
        totalRevenue: 0,
        paidOrdersCount: 0,
        paidRevenue: 0,
        pendingOrdersCount: 0,
        pendingRevenue: 0,
      },
    );

    const total = filtered.length;
    const totalPages = exportAll ? 1 : Math.max(1, Math.ceil(total / parsedLimit));
    const safePage = Math.min(parsedPage, totalPages);
    const startIdx = exportAll ? 0 : (safePage - 1) * parsedLimit;
    const pagedOrders = exportAll
      ? filtered
      : filtered.slice(startIdx, startIdx + parsedLimit);

    const payload: OrderHistoryResponse = {
      retention: {
        policy: RETENTION_POLICY_VALUE,
        years: RETENTION_YEARS,
        autoPurge: false,
        ttlSeconds: null,
      },
      summary,
      pagination: {
        page: safePage,
        limit: exportAll ? Math.max(total, 1) : parsedLimit,
        total,
        totalPages,
      },
      orders: pagedOrders,
    };

    res.json(payload);
  });

  // Protected Admin settings update (Admin alert WhatsApp number)
  app.patch('/api/admin/settings', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const adminWhatsappPhone = normalizePhone(body.adminWhatsappPhone);
    if (!adminWhatsappPhone) {
      res.status(400).json({ error: 'Enter a valid 10-digit WhatsApp mobile number.' });
      return;
    }
    const store = readStore();
    store.adminWhatsappPhone = adminWhatsappPhone;
    writeStore(store);
    res.json({ adminWhatsappPhone });
  });

  // Protected Admin Real-Time Order Stream (SSE)
  app.get('/api/admin/order-stream', (req, res) => {
    const authHeader = req.headers.authorization;
    const bearerToken =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : '';
    const queryToken = sanitizeText(req.query.token, 512);
    const cookieToken = parseCookies(req)[ADMIN_SESSION_COOKIE] || '';
    const token = bearerToken || queryToken || cookieToken;

    if (!token || !verifyAdminToken(token)) {
      res.status(401).json({ error: 'Admin authentication required.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    adminOrderStreamClients.add(res);
    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        adminOrderStreamClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      adminOrderStreamClients.delete(res);
    });
  });

  // Protected Admin Web Push VAPID Public Key
  app.get('/api/admin/push/public-key', requireAdmin, (_req, res) => {
    const store = readStore();
    const vapid = ensureVapidKeys(store);
    res.json({ publicKey: vapid.publicKey });
  });

  // Protected Admin Web Push Subscription Registration
  app.post('/api/admin/push/subscribe', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const sub = body.subscription as WebPushSubscription | undefined;
    if (
      !sub ||
      typeof sub.endpoint !== 'string' ||
      !sub.endpoint.startsWith('https://') ||
      !sub.keys ||
      typeof sub.keys.p256dh !== 'string' ||
      typeof sub.keys.auth !== 'string'
    ) {
      res.status(400).json({ error: 'Valid push subscription is required.' });
      return;
    }

    const store = readStore();
    const existing = store.adminPushSubscriptions || [];
    const filtered = existing.filter((s) => s.endpoint !== sub.endpoint);
    filtered.push({
      endpoint: sub.endpoint,
      keys: {
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
      },
      ...(typeof sub.expirationTime === 'number' || sub.expirationTime === null
        ? { expirationTime: sub.expirationTime }
        : {}),
    });
    store.adminPushSubscriptions = filtered.slice(-15);
    writeStore(store);

    res.json({ ok: true, subscriptionCount: store.adminPushSubscriptions.length });
  });

  // Protected Admin Web Push Unsubscribe
  app.post('/api/admin/push/unsubscribe', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const endpoint = sanitizeText(body.endpoint, 1024);
    const store = readStore();
    store.adminPushSubscriptions = (store.adminPushSubscriptions || []).filter(
      (s) => s.endpoint !== endpoint,
    );
    writeStore(store);
    res.json({ ok: true });
  });

  // Protected Admin Test Home Screen Push Notification
  app.post('/api/admin/push/test', requireAdmin, async (_req, res) => {
    const store = readStore();
    const sampleOrder: Order = {
      id: `test-${Date.now()}`,
      orderNumber: 'TY-TEST',
      customerName: 'Demo Guest',
      whatsappPhone: '8595326853',
      orderType: 'Dine-In',
      tableNumber: '8',
      items: [
        {
          menuItemId: 'chaap-malai',
          name: 'Malai Chaap',
          portion: 'Full',
          unitPrice: 249,
          quantity: 1,
          lineTotal: 249,
        },
        {
          menuItemId: 'bread-garlic-naan',
          name: 'Garlic Naan',
          portion: 'Piece',
          unitPrice: 55,
          quantity: 2,
          lineTotal: 110,
        },
      ],
      subtotal: 359,
      loyaltyDiscountApplied: false,
      loyaltyDiscountAmount: 0,
      taxAmount: 18,
      totalAmount: 377,
      pointsEarned: 3,
      pointsRedeemed: 0,
      pointsCredited: false,
      paymentMethod: 'Pay on Counter',
      paymentStatus: 'Pay on Counter (Pending at Counter)',
      status: 'Order Placed',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const result = await sendAdminWebPush(store, sampleOrder);
    writeStore(store);
    res.json({ ok: true, ...result });
  });

  // Protected Admin post-payment farewell WhatsApp dispatch ("Have a nice day!")
  app.post('/api/send-whatsapp-payment-done', requireAdmin, async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const rawOrderId = sanitizeText(body.orderId, 64);
    if (!rawOrderId) {
      res.status(400).json({ error: 'orderId is required.' });
      return;
    }

    const store = readStore();
    const order =
      store.orders.find((o) => o.id === rawOrderId || o.orderNumber === rawOrderId) ||
      store.orderHistory.find((o) => o.id === rawOrderId || o.orderNumber === rawOrderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const now = new Date().toISOString();
    order.paymentStatus = 'Paid at Counter';
    order.paidAt = order.paidAt || now;
    creditOrderLoyaltyPoints(store, order);

    const paymentDoneDispatch = await triggerPaymentDoneWhatsAppDispatch(order, req);
    order.paymentDoneWhatsappDispatch = paymentDoneDispatch;
    appendWhatsappLog(
      store,
      order,
      'customer',
      order.whatsappPhone,
      paymentDoneDispatch,
      'customer_payment_farewell',
    );

    order.updatedAt = now;
    upsertOrderHistory(store, order);
    writeStore(store);

    res.json({ ok: true, order, paymentDoneDispatch });
  });

  // Shared Protected Admin Order Update Helper
  const handleAdminOrderUpdate = async (
    orderId: string,
    payload: { status?: OrderStatus; paymentStatus?: PaymentStatus },
    req: Request,
    res: Response,
  ) => {
    const { status, paymentStatus } = payload;

    const store = readStore();
    const order =
      store.orders.find((o) => o.id === orderId || o.orderNumber === orderId) ||
      store.orderHistory.find((o) => o.id === orderId || o.orderNumber === orderId);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const now = new Date().toISOString();
    if (status !== undefined) {
      if (!VALID_ORDER_STATUSES.includes(status)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }
      order.status = status;
    }

    if (paymentStatus !== undefined) {
      if (!VALID_PAYMENT_STATUSES.includes(paymentStatus)) {
        res.status(400).json({ error: 'Invalid payment status.' });
        return;
      }
      order.paymentStatus = paymentStatus;
      if (paymentStatus === 'Paid at Counter') {
        order.paidAt = order.paidAt || now;
        creditOrderLoyaltyPoints(store, order);
        const adminPhone = getAdminWhatsappPhone(store);
        if (!order.whatsappDispatch) {
          order.whatsappDispatch = await triggerWhatsAppDispatch(order, req);
          appendWhatsappLog(
            store,
            order,
            'customer',
            order.whatsappPhone,
            order.whatsappDispatch,
            'customer_order_confirmation',
          );
        }
        if (!order.adminWhatsappDispatch) {
          order.adminWhatsappDispatch = await triggerAdminWhatsAppDispatch(order, adminPhone, req);
          appendWhatsappLog(
            store,
            order,
            'admin',
            adminPhone,
            order.adminWhatsappDispatch,
            'admin_new_order',
          );
        }
        if (!order.paymentDoneWhatsappDispatch) {
          order.paymentDoneWhatsappDispatch = await triggerPaymentDoneWhatsAppDispatch(order, req);
          appendWhatsappLog(
            store,
            order,
            'customer',
            order.whatsappPhone,
            order.paymentDoneWhatsappDispatch,
            'customer_payment_farewell',
          );
        }
      }
    }

    order.updatedAt = now;
    upsertOrderHistory(store, order);
    writeStore(store);
    res.json({ order });
  };

  // Protected Admin order update (status & payment)
  app.patch('/api/admin/orders/:id', requireAdmin, async (req, res) => {
    const body = req.body as Record<string, unknown>;
    await handleAdminOrderUpdate(
      String(req.params.id || ''),
      {
        status: body.status as OrderStatus | undefined,
        paymentStatus: body.paymentStatus as PaymentStatus | undefined,
      },
      req,
      res,
    );
  });

  app.patch('/api/orders/:id/status', requireAdmin, async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const status = body.status as OrderStatus | undefined;
    if (!status) {
      res.status(400).json({ error: 'status is required.' });
      return;
    }
    await handleAdminOrderUpdate(String(req.params.id || ''), { status }, req, res);
  });

  app.patch('/api/orders/:id/payment', requireAdmin, async (req, res) => {
    const body = req.body as Record<string, unknown>;
    const paymentStatus = body.paymentStatus as PaymentStatus | undefined;
    if (!paymentStatus) {
      res.status(400).json({ error: 'paymentStatus is required.' });
      return;
    }
    await handleAdminOrderUpdate(String(req.params.id || ''), { paymentStatus }, req, res);
  });

  // Protected Admin menu item availability toggle
  app.patch('/api/admin/menu-availability', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const menuItemId = sanitizeText(body.menuItemId, 80);
    const available = Boolean(body.available);

    const exists = MENU_ITEMS.some((item) => item.id === menuItemId);
    if (!exists) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }

    const store = readStore();
    if (available) {
      delete store.unavailableItems[menuItemId];
    } else {
      store.unavailableItems[menuItemId] = true;
    }
    writeStore(store);

    res.json({
      unavailableIds: Object.keys(store.unavailableItems).filter(
        (id) => store.unavailableItems[id],
      ),
    });
  });

  // Protected Admin Reset Live Queue Data (preserves permanent orderHistory & feedbacks)
  app.post('/api/admin/reset-data', requireAdmin, (_req, res) => {
    const store = readStore();
    store.orders = [];
    store.unavailableItems = {};
    store.loyaltyAccounts = {};
    store.contacts = [];
    store.whatsappLogs = [];
    writeStore(store);

    res.json({
      ok: true,
      orders: [],
      contacts: [],
      feedbacks: store.feedbacks,
      feedbackSummary: computeFeedbackSummary(store.feedbacks),
      whatsappLogs: [],
      unavailableIds: [],
      historyCount: store.orderHistory.length,
      metrics: {
        todayRevenue: 0,
        totalRevenueAll: 0,
        todayOrderCount: 0,
        totalOrderCount: 0,
        activeKitchenCount: 0,
        paidCounterCount: 0,
      },
    });
  });

  const httpServer = http.createServer(app);

  // Vite dev middleware vs production static dist
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*all', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`The Yumm Yumm server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
