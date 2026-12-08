import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  Search,
  X,
} from 'lucide-react';
import type {
  Order,
  OrderHistoryPagination,
  OrderHistoryRetention,
  OrderHistoryResponse,
  OrderHistorySummary,
  OrderType,
  PaymentStatus,
} from '../types.ts';
import { TactileButton } from './ScrollReveal.tsx';

interface AdminOrderHistoryViewProps {
  token: string;
  refreshTrigger: number;
  liveOrderCount: number;
  onAuthExpired: () => void;
}

type DatePreset = 'all' | 'today' | 'week' | 'month' | 'custom';

const DATE_PRESETS: Array<{ id: DatePreset; label: string }> = [
  { id: 'all', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'custom', label: 'Custom Dates' },
];

function formatIstParts(isoTimestamp: string): {
  dateLabel: string;
  dayLabel: string;
  timeLabel: string;
  fullLabel: string;
} {
  try {
    const dt = new Date(isoTimestamp);
    const dateLabel = dt.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const dayLabel = dt.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
    });
    const timeLabel = dt.toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return {
      dateLabel,
      dayLabel,
      timeLabel: `${timeLabel} IST`,
      fullLabel: `${dayLabel}, ${dateLabel} · ${timeLabel} IST`,
    };
  } catch {
    return {
      dateLabel: isoTimestamp,
      dayLabel: '',
      timeLabel: '',
      fullLabel: isoTimestamp,
    };
  }
}

