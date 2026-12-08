import React, { useEffect, useState } from 'react';
import {
  BellRing,
  Check,
  ExternalLink,
  MessageCircle,
  Printer,
  Volume2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Order } from '../types.ts';
import {
  buildAdminOrderWhatsAppLink,
  buildAdminOrderWhatsAppText,
  formatOrderIstTimestamp,
} from '../utils/adminWhatsappMessage.ts';
import { TactileButton } from './ScrollReveal.tsx';

interface AdminOrderPopupProps {
  order: Order | null;
  queueLength: number;
  adminWhatsappPhone: string;
  isPreview?: boolean;
  onAcceptAndPrepare: (order: Order) => Promise<void>;
  onOpenAdmin: () => void;
  onDismiss: () => void;
}

export function AdminOrderPopup({
  order,
  queueLength,
  adminWhatsappPhone,
  isPreview = false,
  onAcceptAndPrepare,
  onOpenAdmin,
  onDismiss,
}: AdminOrderPopupProps) {
  const [accepting, setAccepting] = useState(false);
  const [showKotSlip, setShowKotSlip] = useState(false);

  useEffect(() => {
    setAccepting(false);
    setShowKotSlip(false);
  }, [order?.id]);

  const cleanAdminPhone = adminWhatsappPhone.replace(/\D/g, '').slice(-10) || '8595326853';
  const adminWaLink = order
    ? buildAdminOrderWhatsAppLink(order, cleanAdminPhone)
    : '';
  const adminWaMessage = order
    ? order.adminWhatsappDispatch?.message || buildAdminOrderWhatsAppText(order)
    : '';
  const isLiveServerDispatch =
    order?.adminWhatsappDispatch?.provider === 'twilio' ||
    order?.adminWhatsappDispatch?.provider === 'webhook';

  const orderLocationLabel = order
    ? order.orderType === 'Dine-In'
      ? `Dine-In — Table No. #${order.tableNumber || 'N/A'}`
      : 'Takeaway'
    : '';

  const handleAcceptClick = async () => {
    if (!order || accepting) return;
    setAccepting(true);
    try {
      await onAcceptAndPrepare(order);
    } finally {
      setAccepting(false);
    }
  };

  const handlePrintKot = () => {
    setShowKotSlip(true);
    window.setTimeout(() => {
      try {
        window.print();
      } catch {
        // Inline KOT kitchen slip remains visible if print dialog is unavailable
      }
    }, 80);
  };

  return (
    <AnimatePresence>
      {order && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#111111]/75 p-4 backdrop-blur-[2px]"
          role="alertdialog"
          aria-modal="true"
          aria-label="New Incoming Order Alert"
        >
          <motion.div
            key={order.id}
            initial={{ opacity: 0, scale: 0.92, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-lg max-h-[92vh] flex flex-col bg-white border-2 border-[#111111] shadow-2xl overflow-hidden"
          >
            {/* Popup Top Banner */}
            <div className="no-print flex items-start justify-between gap-3 bg-[#111111] text-white px-5 py-4 shrink-0">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-white/40 bg-white text-[#111111] mt-0.5">
                  <BellRing className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] font-mono-tabular uppercase tracking-wider text-white/75">
                    {isPreview ? 'Admin Test Alert · ' : 'Admin Device Only · '}
                    Order #{order.orderNumber}
                    {queueLength > 1 ? ` · 1 of ${queueLength}` : ''}
                  </p>
                  <h2 className="font-display text-base sm:text-lg font-extrabold tracking-tight leading-snug">
                    {order.orderType === 'Dine-In'
                      ? 'NEW ORDER AYA HAI — Is Table No. Se Order Aaya Hai!'
                      : 'NEW ORDER AYA HAI — Takeaway Order Aaya Hai!'}
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss order alert"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-white/30 text-white hover:bg-white hover:text-[#111111] transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 space-y-4 overflow-y-auto">
              {showKotSlip ? (
                /* Clean Monochrome KOT (Kitchen Order Ticket) Slip View */
                <div
                  id="kot-print-area"
                  className="border-2 border-dashed border-[#111111] bg-white p-4 space-y-3 font-mono-tabular text-xs text-[#111111]"
                >
                  <div className="border-b border-[#111111] pb-2.5 text-center space-y-0.5">
                    <p className="text-[11px] font-bold uppercase tracking-widest">
                      KITCHEN ORDER TICKET (KOT)
                    </p>
                    <p className="font-display text-base font-extrabold">THE YUMM YUMM</p>
                    <p className="text-[11px] text-[#555555]">
                      124/A-1, Katwaria Sarai, New Delhi
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-b border-[#111111]/30 pb-2">
                    <div>
                      <p className="font-bold text-sm">Order #{order.orderNumber}</p>
                      <p className="text-[11px]">{formatOrderIstTimestamp(order.createdAt)} IST</p>
                    </div>
                    <div className="text-right">
                      <span className="inline-block bg-[#111111] text-white px-2.5 py-1 font-bold text-xs">
                        {orderLocationLabel}
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] border-b border-[#111111]/30 pb-2">
                    <p>
                      Customer: <span className="font-bold">{order.customerName}</span> (+91{' '}
                      {order.whatsappPhone})
                    </p>
                    <p>
                      Payment: <span className="font-bold">Pay on Counter</span> · Total: ₹
                      {order.totalAmount}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between font-bold border-b border-[#111111] pb-1">
                      <span>QTY · DISH &amp; PORTION</span>
                      <span>AMT</span>
                    </div>
                    {order.items.map((item, i) => (
                      <div key={`kot-${item.menuItemId}-${i}`} className="py-1 border-b border-[#111111]/15">
                        <div className="flex justify-between gap-2">
                          <span className="font-bold">
                            {item.quantity}x {item.name} ({item.portion})
                          </span>
                          <span className="shrink-0">₹{item.lineTotal}</span>
                        </div>
                        {item.notes && (
                          <p className="text-[11px] font-sans text-[#333333] mt-0.5">
                            * Kitchen Note: {item.notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="no-print pt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          window.print();
                        } catch {
                          // ignore if blocked
                        }
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 bg-[#111111] text-white border border-[#111111] py-2 px-3 text-xs font-sans font-bold hover:bg-white hover:text-[#111111] transition-colors cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Print Slip</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowKotSlip(false)}
                      className="border border-[#111111] bg-white text-[#111111] py-2 px-3 text-xs font-sans font-semibold hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
                    >
                      Back to Order Details
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Order Details Header */}
                  <div className="flex items-start justify-between gap-3 border-b border-[#111111]/15 pb-3">
                    <div className="space-y-1">
                      <span className="inline-block bg-[#111111] text-white px-3.5 py-1.5 text-sm sm:text-base font-extrabold tracking-wide font-mono-tabular">
                        {order.orderType === 'Dine-In'
                          ? `TABLE NO. #${order.tableNumber || 'N/A'}`
                          : 'TAKEAWAY ORDER'}
                      </span>
                      <p className="text-xs font-semibold text-[#111111]">
                        {order.customerName} ·{' '}
                        <span className="font-mono-tabular">+91 {order.whatsappPhone}</span>
                      </p>
                      <p className="text-[11px] text-[#555555]">
                        Order ID: <span className="font-mono-tabular font-semibold">#{order.orderNumber}</span> · Payment:{' '}
                        <span className="font-semibold text-[#111111]">Pay on Counter</span>
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono-tabular text-2xl font-extrabold text-[#111111]">
                        ₹{order.totalAmount}
                      </div>
                      <div className="text-[11px] font-semibold text-[#555555]">
                        {order.paymentStatus}
                      </div>
                    </div>
                  </div>

                  {/* Ordered Dishes List with Thumbnails */}
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#555555]">
                      Ordered Dishes ({order.items.reduce((acc, i) => acc + i.quantity, 0)} items)
                    </p>
                    <div className="max-h-44 overflow-y-auto divide-y divide-[#111111]/10 border border-[#111111]/20">
                      {order.items.map((item, i) => (
                        <div
                          key={`${item.menuItemId}-${i}`}
                          className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {item.imageUrl && (
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                referrerPolicy="no-referrer"
                                className="h-10 w-10 shrink-0 object-cover border border-[#111111]/20"
                              />
                            )}
                            <div className="min-w-0">
                              <span className="font-bold text-[#111111]">
                                {item.quantity}x {item.name}
                              </span>{' '}
                              <span className="text-[#555555]">({item.portion})</span>
                              {item.notes && (
                                <p className="text-[11px] text-[#555555]">Note: {item.notes}</p>
                              )}
                            </div>
                          </div>
                          <span className="font-mono-tabular font-semibold shrink-0">
                            ₹{item.lineTotal}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Admin WhatsApp Number Alert Bar */}
                  <div className="border border-[#111111] bg-[#111111]/[0.03] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-[#111111]">
                          Admin WhatsApp Alert ·{' '}
                          <span className="font-mono-tabular">+91 {cleanAdminPhone}</span>
                        </p>
                        <p className="text-[11px] text-[#555555]">
                          {isLiveServerDispatch
                            ? 'Auto-sent with dish photos to admin WhatsApp.'
                            : 'Tap to send order & dish photo payload to admin WhatsApp.'}
                        </p>
                      </div>
                      <a
                        href={adminWaLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 bg-white text-[#111111] border border-[#111111] px-3 py-1.5 text-xs font-bold hover:bg-[#111111] hover:text-white transition-colors shrink-0 whitespace-nowrap"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>Open WhatsApp</span>
                      </a>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-[11px] leading-relaxed bg-white border border-[#111111]/15 p-2 text-[#111111] max-h-28 overflow-y-auto">
                      {adminWaMessage}
                    </pre>
                  </div>
                </>
              )}

              {/* Action Buttons Inside Admin Pop-Up */}
              <div className="no-print space-y-2 pt-1">
                <TactileButton
                  type="button"
                  disabled={accepting}
                  onClick={handleAcceptClick}
                  className="w-full inline-flex items-center justify-center gap-2 bg-[#111111] text-white border border-[#111111] py-3 px-4 text-xs sm:text-sm font-bold hover:bg-white hover:text-[#111111]"
                >
                  <Check className="h-4 w-4 shrink-0" />
                  <span>
                    {accepting
                      ? 'Sending to Kitchen...'
                      : isPreview
                        ? 'Accept & Start Preparing (Test Complete)'
                        : 'Accept & Start Preparing (Kitchen Ko Banane Ke Liye Bolein)'}
                  </span>
                </TactileButton>

                <div className="flex flex-col sm:flex-row gap-2">
                  <TactileButton
                    type="button"
                    rippleTone="dark"
                    onClick={handlePrintKot}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 bg-white text-[#111111] border border-[#111111] py-2.5 px-3 text-xs font-bold hover:bg-[#111111] hover:text-white"
                  >
                    <Printer className="h-3.5 w-3.5 shrink-0" />
                    <span>Print KOT (Kitchen Order Ticket)</span>
                  </TactileButton>

                  {!isPreview && (
                    <TactileButton
                      type="button"
                      rippleTone="dark"
                      onClick={onOpenAdmin}
                      className="inline-flex items-center justify-center gap-1.5 bg-white text-[#111111] border border-[#111111] py-2.5 px-4 text-xs font-semibold hover:bg-[#111111] hover:text-white"
                    >
                      <span>Open Console</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </TactileButton>
                  )}
                </div>
              </div>

              <div className="no-print flex items-center justify-center gap-1.5 text-[11px] text-[#555555]">
                <Volume2 className="h-3.5 w-3.5" />
                <span>Admin Device Alert Only · The Yumm Yumm Kitchen</span>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
