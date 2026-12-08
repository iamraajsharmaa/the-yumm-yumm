import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { AboutPage } from './components/AboutPage.tsx';
import { AccountSidebar } from './components/AccountSidebar.tsx';
import { AdminDashboardPage } from './components/AdminDashboardPage.tsx';
import { AdminOrderPopup } from './components/AdminOrderPopup.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { ContactPage } from './components/ContactPage.tsx';
import { Footer } from './components/Footer.tsx';
import { MenuSection } from './components/MenuSection.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';
import { Navbar, type AppPage } from './components/Navbar.tsx';
import { OrderConfirmationView } from './components/OrderConfirmationView.tsx';
import { OrderTrackingPage } from './components/OrderTrackingPage.tsx';
import { useOnlineStatus } from './hooks/usePWAInstall.ts';
import {
  playNewOrderChime,
  sendDeviceOrderNotification,
  subscribeAdminWebPush,
} from './utils/orderAlertAudio.ts';
import type {
  CartItem,
  LoyaltyAccount,
  MenuCategoryId,
  MenuItem,
  Order,
  PortionType,
} from './types.ts';

function isAdminUrlLocation(): boolean {
  if (typeof window === 'undefined') return false;
  const normalizedPath = window.location.pathname.replace(/\/+$/, '') || '/';
  if (normalizedPath === '/admin') return true;
  if (window.location.hash === '#admin') return true;
  return Boolean(new URLSearchParams(window.location.search).get('adminOrder'));
}

