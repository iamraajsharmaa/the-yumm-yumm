/* eslint-disable no-undef */
/* Service Worker Push & Notification Click Handler for The Yumm Yumm Admin Alerts */

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {
      title: 'NEW ORDER AYA HAI — The Yumm Yumm',
      body: event.data ? event.data.text() : 'Tap to view incoming order & start preparing.',
    };
  }

  const title = payload.title || 'NEW ORDER AYA HAI — The Yumm Yumm';
  const options = {
    body: payload.body || 'Tap to view order details & start preparing.',
    icon: payload.icon || '/pwa-192x192.png',
    badge: payload.badge || '/pwa-192x192.png',
    tag: payload.tag || `yumm-order-${payload.orderId || Date.now()}`,
    renotify: true,
    requireInteraction: true,
    vibrate: Array.isArray(payload.vibrate) ? payload.vibrate : [250, 120, 250, 120, 400],
    data: {
      url: payload.url || '/?adminOrder=latest',
      orderId: payload.orderId || '',
      orderNumber: payload.orderNumber || '',
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('message', (event) => {
  if (!event.data || event.data.type !== 'SHOW_ADMIN_NOTIFICATION') return;
  const payload = event.data.payload || {};
  const title = payload.title || 'NEW ORDER AYA HAI — The Yumm Yumm';
  const options = {
    body: payload.body || 'Tap to view order details & start preparing.',
    icon: payload.icon || '/pwa-192x192.png',
    badge: payload.badge || '/pwa-192x192.png',
    tag: payload.tag || `yumm-order-${payload.orderId || Date.now()}`,
    renotify: true,
    requireInteraction: true,
    vibrate: [250, 120, 250, 120, 400],
    data: {
      url: payload.url || '/?adminOrder=latest',
      orderId: payload.orderId || '',
      orderNumber: payload.orderNumber || '',
    },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const notifData = event.notification.data || {};
  const targetUrl = notifData.url || '/?adminOrder=latest';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.postMessage({
            type: 'ADMIN_OPEN_ORDER',
            orderId: notifData.orderId || '',
            orderNumber: notifData.orderNumber || '',
          });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
