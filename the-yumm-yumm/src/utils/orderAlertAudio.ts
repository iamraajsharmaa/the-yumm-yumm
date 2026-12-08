import type { Order } from '../types.ts';

/**
 * Synthesizes a crisp two-tone kitchen order bell/chime using Web Audio API
 */
export function playNewOrderChime(): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.26, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    playTone(880, 0, 0.22);
    playTone(1174.66, 0.18, 0.28);
    playTone(1318.5, 0.36, 0.38);

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([220, 100, 220]);
    }

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 950);
  } catch {
    // Ignore audio context autoplay restrictions cleanly
  }
}

export function buildAdminDeviceNotificationContent(order: Order): {
  title: string;
  body: string;
  url: string;
} {
  const dishNamesList = order.items
    .map((item) => `${item.quantity}x ${item.name} (${item.portion})`)
    .join(', ');
  const isDineIn = order.orderType === 'Dine-In';
  const tableNo = order.tableNumber || 'N/A';

  const title = isDineIn
    ? `NEW ORDER AYA HAI — Table No. #${tableNo} (The Yumm Yumm)`
    : 'NEW ORDER AYA HAI — Takeaway (The Yumm Yumm)';

  const body = isDineIn
    ? `Table #${tableNo} se naya order aaya hai: ${dishNamesList} | Total: ₹${order.totalAmount} (Pay on Counter). Tap to view & start preparing!`
    : `Takeaway se naya order aaya hai: ${dishNamesList} | Total: ₹${order.totalAmount} (Pay on Counter). Tap to view & start preparing!`;

  return {
    title,
    body,
    url: `/admin?adminOrder=${encodeURIComponent(order.id)}`,
  };
}

/**
 * Dispatches a high-priority system/Home-Screen notification for Admin devices
 * via active Service Worker registration (works on Android/iOS PWAs) or Notification API fallback.
 */
export async function sendDeviceOrderNotification(order: Order): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const { title, body, url } = buildAdminDeviceNotificationContent(order);
  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: `yumm-order-${order.id}`,
    renotify: true,
    requireInteraction: true,
    vibrate: [250, 120, 250, 120, 400],
    data: {
      url,
      orderId: order.id,
      orderNumber: order.orderNumber,
    },
  };

  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.ready;
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, options);
        return;
      }
      if (registration.active) {
        registration.active.postMessage({
          type: 'SHOW_ADMIN_NOTIFICATION',
          payload: {
            title,
            body,
            url,
            orderId: order.id,
            orderNumber: order.orderNumber,
          },
        });
        return;
      }
    } catch {
      // Fall back to direct Notification constructor below
    }
  }

  try {
    const notif = new Notification(title, options);
    notif.onclick = () => {
      window.focus();
      window.dispatchEvent(
        new CustomEvent('yumm-admin-open-order', {
          detail: { orderId: order.id, orderNumber: order.orderNumber },
        }),
      );
      notif.close();
    };
  } catch {
    // Some mobile webviews disallow Notification constructor directly
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function subscribeAdminWebPush(
  adminToken: string,
  requestPermissionIfDefault = false,
): Promise<{ ok: boolean; permission: NotificationPermission | 'unsupported'; error?: string }> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { ok: false, permission: 'unsupported', error: 'Notifications unsupported in this browser.' };
  }

  let permission = Notification.permission;
  if (permission === 'default' && requestPermissionIfDefault) {
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') {
    return {
      ok: false,
      permission,
      error:
        permission === 'denied'
          ? 'Notifications are blocked in browser settings.'
          : 'Notification permission not granted yet.',
    };
  }

  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { ok: true, permission };
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    const keyResp = await fetch('/api/admin/push/public-key', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (!keyResp.ok) {
      return { ok: false, permission, error: 'Could not retrieve push key.' };
    }
    const { publicKey } = (await keyResp.json()) as { publicKey?: string };
    if (!publicKey) {
      return { ok: false, permission, error: 'Missing push public key.' };
    }

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      const appServerKey = urlBase64ToUint8Array(publicKey);
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey.buffer as ArrayBuffer,
      });
    }

    const subResp = await fetch('/api/admin/push/subscribe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ subscription: subscription.toJSON() }),
    });

    if (!subResp.ok) {
      return { ok: false, permission, error: 'Could not register push subscription.' };
    }

    return { ok: true, permission };
  } catch (err) {
    return {
      ok: true,
      permission,
      error: err instanceof Error ? err.message : undefined,
    };
  }
}