export default function App() {
  const isOnline = useOnlineStatus();
  const [scannedTableNumber] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return (new URLSearchParams(window.location.search).get('table') || '')
      .trim()
      .slice(0, 20);
  });
  const [activePage, setActivePage] = useState<AppPage>(() =>
    isAdminUrlLocation() ? 'admin' : 'home',
  );
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(() => Boolean(scannedTableNumber));
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const [unavailableIds, setUnavailableIds] = useState<string[]>([]);
  const [activePhone, setActivePhone] = useState('');
  const [loyaltyAccount, setLoyaltyAccount] = useState<LoyaltyAccount | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [redeemRewardCount, setRedeemRewardCount] = useState(0);

  const [confirmedOrderView, setConfirmedOrderView] = useState<Order | null>(null);
  const [trackQuery, setTrackQuery] = useState('');
  const [addedToast, setAddedToast] = useState<string | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const touchStartYRef = useRef<number | null>(null);

  // Admin session (memory token + HttpOnly persistent session cookie) & real-time device popup queue
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminSessionChecked, setAdminSessionChecked] = useState(false);
  const [adminWhatsappPhone, setAdminWhatsappPhone] = useState('8595326853');
  const [adminSoundEnabled, setAdminSoundEnabled] = useState(true);
  const [incomingOrderAlerts, setIncomingOrderAlerts] = useState<Order[]>([]);
  const [previewAlertOrder, setPreviewAlertOrder] = useState<Order | null>(null);
  const [highlightedAdminOrderId, setHighlightedAdminOrderId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('adminOrder');
  });
  const [adminRefreshTrigger, setAdminRefreshTrigger] = useState(0);
  const adminBaselineInitRef = useRef(false);
  const notifiedOrderIdsRef = useRef<Set<string>>(new Set());

  const fetchAvailability = useCallback(async () => {
    try {
      const resp = await fetch('/api/menu-availability');
      if (resp.ok) {
        const data = (await resp.json()) as { unavailableIds?: string[] };
        setUnavailableIds(data.unavailableIds || []);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    fetchAvailability();
  }, [fetchAvailability]);

  // Restore persistent Admin session across reloads/PWA restarts (HttpOnly cookie verified on server)
  useEffect(() => {
    let active = true;
    fetch('/api/admin/session', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : { authenticated: false }))
      .then((data: { authenticated?: boolean; token?: string }) => {
        if (!active) return;
        if (data.authenticated && data.token) {
          setAdminToken(data.token);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAdminSessionChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAdminLogout = useCallback(async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
    } catch {
      // clear local state even if network fails
    }
    notifiedOrderIdsRef.current.clear();
    adminBaselineInitRef.current = false;
    setIncomingOrderAlerts([]);
    setPreviewAlertOrder(null);
    setAdminToken(null);
  }, []);

  const loadLoyaltyAccount = useCallback(async (phone: string): Promise<LoyaltyAccount | null> => {
    const digits = phone.replace(/\D/g, '');
    const normalized = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
    if (!/^\d{10}$/.test(normalized)) return null;

    const resp = await fetch(`/api/loyalty/${normalized}`);
    const data = (await resp.json()) as {
      error?: string;
      account?: LoyaltyAccount;
      orders?: Order[];
    };
    if (!resp.ok || !data.account) {
      throw new Error(data.error || 'Could not load loyalty account.');
    }
    setActivePhone(normalized);
    setLoyaltyAccount(data.account);
    setCustomerOrders(data.orders || []);
    return data.account;
  }, []);

  const saveCustomerProfile = useCallback(
    async (payload: {
      phone: string;
      name: string;
      email?: string;
    }) => {
      const resp = await fetch('/api/loyalty/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await resp.json()) as {
        error?: string;
        account?: LoyaltyAccount;
        orders?: Order[];
      };
      if (!resp.ok || !data.account) {
        throw new Error(data.error || 'Could not save profile.');
      }
      setActivePhone(data.account.phone);
      setLoyaltyAccount(data.account);
      setCustomerOrders(data.orders || []);
    },
    [],
  );

  const handleSignOutAccount = () => {
    setActivePhone('');
    setLoyaltyAccount(null);
    setCustomerOrders([]);
    setRedeemRewardCount(0);
  };

  const handleAddToCart = (item: MenuItem, portion: PortionType, price: number) => {
    const key = `${item.id}::${portion}`;
    setCartItems((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) {
        return prev.map((c) =>
          c.key === key ? { ...c, quantity: c.quantity + 1 } : c,
        );
      }
      return [
        ...prev,
        {
          key,
          menuItemId: item.id,
          name: item.name,
          portion,
          unitPrice: price,
          quantity: 1,
          notes: '',
        },
      ];
    });
    setAddedToast(`${item.name} (${portion}) added to cart`);
  };

  useEffect(() => {
    if (!addedToast) return;
    const t = window.setTimeout(() => setAddedToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [addedToast]);

  const handleUpdateCartQty = (key: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0),
    );
  };

  const handleUpdateCartNotes = (key: string, notes: string) => {
    setCartItems((prev) =>
      prev.map((c) => (c.key === key ? { ...c, notes } : c)),
    );
  };

  const handleRemoveCartItem = (key: string) => {
    setCartItems((prev) => prev.filter((c) => c.key !== key));
  };

  const handleOrderCompleted = (order: Order, updatedLoyalty?: LoyaltyAccount) => {
    setActivePhone(order.whatsappPhone);
    if (updatedLoyalty) {
      setLoyaltyAccount(updatedLoyalty);
    }
    setRedeemRewardCount(0);
    setCustomerOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)]);
    setConfirmedOrderView(order);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTrackOrder = (orderNumber: string) => {
    setConfirmedOrderView(null);
    setTrackQuery(orderNumber);
    setActivePage('track');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openMenuWithAnimation = useCallback(
    (categoryId?: MenuCategoryId) => {
      setConfirmedOrderView(null);
      setActivePage('home');
      setIsMenuOpen(true);
      fetchAvailability();
      window.setTimeout(() => {
        const targetId = categoryId ? `cat-${categoryId}` : 'menu';
        document.getElementById(targetId)?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 120);
    },
    [fetchAvailability],
  );

  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const navigateToPage = useCallback((page: AppPage) => {
    setConfirmedOrderView(null);
    setActivePage(page);
    if (typeof window !== 'undefined' && page !== 'admin' && isAdminUrlLocation()) {
      window.history.replaceState(null, '', '/');
    }
    if (typeof window !== 'undefined' && page === 'admin') {
      const normalizedPath = window.location.pathname.replace(/\/+$/, '') || '/';
      if (normalizedPath !== '/admin') {
        window.history.pushState(null, '', '/admin');
      }
    }
  }, []);

  // Sync dedicated /admin route on browser navigation (popstate/hashchange) & push notification deep-links
  useEffect(() => {
    if (highlightedAdminOrderId) {
      setConfirmedOrderView(null);
      setActivePage('admin');
    }

    const syncFromLocation = () => {
      if (isAdminUrlLocation()) {
        setConfirmedOrderView(null);
        setActivePage('admin');
      } else {
        setActivePage((prev) => (prev === 'admin' ? 'home' : prev));
      }
    };

    const handleOpenOrder = (orderId?: string) => {
      setConfirmedOrderView(null);
      setActivePage('admin');
      if (orderId) setHighlightedAdminOrderId(orderId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const onCustomOpen = (ev: Event) => {
      const detail = (ev as CustomEvent<{ orderId?: string }>).detail;
      handleOpenOrder(detail?.orderId);
    };
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('yumm-admin-open-order', onCustomOpen);

    let swMessageHandler: ((ev: MessageEvent) => void) | null = null;
    if ('serviceWorker' in navigator) {
      swMessageHandler = (ev: MessageEvent) => {
        if (ev.data?.type === 'ADMIN_OPEN_ORDER') {
          handleOpenOrder(typeof ev.data.orderId === 'string' ? ev.data.orderId : undefined);
        }
      };
      navigator.serviceWorker.addEventListener('message', swMessageHandler);
    }

    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('yumm-admin-open-order', onCustomOpen);
      if (swMessageHandler && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', swMessageHandler);
      }
    };
  }, [highlightedAdminOrderId]);

  // Live real-time SSE + polling listener for Admin device order popups when Admin is unlocked
  useEffect(() => {
    if (!adminToken) {
      adminBaselineInitRef.current = false;
      notifiedOrderIdsRef.current.clear();
      setIncomingOrderAlerts([]);
      return;
    }

    let cancelled = false;

    // Auto-sync Web Push subscription on authenticated Admin device if permission already granted
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      subscribeAdminWebPush(adminToken, false).catch(() => {});
    }

    const announceFreshOrders = (freshOrders: Order[]) => {
      if (freshOrders.length === 0 || cancelled) return;
      for (const o of freshOrders) {
        notifiedOrderIdsRef.current.add(o.id);
        setHighlightedAdminOrderId(o.id);
        sendDeviceOrderNotification(o).catch(() => {});
      }
      if (adminSoundEnabled) {
        playNewOrderChime();
      }
      setIncomingOrderAlerts((prev) => {
        const existingIds = new Set(prev.map((x) => x.id));
        const uniqueNew = freshOrders.filter((o) => !existingIds.has(o.id));
        return [...prev, ...uniqueNew];
      });
      setAdminRefreshTrigger((n) => n + 1);
    };

    const checkForNewOrders = async () => {
      try {
        const resp = await fetch('/api/admin/orders', {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        if (resp.status === 401) {
          if (!cancelled) setAdminToken(null);
          return;
        }
        if (!resp.ok) return;
        const data = (await resp.json()) as {
          orders?: Order[];
          adminWhatsappPhone?: string;
        };
        if (data.adminWhatsappPhone && !cancelled) {
          setAdminWhatsappPhone(data.adminWhatsappPhone);
        }
        const allOrders = data.orders || [];

        if (!adminBaselineInitRef.current) {
          for (const o of allOrders) {
            notifiedOrderIdsRef.current.add(o.id);
          }
          adminBaselineInitRef.current = true;
          return;
        }

        const freshOrders = allOrders.filter(
          (o) => !notifiedOrderIdsRef.current.has(o.id),
        );
        announceFreshOrders(freshOrders);
      } catch {
        // ignore transient network errors
      }
    };

    checkForNewOrders();

    // Instant real-time Server-Sent Events (SSE) stream for immediate <50ms Admin popup
    let eventSource: EventSource | null = null;
    if (typeof EventSource !== 'undefined') {
      try {
        eventSource = new EventSource(
          `/api/admin/order-stream?token=${encodeURIComponent(adminToken)}`,
        );
        eventSource.addEventListener('new-order', (ev: MessageEvent) => {
          if (cancelled) return;
          try {
            const parsed = JSON.parse(ev.data) as { order?: Order };
            if (parsed.order && !notifiedOrderIdsRef.current.has(parsed.order.id)) {
              announceFreshOrders([parsed.order]);
            }
          } catch {
            // ignore malformed event payload
          }
        });
      } catch {
        // fallback polling handles updates
      }
    }

    const onOrderCreated = () => {
      checkForNewOrders();
    };
    window.addEventListener('yumm-order-created', onOrderCreated);
    const timer = window.setInterval(checkForNewOrders, 2500);
    return () => {
      cancelled = true;
      eventSource?.close();
      window.removeEventListener('yumm-order-created', onOrderCreated);
      window.clearInterval(timer);
    };
  }, [adminToken, adminSoundEnabled]);

  const handleAcceptPopupOrder = async (order: Order) => {
    if (previewAlertOrder && order.id === previewAlertOrder.id) {
      setPreviewAlertOrder(null);
      return;
    }
    if (adminToken) {
      try {
        await fetch(`/api/admin/orders/${order.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ status: 'Preparing in Kitchen' }),
        });
        setAdminRefreshTrigger((n) => n + 1);
      } catch {
        // ignore
      }
    }
    setIncomingOrderAlerts((prev) => prev.filter((o) => o.id !== order.id));
  };

  const handleDismissPopupOrder = () => {
    if (previewAlertOrder) {
      setPreviewAlertOrder(null);
      return;
    }
    setIncomingOrderAlerts((prev) => prev.slice(1));
  };

  const handleTestAdminPopup = () => {
    const sampleOrder: Order = {
      id: `preview-${Date.now()}`,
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
          imageUrl: '/src/assets/images/dish_tandoori_chaap_color_1796467104007.jpg',
        },
        {
          menuItemId: 'bread-garlic-naan',
          name: 'Garlic Naan',
          portion: 'Piece',
          unitPrice: 55,
          quantity: 2,
          lineTotal: 110,
          imageUrl: '/src/assets/images/dish_garlic_naan_biryani_1796466943435.jpg',
        },
      ],
      subtotal: 359,
      loyaltyDiscountApplied: false,
      loyaltyDiscountAmount: 0,
      taxAmount: 18,
      totalAmount: 377,
      pointsEarned: 3,
      pointsRedeemed: 0,
      pointsCredited: true,
      paymentMethod: 'Pay on Counter',
      paymentStatus: 'Pay on Counter (Pending at Counter)',
      status: 'Order Placed',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (adminSoundEnabled) {
      playNewOrderChime();
    }
    sendDeviceOrderNotification(sampleOrder);
    setPreviewAlertOrder(sampleOrder);
  };

  const activePopupOrder = previewAlertOrder || incomingOrderAlerts[0] || null;

  const activeViewKey = confirmedOrderView ? `confirmed-${confirmedOrderView.id}` : activePage;

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (window.scrollY <= 2 && e.touches.length === 1 && !isRefreshing) {
      touchStartYRef.current = e.touches[0].clientY;
    } else {
      touchStartYRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    if (touchStartYRef.current === null || window.scrollY > 2) return;
    const delta = e.touches[0].clientY - touchStartYRef.current;
    if (delta > 12) {
      setPullDistance(Math.min(72, Math.round(delta * 0.45)));
    }
  };

  const handleTouchEnd = async () => {
    const triggered = pullDistance >= 48;
    touchStartYRef.current = null;
    setPullDistance(0);
    if (!triggered || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await fetchAvailability();
    } finally {
      window.setTimeout(() => setIsRefreshing(false), 450);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#111111] pb-14 md:pb-0">
      <Navbar
        activePage={activePage}
        isMenuOpen={isMenuOpen}
        onNavigate={(page) => {
          navigateToPage(page);
          if (page === 'home') {
            setIsMenuOpen(false);
            fetchAvailability();
          }
        }}
        onOpenMenu={() => openMenuWithAnimation()}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        onOpenAccount={() => setAccountOpen(true)}
      />

      {(pullDistance > 10 || isRefreshing) && (
        <div
          aria-live="polite"
          className="md:hidden flex items-center justify-center gap-2 border-b border-[#111111]/15 bg-[#111111] text-white py-2 text-xs font-semibold"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>
            {isRefreshing
              ? 'Refreshing menu...'
              : pullDistance >= 48
                ? 'Release to refresh'
                : 'Pull down to refresh'}
          </span>
        </div>
      )}

      <main
        className="flex-1"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeViewKey}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {confirmedOrderView ? (
              <OrderConfirmationView
                order={confirmedOrderView}
                onTrackOrder={handleTrackOrder}
                onBackToMenu={() => openMenuWithAnimation()}
              />
            ) : (
              <>
                {activePage === 'home' && (
                  <MenuSection
                    isMenuOpen={isMenuOpen}
                    onOpenMenu={(catId) => openMenuWithAnimation(catId)}
                    onCloseMenu={() => {
                      setIsMenuOpen(false);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    cartItems={cartItems}
                    unavailableIds={unavailableIds}
                    onAddToCart={handleAddToCart}
                    onUpdateCartQty={handleUpdateCartQty}
                    onOpenAccount={() => setAccountOpen(true)}
                    accountPoints={activePhone && loyaltyAccount ? loyaltyAccount.points : null}
                    scannedTableNumber={scannedTableNumber}
                  />
                )}

                {activePage === 'about' && (
                  <AboutPage onOrderNow={() => openMenuWithAnimation()} />
                )}

                {activePage === 'contact' && <ContactPage />}

                {activePage === 'track' && (
                  <OrderTrackingPage
                    initialQuery={trackQuery}
                    onGoToMenu={() => openMenuWithAnimation()}
                  />
                )}

                {activePage === 'admin' && (
                  <AdminDashboardPage
                    token={adminToken}
                    sessionLoading={!adminSessionChecked}
                    onSetToken={setAdminToken}
                    onLogout={handleAdminLogout}
                    adminWhatsappPhone={adminWhatsappPhone}
                    onAdminWhatsappPhoneChange={setAdminWhatsappPhone}
                    soundEnabled={adminSoundEnabled}
                    onToggleSound={() => setAdminSoundEnabled((prev) => !prev)}
                    onTestPopup={handleTestAdminPopup}
                    refreshTrigger={adminRefreshTrigger}
                    highlightedOrderId={highlightedAdminOrderId}
                    onAvailabilityChanged={setUnavailableIds}
                    onExitAdmin={() => {
                      navigateToPage('home');
                      setIsMenuOpen(false);
                    }}
                    onDataReset={() => {
                      notifiedOrderIdsRef.current.clear();
                      setIncomingOrderAlerts([]);
                      setPreviewAlertOrder(null);
                      setHighlightedAdminOrderId(null);
                      setConfirmedOrderView(null);
                      setCustomerOrders([]);
                      setLoyaltyAccount(null);
                      setRedeemRewardCount(0);
                    }}
                  />
                )}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <Footer
        onNavigate={(page) => {
          navigateToPage(page);
          if (page === 'home') setIsMenuOpen(false);
        }}
        onOpenMenu={() => openMenuWithAnimation()}
        onOpenAccount={() => setAccountOpen(true)}
      />

      {activePage !== 'admin' && (
        <MobileBottomNav
          activePage={activePage}
          isMenuOpen={isMenuOpen}
          hasConfirmedView={Boolean(confirmedOrderView)}
          onSelectHome={() => {
            navigateToPage('home');
            setIsMenuOpen(false);
            fetchAvailability();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSelectOrderFood={() => openMenuWithAnimation()}
          onSelectTrackOrder={() => {
            navigateToPage('track');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSelectContactQR={() => {
            navigateToPage('contact');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {/* Slide-out Cart Drawer */}
      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        onUpdateQty={handleUpdateCartQty}
        onUpdateNotes={handleUpdateCartNotes}
        onRemoveItem={handleRemoveCartItem}
        onClearCart={() => setCartItems([])}
        activePhone={activePhone}
        loyaltyAccount={loyaltyAccount}
        onLookupPhone={loadLoyaltyAccount}
        redeemRewardCount={redeemRewardCount}
        onChangeRedeemRewardCount={setRedeemRewardCount}
        onOrderCompleted={handleOrderCompleted}
        initialTableNumber={scannedTableNumber}
        onOpenAccount={() => {
          setCartOpen(false);
          setAccountOpen(true);
        }}
      />

      {/* Slide-out User Account & Loyalty Points Sidebar */}
      <AccountSidebar
        isOpen={accountOpen}
        onClose={() => setAccountOpen(false)}
        activePhone={activePhone}
        account={loyaltyAccount}
        customerOrders={customerOrders}
        redeemRewardCount={redeemRewardCount}
        onChangeRedeemRewardCount={setRedeemRewardCount}
        onOpenCart={() => {
          setAccountOpen(false);
          setCartOpen(true);
        }}
        onLoadAccount={async (phone) => {
          await loadLoyaltyAccount(phone);
        }}
        onSaveProfile={saveCustomerProfile}
        onSignOut={handleSignOutAccount}
        onTrackOrder={handleTrackOrder}
      />

      {/* Admin Incoming Order Device & WhatsApp Popup Alert (Strictly Authenticated Admin Only) */}
      {adminToken && (
        <AdminOrderPopup
          order={activePopupOrder}
          queueLength={previewAlertOrder ? 1 : incomingOrderAlerts.length}
          adminWhatsappPhone={adminWhatsappPhone}
          isPreview={Boolean(previewAlertOrder)}
          onAcceptAndPrepare={handleAcceptPopupOrder}
          onOpenAdmin={() => {
            setIncomingOrderAlerts((prev) => prev.slice(1));
            setActivePage('admin');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onDismiss={handleDismissPopupOrder}
        />
      )}

      {/* Brief Monochrome Add-to-Cart Feedback Toast */}
      {addedToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 mb-2 md:mb-0 md:bottom-4 left-4 z-40 flex items-center gap-3 bg-[#111111] text-white border border-[#111111] px-4 py-3 text-xs font-semibold shadow-xl"
        >
          <span>{addedToast}</span>
          <button
            type="button"
            onClick={() => {
              setAddedToast(null);
              setCartOpen(true);
            }}
            className="underline underline-offset-4 cursor-pointer whitespace-nowrap"
          >
            View Cart ({cartCount})
          </button>
        </div>
      )}

      {/* Offline Mode Indicator */}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 mb-2 md:mb-0 md:bottom-4 right-4 z-40 flex items-center gap-2 border border-[#111111] bg-[#111111] text-white px-3.5 py-2 text-xs font-semibold shadow-xl"
        >
          <span>Offline Mode — Cached menu available</span>
        </div>
      )}
    </div>
  );
}
