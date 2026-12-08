import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Check,
  ExternalLink,
  History,
  IndianRupee,
  Lock,
  LogOut,
  MessageCircle,
  MessageSquare,
  MessageSquareHeart,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Utensils,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MENU_CATEGORIES, MENU_ITEMS } from '../data/menuCatalog.ts';
import type {
  ContactSubmission,
  FeedbackEntry,
  Order,
  OrderStatus,
  PaymentStatus,
  WhatsAppLogEntry,
} from '../types.ts';
import { buildAdminOrderWhatsAppLink } from '../utils/adminWhatsappMessage.ts';
import { subscribeAdminWebPush } from '../utils/orderAlertAudio.ts';
import { AdminFeedbackView } from './AdminFeedbackView.tsx';
import { AdminOrderHistoryView } from './AdminOrderHistoryView.tsx';
import { ScriptFlourish } from './MonochromeAccents.tsx';
import { TactileButton } from './ScrollReveal.tsx';
import { WebsiteQRCard } from './WebsiteQRCard.tsx';

interface AdminDashboardPageProps {
  token: string | null;
  sessionLoading?: boolean;
  onSetToken: (token: string | null) => void;
  onLogout?: () => void;
  adminWhatsappPhone: string;
  onAdminWhatsappPhoneChange: (phone: string) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onTestPopup: () => void;
  refreshTrigger: number;
  highlightedOrderId?: string | null;
  onAvailabilityChanged: (unavailableIds: string[]) => void;
  onDataReset?: () => void;
  onExitAdmin?: () => void;
}

interface AdminMetrics {
  todayRevenue: number;
  totalRevenueAll: number;
  todayOrderCount: number;
  totalOrderCount: number;
  activeKitchenCount: number;
  paidCounterCount: number;
}

const ORDER_STATUSES: OrderStatus[] = [
  'Order Placed',
  'Preparing in Kitchen',
  'Ready for Pickup / Serve',
  'Served / Picked Up',
];