function escapeCsvField(raw: unknown): string {
  const str = String(raw ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AdminOrderHistoryView({
  token,
  refreshTrigger,
  liveOrderCount,
  onAuthExpired,
}: AdminOrderHistoryViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [orderTypeFilter, setOrderTypeFilter] = useState<'all' | OrderType>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentStatus>('all');
  const [page, setPage] = useState(1);

  const [orders, setOrders] = useState<Order[]>([]);
  const [summary, setSummary] = useState<OrderHistorySummary>({
    totalOrders: 0,
    totalRevenue: 0,
    paidOrdersCount: 0,
    paidRevenue: 0,
    pendingOrdersCount: 0,
    pendingRevenue: 0,
  });
  const [pagination, setPagination] = useState<OrderHistoryPagination>({
    page: 1,
    limit: 25,
    total: 0,
    totalPages: 1,
  });
  const [retention, setRetention] = useState<OrderHistoryRetention>({
    policy: '10000_YEARS',
    years: 10000,
    autoPurge: false,
    ttlSeconds: null,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exportingCsv, setExportingCsv] = useState(false);
  const [preparingPrint, setPreparingPrint] = useState(false);
  const [printOrders, setPrintOrders] = useState<Order[] | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const buildQueryString = useCallback(
    (overrideLimit?: string, overridePage?: number) => {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('q', debouncedSearch);
      params.set('preset', datePreset);
      if (datePreset === 'custom') {
        if (fromDate) params.set('from', fromDate);
        if (toDate) params.set('to', toDate);
      }
      if (orderTypeFilter !== 'all') params.set('orderType', orderTypeFilter);
      if (paymentFilter !== 'all') params.set('paymentStatus', paymentFilter);
      params.set('page', String(overridePage ?? page));
      params.set('limit', overrideLimit ?? '25');
      return params.toString();
    },
    [debouncedSearch, datePreset, fromDate, toDate, orderTypeFilter, paymentFilter, page],
  );

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = buildQueryString();
      const resp = await fetch(`/api/orders/history?${qs}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.status === 401) {
        onAuthExpired();
        return;
      }
      if (!resp.ok) {
        const body = (await resp.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'Could not load order history archive.');
      }
      const data = (await resp.json()) as OrderHistoryResponse;
      if (!isMountedRef.current) return;
      setOrders(data.orders || []);
      if (data.summary) setSummary(data.summary);
      if (data.pagination) setPagination(data.pagination);
      if (data.retention) setRetention(data.retention);
    } catch (err) {
      if (!isMountedRef.current) return;
      setError(err instanceof Error ? err.message : 'Unable to load order history.');
    } finally {
      if (isMountedRef.current) setLoading(false);
    }
  }, [buildQueryString, onAuthExpired, token]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory, refreshTrigger, liveOrderCount]);

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    datePreset !== 'all' ||
    Boolean(fromDate) ||
    Boolean(toDate) ||
    orderTypeFilter !== 'all' ||
    paymentFilter !== 'all';

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setDatePreset('all');
    setFromDate('');
    setToDate('');
    setOrderTypeFilter('all');
    setPaymentFilter('all');
    setPage(1);
  };

  const handleDownloadCsv = async () => {
    if (exportingCsv) return;
    setExportingCsv(true);
    setError('');
    try {
      const qs = buildQueryString('all', 1);
      const resp = await fetch(`/api/orders/history?${qs}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.status === 401) {
        onAuthExpired();
        return;
      }
      if (!resp.ok) {
        throw new Error('Could not export order history CSV.');
      }
      const data = (await resp.json()) as OrderHistoryResponse;
      const rows = data.orders || [];

      const headers = [
        'Order ID',
        'Order Date (IST)',
        'Day',
        'Order Time (IST)',
        'Paid Timestamp (IST)',
        'Order Type',
        'Table Number',
        'Customer Name',
        'WhatsApp Phone',
        'Ordered Dishes',
        'Kitchen Status',
        'Payment Method',
        'Payment Status',
        'Subtotal (INR)',
        'Loyalty Discount (INR)',
        'GST (INR)',
        'Total Amount (INR)',
        'Retention Policy',
      ];

      const csvLines = [
        headers.map(escapeCsvField).join(','),
        ...rows.map((ord) => {
          const orderedParts = formatIstParts(ord.orderedAt || ord.createdAt);
          const paidParts = ord.paidAt ? formatIstParts(ord.paidAt).fullLabel : 'Pending';
          const dishesText = ord.items
            .map((it) => `${it.quantity}x ${it.name} (${it.portion}) [₹${it.lineTotal}]`)
            .join('; ');
          return [
            `#${ord.orderNumber}`,
            orderedParts.dateLabel,
            orderedParts.dayLabel,
            orderedParts.timeLabel,
            paidParts,
            ord.orderType,
            ord.orderType === 'Dine-In' ? ord.tableNumber || 'N/A' : 'Takeaway',
            ord.customerName,
            `+91 ${ord.whatsappPhone}`,
            dishesText,
            ord.status,
            ord.paymentMethod,
            ord.paymentStatus,
            ord.subtotal,
            ord.loyaltyDiscountAmount,
            ord.taxAmount,
            ord.totalAmount,
            ord.retentionPolicy || retention.policy,
          ]
            .map(escapeCsvField)
            .join(',');
        }),
      ];

      const blob = new Blob([csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const todayKey = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());
      a.href = url;
      a.download = `the-yumm-yumm-order-history-${todayKey}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export CSV.');
    } finally {
      setExportingCsv(false);
    }
  };

  const handlePrintReport = async () => {
    if (preparingPrint) return;
    setPreparingPrint(true);
    setError('');
    try {
      const qs = buildQueryString('all', 1);
      const resp = await fetch(`/api/orders/history?${qs}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (resp.status === 401) {
        onAuthExpired();
        return;
      }
      if (!resp.ok) {
        throw new Error('Could not prepare printable report.');
      }
      const data = (await resp.json()) as OrderHistoryResponse;
      setPrintOrders(data.orders || []);
      window.setTimeout(() => {
        window.print();
        window.setTimeout(() => {
          if (isMountedRef.current) setPrintOrders(null);
        }, 300);
      }, 80);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to prepare report for print.');
    } finally {
      setPreparingPrint(false);
    }
  };

  const displayOrders = printOrders ?? orders;

  return (
    <div className="space-y-6">
      {/* Header & Retention Metadata */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#111111]/20 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Archive className="h-4 w-4 text-[#111111]" />
            <h2 className="font-display text-xl font-bold text-[#111111]">
              Permanent Order History Archive
            </h2>
          </div>
          <p className="text-xs text-[#555555]">
            <span className="font-mono-tabular font-semibold text-[#111111]">
              {retention.years.toLocaleString('en-IN')}-Year Retention Policy ({retention.policy})
            </span>{' '}
            · Automatic deletion &amp; TTL purging disabled · Timestamps in IST (Asia/Kolkata)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <TactileButton
            type="button"
            disabled={exportingCsv || summary.totalOrders === 0}
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 border border-[#111111] bg-white px-3.5 py-2 text-xs font-bold text-[#111111] hover:bg-[#111111] hover:text-white disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exportingCsv ? 'Exporting CSV...' : 'Download CSV'}</span>
          </TactileButton>

          <TactileButton
            type="button"
            disabled={preparingPrint || summary.totalOrders === 0}
            onClick={handlePrintReport}
            className="inline-flex items-center gap-1.5 border border-[#111111] bg-[#111111] px-3.5 py-2 text-xs font-bold text-white hover:bg-white hover:text-[#111111] disabled:opacity-40"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{preparingPrint ? 'Preparing...' : 'Print Report'}</span>
          </TactileButton>
        </div>
      </div>

      {/* Filtered Summary Totals Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#111111] divide-y lg:divide-y-0 lg:divide-x divide-[#111111]">
        <div className="p-4 sm:p-5">
          <p className="text-xs text-[#555555]">Archived Orders (Filtered)</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-bold text-[#111111]">
            {summary.totalOrders}
          </p>
          <p className="mt-0.5 text-[11px] text-[#555555]">From Day 1 onward</p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs text-[#555555]">Gross Order Value</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-bold text-[#111111]">
            ₹{summary.totalRevenue.toLocaleString('en-IN')}
          </p>
          <p className="mt-0.5 text-[11px] text-[#555555]">Incl. 5% GST &amp; discounts</p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs text-[#555555]">Paid at Counter</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-bold text-[#111111]">
            ₹{summary.paidRevenue.toLocaleString('en-IN')}
          </p>
          <p className="mt-0.5 text-[11px] font-mono-tabular text-[#555555]">
            {summary.paidOrdersCount} settled order{summary.paidOrdersCount === 1 ? '' : 's'}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-xs text-[#555555]">Pending at Counter</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-bold text-[#111111]">
            ₹{summary.pendingRevenue.toLocaleString('en-IN')}
          </p>
          <p className="mt-0.5 text-[11px] font-mono-tabular text-[#555555]">
            {summary.pendingOrdersCount} pending order{summary.pendingOrdersCount === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="border border-[#111111] bg-white p-4 space-y-4 no-print">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Fast Search */}
          <div className="relative lg:col-span-6">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#555555]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search Order ID (#TY-1001), Table #, Customer, Phone, or Dish..."
              className="w-full border border-[#111111] pl-10 pr-4 py-2 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#111111]"
            />
          </div>

          {/* Order Type Filter */}
          <div className="lg:col-span-3">
            <select
              aria-label="Filter by order type"
              value={orderTypeFilter}
              onChange={(e) => {
                setOrderTypeFilter(e.target.value as 'all' | OrderType);
                setPage(1);
              }}
              className="w-full border border-[#111111] bg-white px-3 py-2 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#111111]"
            >
              <option value="all">Order Type: All</option>
              <option value="Dine-In">Dine-In (Tables)</option>
              <option value="Takeaway">Takeaway</option>
            </select>
          </div>

          {/* Payment Status Filter */}
          <div className="lg:col-span-3">
            <select
              aria-label="Filter by payment status"
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value as 'all' | PaymentStatus);
                setPage(1);
              }}
              className="w-full border border-[#111111] bg-white px-3 py-2 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#111111]"
            >
              <option value="all">Payment: All Statuses</option>
              <option value="Paid at Counter">Paid at Counter</option>
              <option value="Pay on Counter (Pending at Counter)">Pending at Counter</option>
            </select>
          </div>
        </div>

        {/* Date Range Presets + Custom IST Date Inputs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#111111]/10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#555555] mr-1">
              <Calendar className="h-3.5 w-3.5" />
              <span>Date Range:</span>
            </span>
            {DATE_PRESETS.map((preset) => {
              const active = datePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setDatePreset(preset.id);
                    if (preset.id !== 'custom') {
                      setFromDate('');
                      setToDate('');
                    }
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-white text-[#111111] border-[#111111]/30 hover:border-[#111111]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#111111] underline underline-offset-4 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>

        {datePreset === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#111111]">
              <span>From (IST):</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className="border border-[#111111] px-2.5 py-1.5 text-xs font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#111111]"
              />
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold text-[#111111]">
              <span>To (IST):</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className="border border-[#111111] px-2.5 py-1.5 text-xs font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#111111]"
              />
            </label>
          </div>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div className="border border-[#111111] bg-[#111111]/5 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#111111]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchHistory}
            className="border border-[#111111] bg-white px-3 py-1.5 text-xs font-bold hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Printable & Visual History Ledger */}
      <div id="history-print-area" className="space-y-4">
        <div className="hidden print:block border-b-2 border-[#111111] pb-3 mb-4">
          <h1 className="font-display text-xl font-bold">
            THE YUMM YUMM — ORDER HISTORY REPORT
          </h1>
          <p className="text-xs">
            124/A-1, Katwaria Sarai, New Delhi 110016 · Phone: 080760 20481 ·{' '}
            {retention.years.toLocaleString('en-IN')}-Year Retention Archive
          </p>
          <p className="text-xs font-mono-tabular mt-1">
            Orders: {summary.totalOrders} · Gross Value: ₹{summary.totalRevenue} · Paid: ₹
            {summary.paidRevenue} ({summary.paidOrdersCount}) · Pending: ₹{summary.pendingRevenue} (
            {summary.pendingOrdersCount})
          </p>
        </div>

        {loading && !printOrders ? (
          <div className="border border-[#111111]/20 p-10 text-center text-xs font-medium text-[#555555]">
            Loading permanent order history archive...
          </div>
        ) : displayOrders.length === 0 ? (
          <div className="border border-dashed border-[#111111]/30 p-12 text-center space-y-2.5">
            <Archive className="h-7 w-7 mx-auto text-[#111111]" />
            <h3 className="font-display text-lg font-bold text-[#111111]">
              {hasActiveFilters
                ? 'No historical orders match these filters'
                : 'No orders recorded in archive yet'}
            </h3>
            <p className="text-sm text-[#555555] max-w-md mx-auto">
              {hasActiveFilters
                ? 'Try widening your date range, payment status, or search keywords.'
                : 'Every order placed from Day 1 onward is automatically preserved here under the 10,000-year retention policy.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-2 inline-flex items-center gap-1.5 border border-[#111111] px-4 py-2 text-xs font-bold hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
              >
                Reset Search &amp; Filters
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {displayOrders.map((order) => {
              const orderedParts = formatIstParts(order.orderedAt || order.createdAt);
              const paidParts = order.paidAt ? formatIstParts(order.paidAt) : null;
              const isPaid = order.paymentStatus === 'Paid at Counter';

              return (
                <article
                  key={`hist-${order.id}`}
                  className="border border-[#111111] bg-white p-4 sm:p-5 space-y-3.5"
                >
                  {/* Top Row: When, Which Order, Type, Payment & Total */}
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 border-b border-[#111111]/15 pb-3.5">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono-tabular text-base font-bold text-[#111111]">
                          #{order.orderNumber}
                        </span>

                        {order.orderType === 'Dine-In' ? (
                          <span className="bg-[#111111] text-white px-2.5 py-0.5 text-[11px] font-bold font-mono-tabular">
                            DINE-IN — TABLE #{order.tableNumber || 'N/A'}
                          </span>
                        ) : (
                          <span className="border border-[#111111] px-2.5 py-0.5 text-[11px] font-bold uppercase">
                            TAKEAWAY
                          </span>
                        )}

                        <span
                          className={`px-2.5 py-0.5 text-[11px] font-bold ${
                            isPaid
                              ? 'bg-[#111111]/10 border border-[#111111] text-[#111111]'
                              : 'border border-dashed border-[#111111]/60 text-[#555555]'
                          }`}
                        >
                          {isPaid ? 'Paid at Counter' : 'Pending at Counter'}
                        </span>

                        <span className="text-[11px] font-semibold text-[#555555]">
                          Kitchen: {order.status}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#333333]">
                        <span className="font-semibold text-[#111111]">
                          {order.customerName} · +91 {order.whatsappPhone}
                        </span>
                        <span className="font-mono-tabular text-[#555555]">
                          Ordered: {orderedParts.fullLabel}
                        </span>
                        {paidParts && (
                          <span className="font-mono-tabular text-[#111111]">
                            Paid: {paidParts.fullLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex lg:flex-col lg:items-end justify-between gap-1 shrink-0">
                      <span className="font-mono-tabular text-lg font-bold text-[#111111]">
                        ₹{order.totalAmount.toLocaleString('en-IN')}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[#555555]">
                        Sub ₹{order.subtotal}
                        {order.loyaltyDiscountAmount > 0
                          ? ` − Disc ₹${order.loyaltyDiscountAmount}`
                          : ''}{' '}
                        + GST ₹{order.taxAmount} · {order.paymentMethod}
                      </span>
                    </div>
                  </div>

                  {/* Ordered Dishes List with Thumbnails */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                    {order.items.map((item, idx) => (
                      <div
                        key={`hist-${order.id}-${idx}`}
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
                            <p className="font-semibold text-[#111111] truncate">
                              {item.quantity}x {item.name}{' '}
                              <span className="font-normal text-[#555555]">({item.portion})</span>
                            </p>
                            {item.notes && (
                              <p className="text-[11px] text-[#555555] truncate">
                                Note: {item.notes}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="font-mono-tabular shrink-0 font-medium text-[#111111]">
                          ₹{item.lineTotal}
                        </span>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Pagination Bar */}
      {!loading && pagination.total > 0 && pagination.totalPages > 1 && !printOrders && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#111111]/20 pt-4 no-print">
          <p className="text-xs font-mono-tabular text-[#555555]">
            Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} archived
            order{pagination.total === 1 ? '' : 's'})
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 border border-[#111111] px-3 py-1.5 text-xs font-semibold hover:bg-[#111111] hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="inline-flex items-center gap-1 border border-[#111111] px-3 py-1.5 text-xs font-semibold hover:bg-[#111111] hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
