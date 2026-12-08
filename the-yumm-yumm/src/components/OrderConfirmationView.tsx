import React from 'react';
import { ArrowRight, CheckCircle2, Clock, ExternalLink, MessageCircle } from 'lucide-react';
import type { Order } from '../types.ts';
import { formatOrderIstTimestamp } from '../utils/adminWhatsappMessage.ts';
import { ScriptFlourish } from './MonochromeAccents.tsx';
import { TactileButton } from './ScrollReveal.tsx';
import { CustomerFeedbackForm } from './CustomerFeedbackForm.tsx';

interface OrderConfirmationViewProps {
  order: Order;
  onTrackOrder: (orderNumber: string) => void;
  onBackToMenu: () => void;
}

export function OrderConfirmationView({
  order,
  onTrackOrder,
  onBackToMenu,
}: OrderConfirmationViewProps) {
  const paymentDisplay =
    order.paymentStatus === 'Paid at Counter'
      ? 'Paid at Counter'
      : 'Pay on Counter (Pending at Counter)';

  const locationDisplay =
    order.orderType === 'Dine-In'
      ? `Dine-In — Table #${order.tableNumber || 'N/A'}`
      : 'Takeaway';

  const orderedDishNames = order.items.map((item) => item.name).join(', ');

  return (
    <div className="bg-white min-h-[75vh]">
      <section className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
        <div className="border-b border-[#111111] pb-6 space-y-3">
          <ScriptFlourish label="Order Confirmed" />
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-7 w-7 text-[#111111] shrink-0 mt-1" aria-hidden="true" />
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-[#111111]">
              Thank you for ordering, please wait a few minutes.
            </h1>
          </div>
          <p className="text-sm sm:text-base text-[#555555]">
            Your order <span className="font-mono-tabular font-semibold text-[#111111]">#{order.orderNumber}</span>{' '}
            ({locationDisplay}) for{' '}
            <span className="font-semibold text-[#111111]">{orderedDishNames}</span> has been
            received by The Yumm Yumm kitchen.
          </p>
        </div>

        {/* Inline Receipt Summary */}
        <div className="border border-[#111111] bg-white">
          <div className="bg-[#111111] text-white px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-white/70">Order Receipt Summary</p>
              <p className="font-mono-tabular text-lg font-bold">#{order.orderNumber}</p>
            </div>
            <div className="text-right">
              <p className="font-mono-tabular text-xl font-bold">₹{order.totalAmount}</p>
              <p className="text-xs text-white/80">{paymentDisplay}</p>
            </div>
          </div>

          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs border-b border-[#111111]/15 pb-5">
              <div>
                <p className="font-semibold text-[#555555] uppercase tracking-wider text-[11px]">
                  Customer
                </p>
                <p className="mt-1 font-semibold text-sm text-[#111111]">{order.customerName}</p>
                <p className="font-mono-tabular text-[#555555]">+91 {order.whatsappPhone}</p>
                <p className="mt-1 text-[11px] font-semibold text-[#111111]">
                  Payment: {paymentDisplay}
                </p>
              </div>
              <div>
                <p className="font-semibold text-[#555555] uppercase tracking-wider text-[11px]">
                  Order Type &amp; Time
                </p>
                <p className="mt-1 font-semibold text-sm text-[#111111]">{locationDisplay}</p>
                <p className="inline-flex items-center gap-1 text-[#555555] mt-0.5 font-mono-tabular">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  <span>{formatOrderIstTimestamp(order.createdAt)} IST</span>
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#555555]">
                Ordered Items
              </h2>
              <div className="divide-y divide-[#111111]/10 border border-[#111111]/15">
                {order.items.map((item, idx) => (
                  <div
                    key={`${item.menuItemId}-${idx}`}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-xs sm:text-sm"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[#111111]">
                        {item.quantity} x {item.name}
                      </span>{' '}
                      <span className="text-[#555555]">({item.portion})</span>
                      {item.notes && (
                        <p className="text-[11px] text-[#555555] mt-0.5">Note: {item.notes}</p>
                      )}
                    </div>
                    <span className="font-mono-tabular font-semibold shrink-0">
                      ₹{item.lineTotal}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-[#111111] pt-4 space-y-1.5 text-sm">
              <div className="flex justify-between text-[#555555]">
                <span>Subtotal</span>
                <span className="font-mono-tabular">₹{order.subtotal}</span>
              </div>
              {order.loyaltyDiscountApplied && (
                <div className="flex justify-between font-medium text-[#111111]">
                  <span>
                    Loyalty Reward ({order.loyaltyDiscountPercent ?? 10}% Off ·{' '}
                    {order.pointsRedeemed.toLocaleString('en-IN')} pts)
                  </span>
                  <span className="font-mono-tabular">-₹{order.loyaltyDiscountAmount}</span>
                </div>
              )}
              <div className="flex justify-between text-[#555555]">
                <span>Taxes (5% GST)</span>
                <span className="font-mono-tabular">₹{order.taxAmount}</span>
              </div>
              <div className="flex justify-between border-t border-[#111111]/20 pt-2.5 text-base font-bold text-[#111111]">
                <span>Total Amount</span>
                <span className="font-mono-tabular">₹{order.totalAmount}</span>
              </div>
              {order.pointsEarned > 0 && (
                <p className="pt-1 text-xs text-[#555555]">
                  {order.pointsCredited
                    ? `+${order.pointsEarned} loyalty point${order.pointsEarned === 1 ? '' : 's'} credited to your account.`
                    : `+${order.pointsEarned} loyalty point${order.pointsEarned === 1 ? '' : 's'} will be credited once payment is settled at the counter.`}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <TactileButton
            type="button"
            onClick={() => onTrackOrder(order.orderNumber)}
            className="flex-1 inline-flex items-center justify-center gap-2 bg-[#111111] text-white border border-[#111111] py-3 px-5 text-sm font-bold hover:bg-white hover:text-[#111111]"
          >
            <span>Track Live Order</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </TactileButton>
          {order.whatsappDispatch?.waLink && (
            <a
              href={order.whatsappDispatch.waLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 bg-white text-[#111111] border border-[#111111] py-3 px-5 text-sm font-bold hover:bg-[#111111] hover:text-white transition-colors"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>WhatsApp Receipt</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
          <TactileButton
            type="button"
            rippleTone="dark"
            onClick={onBackToMenu}
            className="flex-1 bg-white text-[#111111] border border-[#111111] py-3 px-5 text-sm font-bold hover:bg-[#111111] hover:text-white"
          >
            Back to Menu
          </TactileButton>
        </div>

        <CustomerFeedbackForm
          compact
          initialName={order.customerName}
          initialPhone={order.whatsappPhone}
          initialOrderId={order.orderNumber}
          initialTableNumber={order.orderType === 'Dine-In' ? order.tableNumber : 'Takeaway'}
          title="How Was Your Experience?"
          subtitle="Leave a quick star rating and meal feedback for The Yumm Yumm team."
        />
      </section>
    </div>
  );
}
