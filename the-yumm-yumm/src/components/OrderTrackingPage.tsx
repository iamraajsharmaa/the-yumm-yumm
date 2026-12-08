import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChefHat,
  Clock,
  ExternalLink,
  MessageSquare,
  PackageCheck,
  RefreshCw,
  Search,
  Utensils,
} from 'lucide-react';
import type { Order, OrderStatus } from '../types.ts';
import { ScriptFlourish } from './MonochromeAccents.tsx';
import { ScrollReveal, TactileButton } from './ScrollReveal.tsx';

interface OrderTrackingPageProps {
  initialQuery?: string;
  onGoToMenu: () => void;
}

const STAGES: { status: OrderStatus; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { status: 'Order Placed', label: 'Order Placed', icon: Clock },
  { status: 'Preparing in Kitchen', label: 'Preparing in Kitchen', icon: ChefHat },
  { status: 'Ready for Pickup / Serve', label: 'Ready for Pickup / Serve', icon: PackageCheck },
  { status: 'Served / Picked Up', label: 'Served / Picked Up', icon: CheckCircle2 },
];

export function OrderTrackingPage({
  initialQuery = '',
  onGoToMenu,
}: OrderTrackingPageProps) {
  const [query, setQuery] = useState(initialQuery);
  const [orders, setOrders] = useState<Order[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchOrders = useCallback(async (searchTerm: string, silent = false) => {
    const trimmed = searchTerm.trim();
    if (!trimmed) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const resp = await fetch(`/api/orders/track?query=${encodeURIComponent(trimmed)}`);
      const data = (await resp.json()) as { error?: string; orders?: Order[] };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not fetch order status.');
      }
      setOrders(data.orders || []);
      setSearched(true);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err.message : 'Unable to track order.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialQuery) {
      setQuery(initialQuery);
      fetchOrders(initialQuery);
    }
  }, [initialQuery, fetchOrders]);

  // Real-time 5s polling while viewing matched orders
  useEffect(() => {
    if (!searched || !query.trim()) return;
    const timer = window.setInterval(() => {
      fetchOrders(query, true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [searched, query, fetchOrders]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchOrders(query);
  };

  return (
    <div className="bg-white min-h-[75vh]">
      <section className="bg-[#111111] text-white border-b border-[#111111]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <ScriptFlourish label="Live Kitchen Feed" light />
          <h1 className="mt-2 font-display text-4xl sm:text-5xl font-extrabold tracking-tight">
            Track Your Order
          </h1>
          <p className="mt-2 text-sm sm:text-base text-white/80">
            Enter your Order ID (e.g. <span className="font-mono-tabular">TY-1001</span>) or
            10-digit WhatsApp mobile number for live kitchen progress.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#555555]"
                aria-hidden="true"
              />
              <input
                type="text"
                required
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Order ID (TY-1001) or 10-digit WhatsApp number"
                className="w-full bg-white text-[#111111] pl-11 pr-4 py-3.5 text-sm font-mono-tabular focus:outline-none"
              />
            </div>
            <TactileButton
              type="submit"
              rippleTone="dark"
              disabled={loading}
              className="bg-white text-[#111111] border border-white px-7 py-3.5 text-sm font-bold hover:bg-[#111111] hover:text-white whitespace-nowrap"
            >
              {loading ? 'Searching...' : 'Track Order'}
            </TactileButton>
          </form>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        {error && (
          <div className="border border-[#111111] bg-[#111111]/5 p-4 text-sm font-medium">
            {error}
          </div>
        )}

        {!searched ? (
          <ScrollReveal>
            <div className="border border-[#111111]/20 p-10 text-center space-y-4">
              <Utensils className="h-8 w-8 mx-auto text-[#111111]" />
              <h2 className="font-display text-xl font-bold">Ready to Track</h2>
              <p className="text-sm text-[#555555] max-w-md mx-auto">
                As soon as you place an order, enter your Order ID or WhatsApp number above to
                follow every step from kitchen prep to your table or takeaway counter.
              </p>
              <TactileButton
                type="button"
                onClick={onGoToMenu}
                className="bg-[#111111] text-white border border-[#111111] px-5 py-2.5 text-xs font-bold hover:bg-white hover:text-[#111111]"
              >
                Order From Menu
              </TactileButton>
            </div>
          </ScrollReveal>
        ) : orders.length === 0 ? (
          <div className="border border-[#111111]/20 p-10 text-center space-y-3">
            <h2 className="font-display text-xl font-bold">No matching orders found</h2>
            <p className="text-sm text-[#555555]">
              Check your Order ID (e.g. <span className="font-mono-tabular">TY-1001</span>) or
              10-digit WhatsApp number and try again.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <p className="text-xs font-mono-tabular text-[#555555]">
                Found {orders.length} order{orders.length === 1 ? '' : 's'} · Auto-refreshing every
                5s
              </p>
              <button
                type="button"
                onClick={() => fetchOrders(query)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:underline cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Refresh Now</span>
              </button>
            </div>

            {orders.map((order) => {
              const currentIdx = STAGES.findIndex((s) => s.status === order.status);
              return (
                <article key={order.id} className="border border-[#111111] bg-white">
                  {/* Order Top Summary */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#111111] bg-[#111111] text-white px-6 py-4">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular text-lg font-bold">
                          #{order.orderNumber}
                        </span>
                        <span className="text-xs text-white/75">
                          · {order.orderType}
                          {order.tableNumber ? ` (Table #${order.tableNumber})` : ''}
                        </span>
                      </div>
                      <p className="text-xs text-white/70 mt-0.5">
                        {order.customerName} · +91 {order.whatsappPhone} ·{' '}
                        {new Date(order.createdAt).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="font-mono-tabular text-lg font-bold">₹{order.totalAmount}</div>
                      <div className="text-xs text-white/80">
                        {order.paymentStatus}
                      </div>
                    </div>
                  </div>

                  {/* 4-Stage Progress Bar */}
                  <div className="p-6 border-b border-[#111111]/15">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                      {STAGES.map((stage, idx) => {
                        const Icon = stage.icon;
                        const completed = idx <= currentIdx;
                        const active = idx === currentIdx;
                        return (
                          <div
                            key={stage.status}
                            className={`border p-4 transition-colors ${
                              completed
                                ? 'border-[#111111] bg-[#111111] text-white'
                                : 'border-[#111111]/20 bg-white text-[#777777]'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-mono-tabular text-[11px] font-semibold">
                                0{idx + 1}
                              </span>
                              <Icon className="h-4 w-4" />
                            </div>
                            <p className="text-xs font-bold leading-snug">{stage.label}</p>
                            {active && (
                              <p className="mt-1 text-[11px] text-white/80">Current Stage</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Items & Payment/WhatsApp Actions */}
                  <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#555555] mb-3">
                        Items Ordered
                      </h3>
                      <div className="divide-y divide-[#111111]/10 border border-[#111111]/15">
                        {order.items.map((item, i) => (
                          <div
                            key={`${item.menuItemId}-${i}`}
                            className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <span className="font-semibold text-[#111111]">
                                {item.quantity}x {item.name}
                              </span>
                              <span className="text-[#555555]"> ({item.portion})</span>
                              {item.notes && (
                                <p className="text-[11px] text-[#555555] mt-0.5">
                                  Note: {item.notes}
                                </p>
                              )}
                            </div>
                            <span className="font-mono-tabular font-semibold">
                              ₹{item.lineTotal}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="border border-[#111111]/15 p-4 text-xs space-y-1.5">
                        <div className="flex justify-between text-[#555555]">
                          <span>Subtotal</span>
                          <span className="font-mono-tabular">₹{order.subtotal}</span>
                        </div>
                        {order.loyaltyDiscountApplied && (
                          <div className="flex justify-between font-semibold">
                            <span>
                              Loyalty Reward ({order.loyaltyDiscountPercent ?? 10}% Off
                              {order.pointsRedeemed
                                ? ` · ${order.pointsRedeemed.toLocaleString('en-IN')} pts`
                                : ''}
                              )
                            </span>
                            <span className="font-mono-tabular">
                              -₹{order.loyaltyDiscountAmount}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between text-[#555555]">
                          <span>GST (5%)</span>
                          <span className="font-mono-tabular">₹{order.taxAmount}</span>
                        </div>
                        <div className="flex justify-between border-t border-[#111111]/15 pt-2 font-bold text-sm">
                          <span>Total</span>
                          <span className="font-mono-tabular">₹{order.totalAmount}</span>
                        </div>
                        <p className="pt-1 text-[11px] text-[#555555]">
                          Loyalty: {order.pointsCredited ? `+${order.pointsEarned} pts credited` : `${order.pointsEarned} pts pending payment`}
                        </p>
                      </div>

                      {order.paymentStatus === 'Pay on Counter (Pending at Counter)' && (
                        <p className="border border-[#111111]/20 px-3 py-2 text-xs text-[#555555]">
                          Pay ₹{order.totalAmount} directly at the billing counter.
                        </p>
                      )}

                      {order.whatsappDispatch && (
                        <a
                          href={order.whatsappDispatch.waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex w-full items-center justify-center gap-2 border border-[#111111] px-4 py-2.5 text-xs font-semibold hover:bg-[#111111] hover:text-white transition-colors"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span>View WhatsApp Confirmation</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}

                      {order.paymentDoneWhatsappDispatch && (
                        <a
                          href={order.paymentDoneWhatsappDispatch.waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex w-full items-center justify-center gap-2 border border-[#111111] bg-[#111111] text-white px-4 py-2.5 text-xs font-semibold hover:bg-white hover:text-[#111111] transition-colors"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span>View &ldquo;Have a nice day!&rdquo; Receipt</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
