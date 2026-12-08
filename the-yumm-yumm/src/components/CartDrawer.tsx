import React, { useEffect, useState } from 'react';
import {
  Award,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  LOYALTY_DISCOUNT_PERCENT_PER_REWARD,
  LOYALTY_POINTS_PER_REWARD,
  type CartItem,
  type LoyaltyAccount,
  type Order,
  type OrderType,
} from '../types.ts';
import { RESTAURANT_INFO } from '../utils/istHours.ts';
import { TactileButton } from './ScrollReveal.tsx';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (key: string, delta: number) => void;
  onUpdateNotes: (key: string, notes: string) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  activePhone: string;
  loyaltyAccount: LoyaltyAccount | null;
  onLookupPhone: (phone: string) => Promise<LoyaltyAccount | null>;
  redeemRewardCount?: number;
  onChangeRedeemRewardCount?: (count: number) => void;
  onOrderCompleted: (order: Order, updatedLoyalty?: LoyaltyAccount) => void;
  onOpenAccount: () => void;
  initialTableNumber?: string;
}

const ORDER_TYPES: OrderType[] = ['Dine-In', 'Takeaway'];

export function CartDrawer({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  onUpdateNotes,
  onRemoveItem,
  onClearCart,
  activePhone,
  loyaltyAccount,
  onLookupPhone,
  redeemRewardCount: controlledRedeemCount,
  onChangeRedeemRewardCount,
  onOrderCompleted,
  onOpenAccount,
  initialTableNumber = '',
}: CartDrawerProps) {
  const [orderType, setOrderType] = useState<OrderType>('Dine-In');
  const [tableNumber, setTableNumber] = useState(initialTableNumber);
  const [customerName, setCustomerName] = useState(loyaltyAccount?.name || '');
  const [whatsappPhone, setWhatsappPhone] = useState(activePhone);
  const [localRedeemCount, setLocalRedeemCount] = useState(0);

  const redeemCount = controlledRedeemCount ?? localRedeemCount;
  const setRedeemCount = onChangeRedeemRewardCount ?? setLocalRedeemCount;

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (activePhone && !whatsappPhone) setWhatsappPhone(activePhone);
    if (loyaltyAccount?.name && !customerName) setCustomerName(loyaltyAccount.name);
  }, [activePhone, loyaltyAccount, whatsappPhone, customerName]);

  useEffect(() => {
    if (initialTableNumber && !tableNumber) {
      setOrderType('Dine-In');
      setTableNumber(initialTableNumber);
    }
  }, [initialTableNumber, tableNumber]);

  // Auto-lookup loyalty balance when 10-digit WhatsApp number is typed
  useEffect(() => {
    const digits = whatsappPhone.replace(/\D/g, '');
    if (digits.length === 10 && digits !== loyaltyAccount?.phone) {
      onLookupPhone(digits).catch(() => {});
    }
  }, [whatsappPhone, loyaltyAccount?.phone, onLookupPhone]);

  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const availablePoints =
    loyaltyAccount && loyaltyAccount.phone === whatsappPhone.replace(/\D/g, '')
      ? loyaltyAccount.points
      : 0;
  const maxRedeemableRewards =
    subtotal > 0 ? Math.min(10, Math.floor(availablePoints / LOYALTY_POINTS_PER_REWARD)) : 0;
  const appliedRewards = Math.min(Math.max(0, redeemCount), maxRedeemableRewards);
  const effectiveRedeem = appliedRewards > 0;
  const discountPercent = appliedRewards * LOYALTY_DISCOUNT_PERCENT_PER_REWARD;
  const discountAmount = effectiveRedeem ? Math.round(subtotal * (discountPercent / 100)) : 0;
  const pointsToDeduct = appliedRewards * LOYALTY_POINTS_PER_REWARD;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const gstAmount = Math.round(discountedSubtotal * 0.05);
  const grandTotal = discountedSubtotal + gstAmount;
  const projectedPoints = Math.floor(grandTotal / 100);
  const pointsTowardNextReward = availablePoints % LOYALTY_POINTS_PER_REWARD;
  const pointsAwayFromReward = LOYALTY_POINTS_PER_REWARD - pointsTowardNextReward;

  const handlePlaceOrder = async () => {
    setError('');
    const trimmedName = customerName.trim();
    const digits = whatsappPhone.replace(/\D/g, '');
    const normalizedPhone =
      digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;

    if (items.length === 0) {
      setError('Add items from the menu before checking out.');
      return;
    }
    if (!trimmedName) {
      setError('Please enter your name.');
      return;
    }
    if (!/^\d{10}$/.test(normalizedPhone)) {
      setError('Please enter a valid 10-digit WhatsApp mobile number.');
      return;
    }
    if (orderType === 'Dine-In' && !tableNumber.trim()) {
      setError('Please enter your Table Number for Dine-In.');
      return;
    }

    setSubmitting(true);
    try {
      const resp = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: trimmedName,
          whatsappPhone: normalizedPhone,
          orderType,
          tableNumber: orderType === 'Dine-In' ? tableNumber.trim() : undefined,
          paymentMethod: 'Pay on Counter',
          redeemLoyalty: effectiveRedeem,
          redeemRewardCount: appliedRewards,
          items: items.map((item) => ({
            menuItemId: item.menuItemId,
            portion: item.portion,
            quantity: item.quantity,
            notes: item.notes,
          })),
        }),
      });
      const data = (await resp.json()) as {
        error?: string;
        order?: Order;
        loyaltyAccount?: LoyaltyAccount;
      };
      if (!resp.ok || !data.order) {
        throw new Error(data.error || 'Could not place order.');
      }

      onClearCart();
      setRedeemCount(0);
      onClose();
      onOrderCompleted(data.order, data.loyaltyAccount);
      window.dispatchEvent(new CustomEvent('yumm-order-created'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#111111]/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart and Checkout"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white border-l border-[#111111] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#111111] bg-[#111111] text-white px-4 sm:px-6 py-3.5 sm:py-4">
          <div className="flex items-center gap-3 min-w-0">
            <ShoppingBag className="h-5 w-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold tracking-tight">
                Your Order
              </h2>
              <p className="text-xs text-white/70 truncate">{RESTAURANT_INFO.shortAddress}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart drawer"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-white/30 text-white hover:bg-white hover:text-[#111111] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-6 space-y-5 sm:space-y-6">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center space-y-4">
              <div className="flex h-14 w-14 items-center justify-center border border-[#111111]">
                <ShoppingBag className="h-6 w-6 text-[#111111]" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold">Your cart is empty</h3>
                <p className="mt-1 text-sm text-[#555555]">
                  Select Tandoori Chaap, Bowls, Wok dishes, or Main Course from the menu.
                </p>
              </div>
              <TactileButton
                type="button"
                onClick={onClose}
                className="bg-[#111111] text-white border border-[#111111] px-5 py-2.5 text-sm font-semibold hover:bg-white hover:text-[#111111]"
              >
                Browse Menu
              </TactileButton>
            </div>
          ) : (
            <>
              {/* Cart Items List */}
              <div className="divide-y divide-[#111111]/15 border border-[#111111]/20">
                {items.map((item) => (
                  <div key={item.key} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-sm text-[#111111]">{item.name}</h3>
                        <p className="text-xs text-[#555555] font-mono-tabular">
                          {item.portion} · ₹{item.unitPrice} each
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono-tabular text-sm font-bold text-[#111111]">
                          ₹{item.unitPrice * item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.key)}
                          aria-label={`Remove ${item.name}`}
                          className="text-[#555555] hover:text-[#111111] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <input
                        type="text"
                        value={item.notes}
                        onChange={(e) => onUpdateNotes(item.key, e.target.value)}
                        placeholder="Add kitchen note (e.g. less spicy)..."
                        className="flex-1 border-b border-[#111111]/20 py-1 text-xs text-[#111111] placeholder:text-[#888888] focus:border-[#111111] focus:outline-none"
                      />
                      <div className="inline-flex items-center border border-[#111111]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, -1)}
                          aria-label={`Decrease ${item.name} quantity`}
                          className="px-2.5 py-1 hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2.5 py-1 font-mono-tabular text-xs font-bold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, 1)}
                          aria-label={`Increase ${item.name} quantity`}
                          className="px-2.5 py-1 hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Order Type Selector */}
              <div className="space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#111111]">
                  Order Type
                </label>
                <div className="grid grid-cols-2 border border-[#111111]">
                  {ORDER_TYPES.map((type) => {
                    const active = orderType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => {
                          setOrderType(type);
                          setError('');
                        }}
                        className={`py-2.5 px-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#111111] text-white'
                            : 'bg-white text-[#111111] hover:bg-[#111111]/5'
                        }`}
                      >
                        {type}
                      </button>
                    );
                  })}
                </div>

                {orderType === 'Dine-In' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#111111] mb-1">
                      Enter Table Number *
                    </label>
                    <input
                      type="text"
                      required
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      placeholder="e.g. 8 or Table 8"
                      className="w-full border border-[#111111] px-3 py-2.5 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#111111]"
                    />
                  </div>
                )}
              </div>

              {/* Customer Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your name"
                    className="w-full border border-[#111111] px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#111111]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    WhatsApp Mobile No. *
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={whatsappPhone}
                    onChange={(e) => setWhatsappPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full border border-[#111111] px-3 py-2.5 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#111111]"
                  />
                </div>
              </div>

              {/* Loyalty Point Banner inside Checkout */}
              <div className="border border-[#111111] p-4 space-y-2.5 bg-[#111111]/[0.03]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-[#111111]" />
                    <span className="text-xs font-bold uppercase tracking-wider">
                      Loyalty Points
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAccount}
                    className="text-xs font-semibold underline underline-offset-4 cursor-pointer"
                  >
                    View Account ({availablePoints.toLocaleString('en-IN')} pts)
                  </button>
                </div>

                {maxRedeemableRewards >= 1 ? (
                  <div className="space-y-2">
                    <label className="flex items-center justify-between gap-3 border border-[#111111] bg-white p-3 cursor-pointer">
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={effectiveRedeem}
                          onChange={(e) => setRedeemCount(e.target.checked ? 1 : 0)}
                          className="h-4 w-4 accent-[#111111]"
                        />
                        <span className="text-xs font-semibold">
                          Redeem {effectiveRedeem ? pointsToDeduct.toLocaleString('en-IN') : '1,000'}{' '}
                          pts for {effectiveRedeem ? discountPercent : 10}% OFF
                        </span>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold">
                        -₹
                        {effectiveRedeem
                          ? discountAmount
                          : Math.round(subtotal * (LOYALTY_DISCOUNT_PERCENT_PER_REWARD / 100))}
                      </span>
                    </label>
                    {effectiveRedeem && maxRedeemableRewards >= 2 && (
                      <div className="flex items-center justify-between gap-2 text-xs px-1">
                        <span className="text-[#555555]">
                          Rewards applied ({maxRedeemableRewards} unlocked):
                        </span>
                        <select
                          aria-label="Select number of 1,000-point rewards to apply"
                          value={appliedRewards}
                          onChange={(e) => setRedeemCount(Number(e.target.value) || 1)}
                          className="border border-[#111111] bg-white px-2.5 py-1 text-xs font-mono-tabular font-semibold"
                        >
                          {Array.from({ length: maxRedeemableRewards }, (_, i) => i + 1).map(
                            (count) => (
                              <option key={count} value={count}>
                                {count}× ({(count * 1000).toLocaleString('en-IN')} pts ={' '}
                                {count * 10}% OFF)
                              </option>
                            ),
                          )}
                        </select>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#555555]">
                    Progress:{' '}
                    <span className="font-mono-tabular font-semibold text-[#111111]">
                      {pointsTowardNextReward.toLocaleString('en-IN')} / 1,000 pts
                    </span>{' '}
                    ({pointsAwayFromReward.toLocaleString('en-IN')} pts away from 10% OFF) · Earn{' '}
                    <span className="font-mono-tabular font-semibold text-[#111111]">
                      +{projectedPoints} pts
                    </span>{' '}
                    when paid at counter.
                  </p>
                )}
              </div>

              {/* Single Pay on Counter Mode Card */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#111111]">
                  Payment Method
                </label>
                <div className="border border-[#111111] bg-[#111111] text-white px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Wallet className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wide">
                        Pay on Counter
                      </p>
                      <p className="text-[11px] text-white/75">
                        Pay directly at the counter or table once your order is prepared.
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-sm font-bold shrink-0">
                    ₹{grandTotal}
                  </span>
                </div>
              </div>

              {/* Itemized Bill */}
              <div className="border-t border-[#111111] pt-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#555555]">
                  <span>Subtotal</span>
                  <span className="font-mono-tabular">₹{subtotal}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between font-medium text-[#111111]">
                    <span>
                      Loyalty Reward ({discountPercent}% Off ·{' '}
                      {pointsToDeduct.toLocaleString('en-IN')} pts)
                    </span>
                    <span className="font-mono-tabular">-₹{discountAmount}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#555555]">
                  <span>GST (5%)</span>
                  <span className="font-mono-tabular">₹{gstAmount}</span>
                </div>
                <div className="flex justify-between border-t border-[#111111] pt-2.5 text-base font-bold text-[#111111]">
                  <span>Total Payable at Counter</span>
                  <span className="font-mono-tabular">₹{grandTotal}</span>
                </div>
              </div>

              {error && (
                <div className="border border-[#111111] bg-[#111111]/5 px-4 py-2.5 text-xs font-medium text-[#111111]">
                  {error}
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky Checkout Action */}
        {items.length > 0 && (
          <div className="border-t border-[#111111] bg-white px-4 sm:px-6 py-3.5 sm:py-4">
            <TactileButton
              type="button"
              disabled={submitting}
              onClick={handlePlaceOrder}
              className="w-full bg-[#111111] text-white border border-[#111111] py-3 px-3 sm:px-4 text-xs sm:text-sm font-bold leading-snug hover:bg-white hover:text-[#111111]"
            >
              {submitting
                ? 'Placing Order...'
                : `Place Order — Pay on Counter · ₹${grandTotal}`}
            </TactileButton>
          </div>
        )}
      </aside>
    </div>
  );
}
