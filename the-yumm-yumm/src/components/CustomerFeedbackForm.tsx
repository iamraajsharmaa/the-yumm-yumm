import React, { useState } from 'react';
import { CheckCircle2, Send, Star } from 'lucide-react';
import { ScriptFlourish } from './MonochromeAccents.tsx';
import { TactileButton } from './ScrollReveal.tsx';

interface CustomerFeedbackFormProps {
  initialName?: string;
  initialPhone?: string;
  initialOrderId?: string;
  initialTableNumber?: string;
  compact?: boolean;
  title?: string;
  subtitle?: string;
}

const RATING_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'Needs Improvement',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Loved It',
};

export function CustomerFeedbackForm({
  initialName = '',
  initialPhone = '',
  initialOrderId = '',
  initialTableNumber = '',
  compact = false,
  title = 'Share Your Meal Feedback',
  subtitle = 'Tell us how the food, spice balance, and service were at The Yumm Yumm.',
}: CustomerFeedbackFormProps) {
  const [customerName, setCustomerName] = useState(initialName);
  const [customerPhone, setCustomerPhone] = useState(initialPhone);
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [orderId, setOrderId] = useState(initialOrderId);
  const [tableNumber, setTableNumber] = useState(initialTableNumber);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitted(false);
    setSubmitting(true);

    try {
      const resp = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim() || undefined,
          rating,
          orderId: orderId.trim() || undefined,
          tableNumber: tableNumber.trim() || undefined,
          message: message.trim(),
        }),
      });
      const data = (await resp.json()) as { error?: string; ok?: boolean };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not submit feedback.');
      }
      setSubmitted(true);
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="border border-[#111111] bg-white p-6 sm:p-8 space-y-5">
      <div>
        <ScriptFlourish label="Guest Review" />
        <h2
          className={`mt-1.5 font-display font-extrabold tracking-tight text-[#111111] ${
            compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
          }`}
        >
          {title}
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-[#555555]">{subtitle}</p>
      </div>

      {submitted && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-3 border border-[#111111] bg-[#111111] text-white p-4 text-sm"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold">Thank you for your feedback!</p>
            <p className="text-xs text-white/80 mt-0.5">
              Your review has been saved for The Yumm Yumm team.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="border border-[#111111] bg-[#111111]/5 px-4 py-3 text-xs font-medium text-[#111111]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Interactive Monochrome 1–5 Star Rating */}
        <div>
          <label className="block text-xs font-semibold text-[#111111] mb-2">
            Your Rating ({rating}/5 — {RATING_LABELS[rating]}) *
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {([1, 2, 3, 4, 5] as const).map((starValue) => {
              const active = starValue <= rating;
              const isSelected = starValue === rating;
              return (
                <button
                  key={starValue}
                  type="button"
                  onClick={() => setRating(starValue)}
                  aria-label={`Rate ${starValue} out of 5 stars`}
                  aria-pressed={isSelected}
                  className={`inline-flex items-center gap-1.5 border px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-white text-[#111111] border-[#111111]/35 hover:border-[#111111]'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${active ? 'fill-white text-white' : 'text-[#111111]'}`}
                    aria-hidden="true"
                  />
                  <span className="font-mono-tabular">{starValue}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#111111] mb-1.5">
              Your Name *
            </label>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Full name"
              className="w-full border border-[#111111] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#111111]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111111] mb-1.5">
              WhatsApp / Mobile No. (optional)
            </label>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="10-digit number"
              className="w-full border border-[#111111]/50 px-3.5 py-2.5 text-sm font-mono-tabular focus:border-[#111111] focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#111111] mb-1.5">
              Order ID (optional)
            </label>
            <input
              type="text"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="e.g. TY-1001"
              className="w-full border border-[#111111]/50 px-3.5 py-2.5 text-sm font-mono-tabular focus:border-[#111111] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111111] mb-1.5">
              Table Number (optional)
            </label>
            <input
              type="text"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              placeholder="e.g. 4 or Takeaway"
              className="w-full border border-[#111111]/50 px-3.5 py-2.5 text-sm font-mono-tabular focus:border-[#111111] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#111111] mb-1.5">
            Feedback Message *
          </label>
          <textarea
            rows={compact ? 3 : 4}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Share your thoughts on our Tandoori Chaap, Wok Bowls, North Indian Mains, or service..."
            className="w-full border border-[#111111] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#111111]"
          />
        </div>

        <TactileButton
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 bg-[#111111] text-white border border-[#111111] py-3 px-6 text-sm font-bold hover:bg-white hover:text-[#111111]"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>{submitting ? 'Submitting Feedback...' : 'Submit Feedback'}</span>
        </TactileButton>
      </form>
    </div>
  );
}
