import React, { useEffect, useState } from 'react';
import { Award, Check, LogOut, Receipt, ShoppingBag, Ticket, User, X } from 'lucide-react';
import {
  LOYALTY_DISCOUNT_PERCENT_PER_REWARD,
  LOYALTY_POINTS_PER_REWARD,
  type LoyaltyAccount,
  type Order,
} from '../types.ts';
import { TactileButton } from './ScrollReveal.tsx';

interface AccountSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activePhone: string;
  account: LoyaltyAccount | null;
  customerOrders: Order[];
  redeemRewardCount?: number;
  onChangeRedeemRewardCount?: (count: number) => void;
  onOpenCart?: () => void;
  onLoadAccount: (phone: string) => Promise<void>;
  onSaveProfile: (payload: {
    phone: string;
    name: string;
    email?: string;
  }) => Promise<void>;
  onSignOut: () => void;
  onTrackOrder: (orderNumber: string) => void;
}

export function AccountSidebar({
  isOpen,
  onClose,
  activePhone,
  account,
  customerOrders,
  redeemRewardCount = 0,
  onChangeRedeemRewardCount,
  onOpenCart,
  onLoadAccount,
  onSaveProfile,
  onSignOut,
  onTrackOrder,
}: AccountSidebarProps) {
  const [phoneInput, setPhoneInput] = useState(activePhone);
  const [nameInput, setNameInput] = useState(account?.name || '');
  const [emailInput, setEmailInput] = useState(account?.email || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);

  useEffect(() => {
    setPhoneInput(activePhone);
    setNameInput(account?.name || '');
    setEmailInput(account?.email || '');
  }, [activePhone, account]);

  if (!isOpen) return null;

  const points = account?.points ?? 0;
  const unlockedRewards = Math.floor(points / LOYALTY_POINTS_PER_REWARD);
  const pointsIntoCurrentCycle = points % LOYALTY_POINTS_PER_REWARD;
  const pointsTowardDisplay =
    points > 0 && pointsIntoCurrentCycle === 0
      ? LOYALTY_POINTS_PER_REWARD
      : pointsIntoCurrentCycle;
  const pointsRemaining =
    points > 0 && pointsIntoCurrentCycle === 0
      ? LOYALTY_POINTS_PER_REWARD
      : LOYALTY_POINTS_PER_REWARD - pointsIntoCurrentCycle;
  const progressPct = Math.min(
    100,
    Math.round((pointsTowardDisplay / LOYALTY_POINTS_PER_REWARD) * 100),
  );

  const handleLookupOrSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    const digits = phoneInput.replace(/\D/g, '');
    const normalized = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
    if (!/^\d{10}$/.test(normalized)) {
      setError('Enter a valid 10-digit WhatsApp mobile number.');
      return;
    }
    setLoading(true);
    try {
      if (nameInput.trim()) {
        await onSaveProfile({
          phone: normalized,
          name: nameInput.trim(),
          email: emailInput.trim() || undefined,
        });
        setSavedMsg('Profile & loyalty tracker active.');
      } else {
        await onLoadAccount(normalized);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load loyalty account.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    if (!nameInput.trim()) {
      setError('Name is required.');
      return;
    }
    setLoading(true);
    try {
      await onSaveProfile({
        phone: activePhone || phoneInput,
        name: nameInput.trim(),
        email: emailInput.trim() || undefined,
      });
      setSavedMsg('Profile updated.');
      setEditingProfile(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#111111]/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="User Account and Loyalty Points"
    >
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white border-l border-[#111111] shadow-2xl">
        {/* Sidebar Header */}
        <div className="flex items-center justify-between border-b border-[#111111] px-6 py-4 bg-[#111111] text-white">
          <div className="flex items-center gap-3">
            <User className="h-5 w-5" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-tight">Account &amp; Loyalty</h2>
              <p className="text-xs text-white/70">
                {activePhone ? `+91 ${activePhone}` : 'Sign in with WhatsApp number'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {activePhone && (
              <div className="text-right">
                <div className="text-[11px] text-white/70">Balance</div>
                <div className="font-mono-tabular text-sm font-bold">{points} pts</div>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close account sidebar"
              className="inline-flex h-9 w-9 items-center justify-center border border-white/30 text-white hover:bg-white hover:text-[#111111] transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* Loyalty Balance Card (1,000 pts = 10% OFF) */}
          <div className="border border-[#111111] bg-[#111111] text-white p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-white/70">Current Loyalty Balance</p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono-tabular text-4xl font-bold">
                    {points.toLocaleString('en-IN')}
                  </span>
                  <span className="text-sm text-white/80">pts</span>
                </div>
              </div>
              <Award className="h-6 w-6 text-white/90 shrink-0" aria-hidden="true" />
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between text-xs text-white/80 mb-1.5">
                <span>Next 1,000 pts Milestone (10% OFF)</span>
                <span className="font-mono-tabular">
                  {pointsTowardDisplay.toLocaleString('en-IN')} / 1,000 pts
                </span>
              </div>
              <div className="h-2 w-full bg-white/20 overflow-hidden">
                <div
                  className="h-full bg-white transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="mt-2.5 text-xs text-white/85 leading-relaxed">
                {unlockedRewards >= 1 ? (
                  <>
                    <span className="font-bold text-white">
                      {unlockedRewards} × {LOYALTY_DISCOUNT_PERCENT_PER_REWARD}% OFF Reward
                      {unlockedRewards > 1 ? 's' : ''} Unlocked
                    </span>{' '}
                    (up to {Math.min(100, unlockedRewards * LOYALTY_DISCOUNT_PERCENT_PER_REWARD)}%
                    OFF) · {pointsRemaining.toLocaleString('en-IN')} pts away from your next 10% OFF
                    reward.
                  </>
                ) : (
                  `${points.toLocaleString('en-IN')} / 1,000 pts — ${pointsRemaining.toLocaleString('en-IN')} pts away from 10% OFF.`
                )}
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-xs text-white/70">
              <span>1,000 pts = 10% OFF · 1 pt / ₹100</span>
              <span className="font-mono-tabular">
                Lifetime: ₹{(account?.lifetimeSpent ?? 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          {/* Available 10% OFF Vouchers / Instant Checkout Redemption */}
          {unlockedRewards >= 1 && (
            <div className="border border-[#111111] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Ticket className="h-4 w-4 text-[#111111]" aria-hidden="true" />
                  <h3 className="font-display text-sm font-bold text-[#111111]">
                    Available 10% OFF Rewards ({unlockedRewards})
                  </h3>
                </div>
                <span className="font-mono-tabular text-[11px] font-bold border border-[#111111] px-2 py-0.5">
                  {(unlockedRewards * LOYALTY_POINTS_PER_REWARD).toLocaleString('en-IN')} pts ready
                </span>
              </div>

              <p className="text-xs text-[#555555] leading-relaxed">
                Every 1,000 points equals <strong>10% OFF</strong> on your order
                {unlockedRewards >= 2
                  ? ` (stack up to ${Math.min(10, unlockedRewards)} rewards for ${Math.min(100, unlockedRewards * 10)}% OFF)`
                  : ''}
                . Apply right now for Cart &amp; Checkout.
              </p>

              {onChangeRedeemRewardCount && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {redeemRewardCount > 0 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onChangeRedeemRewardCount(0)}
                        className="inline-flex items-center gap-1.5 border border-[#111111] bg-[#111111] text-white px-3.5 py-2 text-xs font-bold hover:bg-white hover:text-[#111111] transition-colors cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          Applied to Checkout:{' '}
                          {Math.min(100, redeemRewardCount * LOYALTY_DISCOUNT_PERCENT_PER_REWARD)}%
                          OFF ({(redeemRewardCount * LOYALTY_POINTS_PER_REWARD).toLocaleString('en-IN')}{' '}
                          pts)
                        </span>
                      </button>
                      {unlockedRewards > 1 && redeemRewardCount < Math.min(10, unlockedRewards) && (
                        <button
                          type="button"
                          onClick={() =>
                            onChangeRedeemRewardCount(
                              Math.min(10, unlockedRewards, redeemRewardCount + 1),
                            )
                          }
                          className="border border-[#111111] bg-white text-[#111111] px-3 py-2 text-xs font-bold hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
                        >
                          + Stack 10% More
                        </button>
                      )}
                      {onOpenCart && (
                        <button
                          type="button"
                          onClick={onOpenCart}
                          className="inline-flex items-center gap-1.5 border border-[#111111] bg-white text-[#111111] px-3 py-2 text-xs font-bold hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
                        >
                          <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Go to Cart</span>
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onChangeRedeemRewardCount(1)}
                      className="btn-tactile inline-flex items-center gap-1.5 bg-[#111111] text-white border border-[#111111] px-4 py-2 text-xs font-bold hover:bg-white hover:text-[#111111] cursor-pointer"
                    >
                      <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Apply 10% OFF (Redeem 1,000 pts)</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="border border-[#111111] bg-[#111111]/5 px-4 py-3 text-xs font-medium text-[#111111]">
              {error}
            </div>
          )}
          {savedMsg && (
            <div className="flex items-center gap-2 border border-[#111111] bg-white px-4 py-3 text-xs font-medium text-[#111111]">
              <Check className="h-4 w-4 shrink-0" />
              <span>{savedMsg}</span>
            </div>
          )}

          {/* Profile Sign-In / Details */}
          {!activePhone ? (
            <form onSubmit={handleLookupOrSignIn} className="space-y-4 border border-[#111111]/20 p-5">
              <div>
                <h3 className="font-display text-base font-bold text-[#111111]">
                  Access Your Loyalty Profile
                </h3>
                <p className="mt-1 text-xs text-[#555555]">
                  Enter your 10-digit WhatsApp number to track points or register your profile.
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">
                  WhatsApp Mobile Number *
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="9876543210"
                  className="w-full border border-[#111111] px-3 py-2.5 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#111111]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">
                  Your Name (optional for lookup)
                </label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Enter full name"
                  className="w-full border border-[#111111]/40 px-3 py-2.5 text-sm focus:border-[#111111] focus:outline-none"
                />
              </div>
              <TactileButton
                type="submit"
                disabled={loading}
                className="w-full bg-[#111111] text-white border border-[#111111] py-2.5 px-4 text-sm font-semibold hover:bg-white hover:text-[#111111]"
              >
                {loading ? 'Loading...' : 'View Points & Profile'}
              </TactileButton>
            </form>
          ) : (
            <div className="border border-[#111111]/20 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-bold text-[#111111]">
                    {account?.name || 'Valued Guest'}
                  </h3>
                  <p className="text-xs font-mono-tabular text-[#555555]">+91 {activePhone}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingProfile((prev) => !prev)}
                    className="border border-[#111111] px-3 py-1 text-xs font-medium hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
                  >
                    {editingProfile ? 'Cancel' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    title="Switch account"
                    className="inline-flex items-center gap-1 border border-[#111111]/30 px-2.5 py-1 text-xs text-[#555555] hover:border-[#111111] hover:text-[#111111] cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Switch</span>
                  </button>
                </div>
              </div>

              {editingProfile && (
                <form onSubmit={handleSaveDetails} className="pt-3 border-t border-[#111111]/10 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="w-full border border-[#111111] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Email (optional)</label>
                    <input
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full border border-[#111111]/40 px-3 py-2 text-sm"
                    />
                  </div>
                  <TactileButton
                    type="submit"
                    disabled={loading}
                    className="w-full bg-[#111111] text-white py-2 text-xs font-semibold border border-[#111111] hover:bg-white hover:text-[#111111]"
                  >
                    {loading ? 'Saving...' : 'Save Profile'}
                  </TactileButton>
                </form>
              )}
            </div>
          )}

          {/* Points Ledger */}
          <div>
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#111111] mb-3">
              Points History
            </h3>
            {!account || account.transactions.length === 0 ? (
              <div className="border border-dashed border-[#111111]/30 p-4 text-xs text-[#555555]">
                No point activity yet. Earn 1 point for every ₹100 spent on paid orders.
              </div>
            ) : (
              <div className="divide-y divide-[#111111]/10 border border-[#111111]/15">
                {account.transactions.slice(0, 10).map((tx) => (
                  <div key={tx.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#111111] truncate">{tx.description}</p>
                      <p className="text-[11px] text-[#555555] font-mono-tabular">
                        {new Date(tx.createdAt).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </p>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold shrink-0 text-[#111111]">
                      {tx.points > 0 ? `+${tx.points}` : tx.points} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Customer Orders Shortcut */}
          {customerOrders.length > 0 && (
            <div>
              <h3 className="font-display text-sm font-bold uppercase tracking-wider text-[#111111] mb-3">
                Recent Orders
              </h3>
              <div className="space-y-2">
                {customerOrders.slice(0, 5).map((ord) => (
                  <div
                    key={ord.id}
                    className="flex items-center justify-between border border-[#111111]/15 px-4 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Receipt className="h-3.5 w-3.5 text-[#111111]" />
                        <span className="font-mono-tabular text-xs font-bold">
                          #{ord.orderNumber}
                        </span>
                        <span className="text-xs text-[#555555]">· {ord.status}</span>
                      </div>
                      <p className="mt-0.5 text-xs font-mono-tabular text-[#555555]">
                        ₹{ord.totalAmount} · {ord.paymentStatus}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onTrackOrder(ord.orderNumber);
                      }}
                      className="border border-[#111111] px-2.5 py-1 text-xs font-medium hover:bg-[#111111] hover:text-white transition-colors cursor-pointer"
                    >
                      Track
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