export function AdminDashboardPage({
  token,
  sessionLoading = false,
  onSetToken,
  onLogout,
  adminWhatsappPhone,
  onAdminWhatsappPhoneChange,
  soundEnabled,
  onToggleSound,
  onTestPopup,
  refreshTrigger,
  highlightedOrderId = null,
  onAvailabilityChanged,
  onDataReset,
  onExitAdmin,
}: AdminDashboardPageProps) {
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported',
  );
  const [authMode, setAuthMode] = useState<'loading' | 'env' | 'claimed' | 'unclaimed'>('loading');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<
    'orders' | 'history' | 'feedback' | 'whatsapp' | 'menu' | 'messages' | 'qr'
  >('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [contacts, setContacts] = useState<ContactSubmission[]>([]);
  const [feedbackCount, setFeedbackCount] = useState(0);
  const [whatsappLogs, setWhatsappLogs] = useState<WhatsAppLogEntry[]>([]);
  const [unavailableIds, setUnavailableIds] = useState<string[]>([]);
  const [metrics, setMetrics] = useState<AdminMetrics>({
    todayRevenue: 0,
    totalRevenueAll: 0,
    todayOrderCount: 0,
    totalOrderCount: 0,
    activeKitchenCount: 0,
    paidCounterCount: 0,
  });
  const [menuFilter, setMenuFilter] = useState('');
  const [loadingData, setLoadingData] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [resendingOrderId, setResendingOrderId] = useState<string | null>(null);
  const [editingWaPhone, setEditingWaPhone] = useState(false);
  const [waPhoneInput, setWaPhoneInput] = useState(adminWhatsappPhone);
  const [waPhoneError, setWaPhoneError] = useState('');
  const [waPhoneSaving, setWaPhoneSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resettingData, setResettingData] = useState(false);

  useEffect(() => {
    setWaPhoneInput(adminWhatsappPhone);
  }, [adminWhatsappPhone]);

  useEffect(() => {
    fetch('/api/admin/auth-status')
      .then((r) => r.json())
      .then((data: { mode?: 'env' | 'claimed' | 'unclaimed' }) => {
        setAuthMode(data.mode || 'unclaimed');
      })
      .catch(() => setAuthMode('unclaimed'));
  }, []);

  const loadDashboard = useCallback(
    async (activeToken: string, silent = false) => {
      if (!silent) setLoadingData(true);
      try {
        const resp = await fetch('/api/admin/orders', {
          headers: { Authorization: `Bearer ${activeToken}` },
        });
        if (resp.status === 401) {
          onSetToken(null);
          return;
        }
        const data = (await resp.json()) as {
          orders: Order[];
          contacts: ContactSubmission[];
          feedbacks?: FeedbackEntry[];
          whatsappLogs?: WhatsAppLogEntry[];
          unavailableIds: string[];
          adminWhatsappPhone?: string;
          metrics: AdminMetrics;
        };
        setOrders(data.orders || []);
        setContacts(data.contacts || []);
        setFeedbackCount(Array.isArray(data.feedbacks) ? data.feedbacks.length : 0);
        setWhatsappLogs(data.whatsappLogs || []);
        setUnavailableIds(data.unavailableIds || []);
        onAvailabilityChanged(data.unavailableIds || []);
        if (data.adminWhatsappPhone) {
          onAdminWhatsappPhoneChange(data.adminWhatsappPhone);
        }
        if (data.metrics) setMetrics(data.metrics);
      } catch {
        // ignore transient poll failures
      } finally {
        if (!silent) setLoadingData(false);
      }
    },
    [onAvailabilityChanged, onAdminWhatsappPhoneChange, onSetToken],
  );

  useEffect(() => {
    if (!token) return;
    loadDashboard(token);
    const timer = window.setInterval(() => loadDashboard(token, true), 4000);
    return () => window.clearInterval(timer);
  }, [token, loadDashboard, refreshTrigger]);

  const [pushStatusMsg, setPushStatusMsg] = useState<string>('');

  useEffect(() => {
    if (highlightedOrderId) {
      setActiveTab('orders');
      window.setTimeout(() => {
        document
          .getElementById(`admin-order-${highlightedOrderId}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 150);
    }
  }, [highlightedOrderId]);

  const handleRequestDeviceAlerts = async () => {
    if (!token) return;
    setPushStatusMsg('');
    const result = await subscribeAdminWebPush(token, true);
    if (result.permission !== 'unsupported') {
      setNotifPermission(result.permission);
    }
    if (result.ok && result.permission === 'granted') {
      setPushStatusMsg('Home Screen Push Notifications enabled for this Admin device.');
    } else if (result.error) {
      setPushStatusMsg(result.error);
    }
  };

  const handleSaveAdminWhatsapp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setWaPhoneError('');
    setWaPhoneSaving(true);
    try {
      const resp = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ adminWhatsappPhone: waPhoneInput }),
      });
      const data = (await resp.json()) as { adminWhatsappPhone?: string; error?: string };
      if (!resp.ok || !data.adminWhatsappPhone) {
        throw new Error(data.error || 'Could not save WhatsApp number.');
      }
      onAdminWhatsappPhoneChange(data.adminWhatsappPhone);
      setEditingWaPhone(false);
    } catch (err) {
      setWaPhoneError(err instanceof Error ? err.message : 'Unable to save WhatsApp number.');
    } finally {
      setWaPhoneSaving(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (authMode === 'unclaimed') {
      if (passcode.trim().length < 6) {
        setAuthError('Set an owner passcode of at least 6 characters.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setAuthError('Passcodes do not match.');
        return;
      }
    }

    setAuthLoading(true);
    try {
      const endpoint = authMode === 'unclaimed' ? '/api/admin/claim' : '/api/admin/login';
      const resp = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ passcode }),
      });
      const data = (await resp.json()) as { token?: string; error?: string };
      if (!resp.ok || !data.token) {
        throw new Error(data.error || 'Authentication failed.');
      }
      onSetToken(data.token);
      setAuthMode('claimed');
      setPasscode('');
      setConfirmPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleMarkPaymentDone = async (orderId: string) => {
    if (!token) return;
    setUpdatingOrderId(orderId);
    try {
      const resp = await fetch('/api/send-whatsapp-payment-done', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ orderId }),
      });
      if (resp.ok) {
        await loadDashboard(token, true);
      }
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    payload: { status?: OrderStatus; paymentStatus?: PaymentStatus },
  ) => {
    if (!token) return;
    setUpdatingOrderId(orderId);
    try {
      const resp = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (resp.ok) {
        await loadDashboard(token, true);
      }
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleToggleItemAvailability = async (menuItemId: string, makeAvailable: boolean) => {
    if (!token) return;
    const resp = await fetch('/api/admin/menu-availability', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ menuItemId, available: makeAvailable }),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { unavailableIds: string[] };
      setUnavailableIds(data.unavailableIds);
      onAvailabilityChanged(data.unavailableIds);
    }
  };

  const handleResetAllData = async () => {
    if (!token || resettingData) return;
    setResettingData(true);
    try {
      const resp = await fetch('/api/admin/reset-data', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.status === 401) {
        onSetToken(null);
        return;
      }
      if (resp.ok) {
        setOrders([]);
        setContacts([]);
        setWhatsappLogs([]);
        setUnavailableIds([]);
        onAvailabilityChanged([]);
        setMetrics({
          todayRevenue: 0,
          totalRevenueAll: 0,
          todayOrderCount: 0,
          totalOrderCount: 0,
          activeKitchenCount: 0,
          paidCounterCount: 0,
        });
        setConfirmReset(false);
        onDataReset?.();
        setPushStatusMsg('All admin orders, WhatsApp logs, inquiries, and counters have been reset.');
      }
    } finally {
      setResettingData(false);
    }
  };

  const handleResendWhatsappWebhook = async (order: Order) => {
    if (!token) return;
    setResendingOrderId(order.id);
    try {
      await fetch('/api/notify-admin-whatsapp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          orderId: order.id,
          orderType: order.orderType,
          tableNumber: order.tableNumber,
          customerName: order.customerName,
          customerPhone: order.whatsappPhone,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          items: order.items.map((it) => ({
            menuItemId: it.menuItemId,
            name: it.name,
            portion: it.portion,
            qty: it.quantity,
            price: it.unitPrice,
            imageUrl: it.imageUrl,
            notes: it.notes,
          })),
          totalAmount: order.totalAmount,
        }),
      });
      await loadDashboard(token, true);
    } finally {
      setResendingOrderId(null);
    }
  };

  const unavailableSet = useMemo(() => new Set(unavailableIds), [unavailableIds]);
  const categoryTitleMap = useMemo(
    () => new Map(MENU_CATEGORIES.map((c) => [c.id, c.title])),
    [],
  );

  const filteredMenuItems = useMemo(() => {
    const q = menuFilter.trim().toLowerCase();
    if (!q) return MENU_ITEMS;
    return MENU_ITEMS.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (categoryTitleMap.get(item.categoryId)?.toLowerCase().includes(q) ?? false),
    );
  }, [menuFilter, categoryTitleMap]);

  if (sessionLoading && !token) {
    return (
      <div className="min-h-[75vh] bg-white flex items-center justify-center px-4 py-16">
        <div className="border border-[#111111] px-6 py-5 text-center space-y-2">
          <Lock className="h-5 w-5 mx-auto text-[#111111]" />
          <p className="text-xs font-semibold text-[#111111]">Checking Admin Session...</p>
        </div>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="min-h-[75vh] bg-white flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md border border-[#111111] bg-white">
          <div className="bg-[#111111] text-white px-6 py-5 flex items-center gap-3">
            <Lock className="h-5 w-5" />
            <div>
              <h1 className="font-display text-lg font-bold">Owner Admin Console</h1>
              <p className="text-xs text-white/75">The Yumm Yumm · Katwaria Sarai</p>
            </div>
          </div>

          <form onSubmit={handleAuthSubmit} className="p-6 space-y-4">
            {authMode === 'loading' ? (
              <p className="text-sm text-[#555555]">Checking admin configuration...</p>
            ) : authMode === 'unclaimed' ? (
              <>
                <div className="border border-[#111111]/20 bg-[#111111]/[0.03] p-3.5 text-xs text-[#333333] leading-relaxed">
                  <strong>First-Run Owner Setup:</strong> Claim your Admin Dashboard passcode below
                  to protect live orders, revenue metrics, and menu toggles.
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Create Owner Passcode (min 6 chars) *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="w-full border border-[#111111] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#111111]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5">
                    Confirm Passcode *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    className="w-full border border-[#111111] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#111111]"
                  />
                </div>
              </>
            ) : (
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Enter Owner Passcode *
                </label>
                <input
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border border-[#111111] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#111111]"
                />
              </div>
            )}

            {authError && (
              <div className="border border-[#111111] bg-[#111111]/5 px-3.5 py-2.5 text-xs font-medium">
                {authError}
              </div>
            )}

            <TactileButton
              type="submit"
              disabled={authLoading || authMode === 'loading'}
              className="w-full bg-[#111111] text-white border border-[#111111] py-3 text-sm font-bold hover:bg-white hover:text-[#111111]"
            >
              {authLoading
                ? 'Verifying...'
                : authMode === 'unclaimed'
                  ? 'Claim Admin Access'
                  : 'Unlock Dashboard'}
            </TactileButton>

            {onExitAdmin && (
              <button
                type="button"
                onClick={onExitAdmin}
                className="w-full pt-1 text-center text-xs font-semibold text-[#555555] hover:text-[#111111] hover:underline underline-offset-4 cursor-pointer"
              >
                Back to Customer Menu
              </button>
            )}
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-[80vh]">
      {/* Top Admin Header */}
      <section className="bg-[#111111] text-white border-b border-[#111111]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <ScriptFlourish label="Kitchen & Revenue Operations" light />
            <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight">
              The Yumm Yumm — Owner Console
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {notifPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={handleRequestDeviceAlerts}
                className={`inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  notifPermission === 'granted'
                    ? 'border-white bg-white/15 text-white'
                    : 'border-white/40 text-white hover:bg-white hover:text-[#111111]'
                }`}
              >
                <Bell className="h-3.5 w-3.5" />
                <span>
                  {notifPermission === 'granted'
                    ? 'Home Screen Push: On'
                    : 'Enable Home Screen Push'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleSound}
              className="inline-flex items-center gap-1.5 border border-white/40 px-3 py-2 text-xs font-semibold text-white hover:bg-white hover:text-[#111111] transition-colors cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span>{soundEnabled ? 'Sound: On' : 'Muted'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onTestPopup();
                if (token) {
                  fetch('/api/admin/push/test', {
                    method: 'POST',
                    headers: { Authorization: `Bearer ${token}` },
                  }).catch(() => {});
                }
              }}
              className="inline-flex items-center gap-1.5 border border-white/40 px-3 py-2 text-xs font-semibold text-white hover:bg-white hover:text-[#111111] transition-colors cursor-pointer"
            >
              <BellRing className="h-3.5 w-3.5" />
              <span>Test Alert &amp; Push</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('history');
                window.setTimeout(() => {
                  document
                    .getElementById('admin-workspace-tabs')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 60);
              }}
              className={`inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'history'
                  ? 'border-white bg-white text-[#111111]'
                  : 'border-white/40 text-white hover:bg-white hover:text-[#111111]'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>History</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('feedback');
                window.setTimeout(() => {
                  document
                    .getElementById('admin-workspace-tabs')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 60);
              }}
              className={`inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'feedback'
                  ? 'border-white bg-white text-[#111111]'
                  : 'border-white/40 text-white hover:bg-white hover:text-[#111111]'
              }`}
            >
              <MessageSquareHeart className="h-3.5 w-3.5" />
              <span>Feedback ({feedbackCount})</span>
            </button>
            <button
              type="button"
              onClick={() => loadDashboard(token)}
              className="inline-flex items-center gap-1.5 border border-white/40 px-3 py-2 text-xs font-semibold text-white hover:bg-white hover:text-[#111111] transition-colors cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset((prev) => !prev)}
              className="inline-flex items-center gap-1.5 border border-white/40 px-3 py-2 text-xs font-semibold text-white hover:bg-white hover:text-[#111111] transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Reset Data</span>
            </button>
            {onExitAdmin && (
              <button
                type="button"
                onClick={onExitAdmin}
                className="inline-flex items-center gap-1.5 border border-white/40 px-3 py-2 text-xs font-semibold text-white hover:bg-white hover:text-[#111111] transition-colors cursor-pointer"
              >
                <Utensils className="h-3.5 w-3.5" />
                <span>Storefront</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => (onLogout ? onLogout() : onSetToken(null))}
              className="inline-flex items-center gap-1.5 border border-white px-3 py-2 text-xs font-semibold bg-white text-[#111111] hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {confirmReset && (
          <div className="border-2 border-[#111111] bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[#111111]">
                Reset Live Operational Queue?
              </p>
              <p className="text-xs text-[#555555]">
                Clears the active Live Orders queue, WhatsApp logs, loyalty balances, customer inquiries, and resets menu items to Available. Your 10,000-Year Order History Archive and Customer Feedback stay permanently preserved.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={resettingData}
                onClick={handleResetAllData}
                className="bg-[#111111] text-white border border-[#111111] px-4 py-2 text-xs font-bold hover:bg-white hover:text-[#111111] transition-colors cursor-pointer whitespace-nowrap"
              >
                {resettingData ? 'Resetting...' : 'Confirm Reset'}
              </button>
              <button
                type="button"
                disabled={resettingData}
                onClick={() => setConfirmReset(false)}
                className="border border-[#111111]/40 px-3.5 py-2 text-xs font-semibold hover:border-[#111111] cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
        {pushStatusMsg && (
          <div className="border border-[#111111] bg-[#111111] text-white px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-3">
            <span>{pushStatusMsg}</span>
            <button
              type="button"
              onClick={() => setPushStatusMsg('')}
              className="underline underline-offset-4 cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
        {/* Daily Revenue Metrics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#111111] divide-y lg:divide-y-0 lg:divide-x divide-[#111111]">
          <div className="p-5">
            <div className="flex items-center justify-between text-xs text-[#555555]">
              <span>Today&apos;s Paid Revenue</span>
              <IndianRupee className="h-4 w-4 text-[#111111]" />
            </div>
            <div className="mt-2 font-mono-tabular text-2xl sm:text-3xl font-bold text-[#111111]">
              ₹{metrics.todayRevenue}
            </div>
            <p className="mt-1 text-xs text-[#555555] font-mono-tabular">
              Total All-Time: ₹{metrics.totalRevenueAll}
            </p>
          </div>

          <div className="p-5">
            <div className="text-xs text-[#555555]">Today&apos;s Orders</div>
            <div className="mt-2 font-mono-tabular text-2xl sm:text-3xl font-bold text-[#111111]">
              {metrics.todayOrderCount}
            </div>
            <p className="mt-1 text-xs text-[#555555] font-mono-tabular">
              All Orders: {metrics.totalOrderCount}
            </p>
          </div>

          <div className="p-5">
            <div className="text-xs text-[#555555]">Active Kitchen Queue</div>
            <div className="mt-2 font-mono-tabular text-2xl sm:text-3xl font-bold text-[#111111]">
              {metrics.activeKitchenCount}
            </div>
            <p className="mt-1 text-xs text-[#555555]">Pending serve / pickup</p>
          </div>

          <div className="p-5">
            <div className="text-xs text-[#555555]">Paid at Counter</div>
            <div className="mt-2 font-mono-tabular text-2xl sm:text-3xl font-bold text-[#111111]">
              {metrics.paidCounterCount}
            </div>
            <p className="mt-1 text-xs text-[#555555]">Settled at billing counter</p>
          </div>
        </div>

        {/* Admin WhatsApp Alert Bar */}
        <div className="border border-[#111111] bg-[#111111]/[0.02] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <MessageCircle className="h-4 w-4 text-[#111111] shrink-0" />
            <div>
              <p className="text-xs font-bold text-[#111111]">
                Admin Order WhatsApp Alert Number:{' '}
                <span className="font-mono-tabular">+91 {adminWhatsappPhone}</span>
              </p>
              <p className="text-[11px] text-[#555555]">
                Every confirmed order sends an alert payload and 1-tap WhatsApp popup link to this number.
              </p>
            </div>
          </div>

          {editingWaPhone ? (
            <form onSubmit={handleSaveAdminWhatsapp} className="flex flex-wrap items-center gap-2">
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                required
                value={waPhoneInput}
                onChange={(e) => setWaPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="10-digit WhatsApp"
                className="w-36 border border-[#111111] bg-white px-2.5 py-1.5 text-xs font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#111111]"
              />
              <button
                type="submit"
                disabled={waPhoneSaving}
                className="bg-[#111111] text-white border border-[#111111] px-3 py-1.5 text-xs font-semibold hover:bg-white hover:text-[#111111] transition-colors cursor-pointer"
              >
                {waPhoneSaving ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingWaPhone(false);
                  setWaPhoneError('');
                  setWaPhoneInput(adminWhatsappPhone);
                }}
                className="border border-[#111111]/40 px-2.5 py-1.5 text-xs font-semibold hover:border-[#111111] cursor-pointer"
              >
                Cancel
              </button>
              {waPhoneError && (
                <span className="text-[11px] font-medium text-[#111111]">{waPhoneError}</span>
              )}
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setEditingWaPhone(true)}
              className="self-start sm:self-auto border border-[#111111] bg-white px-3 py-1.5 text-xs font-semibold hover:bg-[#111111] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Change WhatsApp #
            </button>
          )}
        </div>

        {/* Workspace Section Tabs */}
        <div
          id="admin-workspace-tabs"
          className="flex flex-wrap items-center gap-2 border-b border-[#111111] pb-4"
        >
          {(
            [
              { id: 'orders', label: `Live Orders (${orders.length})` },
              { id: 'history', label: 'History' },
              { id: 'feedback', label: `Feedback (${feedbackCount})` },
              { id: 'whatsapp', label: `WhatsApp Logs (${whatsappLogs.length})` },
              { id: 'menu', label: `Menu Availability (${MENU_ITEMS.length - unavailableIds.length}/${MENU_ITEMS.length})` },
              { id: 'messages', label: `Customer Inquiries (${contacts.length})` },
              { id: 'qr', label: 'Website & Table QR' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-[#111111] border-[#111111]/25 hover:border-[#111111]'
              }`}
            >
              {tab.id === 'history' && <History className="h-3.5 w-3.5" />}
              {tab.id === 'feedback' && <MessageSquareHeart className="h-3.5 w-3.5" />}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: LIVE INCOMING ORDERS */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="border border-dashed border-[#111111]/30 p-12 text-center space-y-2">
                <Utensils className="h-7 w-7 mx-auto text-[#111111]" />
                <h2 className="font-display text-lg font-bold">No incoming orders yet</h2>
                <p className="text-sm text-[#555555]">
                  Live Dine-In and Takeaway orders from the storefront will appear here
                  automatically.
                </p>
              </div>
            ) : (
              orders.map((order) => {
                const isHighlighted = highlightedOrderId === order.id;
                return (
                <article
                  key={order.id}
                  id={`admin-order-${order.id}`}
                  className={`bg-white p-5 space-y-4 transition-all ${
                    isHighlighted
                      ? 'border-2 border-[#111111] ring-4 ring-[#111111]/15'
                      : 'border border-[#111111]'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#111111]/15 pb-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono-tabular text-base font-bold text-[#111111]">
                          #{order.orderNumber}
                        </span>
                        {order.orderType === 'Dine-In' ? (
                          <span className="bg-[#111111] text-white px-2.5 py-0.5 text-xs font-bold font-mono-tabular">
                            TABLE #{order.tableNumber || 'N/A'} · DINE-IN
                          </span>
                        ) : (
                          <span className="border border-[#111111] px-2.5 py-0.5 text-xs font-bold uppercase">
                            {order.orderType}
                          </span>
                        )}
                        <span className="text-xs font-semibold text-[#111111]">
                          Payment: {order.paymentStatus}
                        </span>
                      </div>
                      <p className="text-xs text-[#555555]">
                        {order.customerName} · +91 {order.whatsappPhone}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono-tabular text-lg font-bold text-[#111111]">
                        ₹{order.totalAmount}
                      </span>
                      {order.paymentStatus !== 'Paid at Counter' ? (
                        <TactileButton
                          type="button"
                          disabled={updatingOrderId === order.id}
                          onClick={() => handleMarkPaymentDone(order.id)}
                          className="bg-[#111111] text-white border border-[#111111] px-3 py-1.5 text-xs font-semibold hover:bg-white hover:text-[#111111]"
                        >
                          {updatingOrderId === order.id
                            ? 'Completing...'
                            : 'Mark Payment Completed / Paid at Counter'}
                        </TactileButton>
                      ) : (
                        order.paymentDoneWhatsappDispatch?.waLink && (
                          <a
                            href={order.paymentDoneWhatsappDispatch.waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 border border-[#111111] bg-white px-3 py-1.5 text-xs font-semibold text-[#111111] hover:bg-[#111111] hover:text-white transition-colors"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>Have a nice day! WhatsApp</span>
                          </a>
                        )
                      )}
                    </div>
                  </div>

                  {/* Items ordered with Dish Thumbnails */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                    {order.items.map((item, idx) => (
                      <div
                        key={`${order.id}-${idx}`}
                        className="border border-[#111111]/15 px-3 py-2 text-xs flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {item.imageUrl && (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              className="h-9 w-9 shrink-0 object-cover border border-[#111111]/20"
                            />
                          )}
                          <div className="min-w-0">
                            <span className="font-semibold">
                              {item.quantity}x {item.name}
                            </span>{' '}
                            <span className="text-[#555555]">({item.portion})</span>
                            {item.notes && (
                              <p className="text-[11px] text-[#555555] truncate">
                                Note: {item.notes}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="font-mono-tabular shrink-0">₹{item.lineTotal}</span>
                      </div>
                    ))}
                  </div>

                  {/* One-Click Order Status & WhatsApp Buttons */}
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      {ORDER_STATUSES.map((st) => {
                        const active = order.status === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={updatingOrderId === order.id}
                            onClick={() => handleUpdateOrder(order.id, { status: st })}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#111111] text-white border-[#111111]'
                                : 'bg-white text-[#111111] border-[#111111]/30 hover:border-[#111111]'
                            }`}
                          >
                            {active && <Check className="h-3 w-3" />}
                            <span>{st}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={resendingOrderId === order.id}
                        onClick={() => handleResendWhatsappWebhook(order)}
                        className="inline-flex items-center gap-1.5 border border-[#111111]/40 px-2.5 py-1 text-[11px] font-semibold text-[#111111] hover:border-[#111111] transition-colors cursor-pointer"
                      >
                        <Send className="h-3 w-3" />
                        <span>
                          {resendingOrderId === order.id ? 'Dispatching...' : 'Dispatch Webhook'}
                        </span>
                      </button>

                      <a
                        href={buildAdminOrderWhatsAppLink(order, adminWhatsappPhone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 border border-[#111111] px-2.5 py-1 text-[11px] font-semibold text-[#111111] hover:bg-[#111111] hover:text-white transition-colors"
                      >
                        <MessageCircle className="h-3 w-3" />
                        <span>Send to Admin WhatsApp</span>
                      </a>

                      <span className="font-mono-tabular text-[11px] text-[#555555]">
                        {new Date(order.createdAt).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                  </div>
                </article>
                );
              })
            )}
          </div>
        )}

        {/* TAB: PERMANENT ORDER HISTORY ARCHIVE (10,000-YEAR RETENTION) */}
        {activeTab === 'history' && (
          <AdminOrderHistoryView
            token={token}
            refreshTrigger={refreshTrigger}
            liveOrderCount={orders.length}
            onAuthExpired={() => onSetToken(null)}
          />
        )}

        {/* TAB: CUSTOMER FEEDBACK & RATINGS */}
        {activeTab === 'feedback' && (
          <AdminFeedbackView
            token={token}
            refreshTrigger={refreshTrigger}
            onAuthExpired={() => onSetToken(null)}
          />
        )}

        {/* TAB 2: WHATSAPP DISPATCH LOGS (TEXT + DISH IMAGES) */}
        {activeTab === 'whatsapp' && (
          <div className="space-y-4">
            {whatsappLogs.length === 0 ? (
              <div className="border border-dashed border-[#111111]/30 p-12 text-center space-y-2">
                <MessageCircle className="h-7 w-7 mx-auto text-[#111111]" />
                <h2 className="font-display text-lg font-bold">No WhatsApp dispatches logged yet</h2>
                <p className="text-sm text-[#555555]">
                  Incoming Admin order alerts and Customer confirmations with dish photo payloads
                  will be recorded here automatically.
                </p>
              </div>
            ) : (
              whatsappLogs.map((log) => (
                <article
                  key={log.id}
                  className="border border-[#111111] bg-white p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#111111]/15 pb-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          log.recipientRole === 'admin'
                            ? 'bg-[#111111] text-white'
                            : log.eventType === 'customer_payment_farewell'
                              ? 'bg-[#111111]/10 border border-[#111111] text-[#111111]'
                              : 'border border-[#111111] text-[#111111]'
                        }`}
                      >
                        {log.recipientRole === 'admin'
                          ? 'Admin Alert'
                          : log.eventType === 'customer_payment_farewell'
                            ? 'Payment Farewell ("Have a nice day!")'
                            : 'Customer Confirmation'}
                      </span>
                      <span className="font-mono-tabular text-xs font-bold text-[#111111]">
                        #{log.orderNumber} → +91 {log.recipientPhone}
                      </span>
                      <span className="text-[11px] font-mono-tabular text-[#555555]">
                        Provider: {log.provider}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <a
                        href={log.waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 border border-[#111111] px-2.5 py-1 text-[11px] font-semibold hover:bg-[#111111] hover:text-white transition-colors"
                      >
                        <span>Open in WhatsApp</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <span className="font-mono-tabular text-[11px] text-[#555555]">
                        {new Date(log.createdAt).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                  </div>

                  <pre className="whitespace-pre-wrap font-sans bg-[#111111]/[0.03] border border-[#111111]/15 p-3.5 text-xs leading-relaxed text-[#111111]">
                    {log.message}
                  </pre>

                  {log.dishImages.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                        Attached Dish Images ({log.dishImages.length})
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        {log.dishImages.map((img, i) => (
                          <div
                            key={`${log.id}-img-${i}`}
                            className="flex items-center gap-2 border border-[#111111]/20 bg-white pr-3"
                          >
                            <img
                              src={img.imageUrl}
                              alt={img.name}
                              referrerPolicy="no-referrer"
                              className="h-10 w-10 object-cover"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#111111]">{img.name}</p>
                              <p className="text-[10px] font-mono-tabular text-[#555555] truncate max-w-[200px]">
                                {log.mediaUrls[i] || img.imageUrl}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        )}

        {/* TAB 2: MENU ITEM AVAILABILITY TOGGLES */}
        {activeTab === 'menu' && (
          <div className="space-y-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#555555]" />
              <input
                type="search"
                value={menuFilter}
                onChange={(e) => setMenuFilter(e.target.value)}
                placeholder="Filter menu items by name or category..."
                className="w-full border border-[#111111] pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#111111]"
              />
            </div>

            <div className="border border-[#111111] divide-y divide-[#111111]/15">
              {filteredMenuItems.map((item) => {
                const isAvailable = !unavailableSet.has(item.id);
                const priceLabel =
                  item.priceHalf && item.priceFull
                    ? `₹${item.priceHalf} / ₹${item.priceFull}`
                    : `₹${item.priceSingle ?? item.priceFull ?? 0}`;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-[#111111]/[0.02]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#111111] truncate">{item.name}</p>
                      <p className="text-xs text-[#555555]">
                        {categoryTitleMap.get(item.categoryId)} ·{' '}
                        <span className="font-mono-tabular">{priceLabel}</span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleItemAvailability(item.id, !isAvailable)}
                      className={`px-3.5 py-1.5 text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isAvailable
                          ? 'bg-[#111111] text-white border-[#111111] hover:bg-white hover:text-[#111111]'
                          : 'bg-white text-[#555555] border-[#111111]/40 hover:border-[#111111] hover:text-[#111111]'
                      }`}
                    >
                      {isAvailable ? 'Available' : 'Sold Out'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: CUSTOMER INQUIRIES */}
        {activeTab === 'messages' && (
          <div className="space-y-4">
            {contacts.length === 0 ? (
              <div className="border border-dashed border-[#111111]/30 p-12 text-center space-y-2">
                <MessageSquare className="h-7 w-7 mx-auto text-[#111111]" />
                <h2 className="font-display text-lg font-bold">No inquiries yet</h2>
                <p className="text-sm text-[#555555]">
                  Messages sent from the Contact page will appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {contacts.map((c) => (
                  <div key={c.id} className="border border-[#111111] p-5 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-base font-bold">{c.subject}</h3>
                        <p className="text-xs text-[#555555]">
                          {c.name} · +91 {c.phone}
                          {c.email ? ` · ${c.email}` : ''}
                        </p>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-[#555555]">
                        {new Date(c.createdAt).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                    <p className="text-sm text-[#222222] leading-relaxed pt-1">{c.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: WEBSITE & TABLE QR CODE GENERATOR / STANDEE */}
        {activeTab === 'qr' && (
          <div className="space-y-4">
            <WebsiteQRCard mode="admin" />
          </div>
        )}
      </div>
    </div>
  );
}
