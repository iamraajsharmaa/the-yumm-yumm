import React, { useState } from 'react';
import { CheckCircle2, Clock, ExternalLink, MapPin, MessageSquare, Phone, Send } from 'lucide-react';
import { getIstStoreStatus, RESTAURANT_INFO } from '../utils/istHours.ts';
import { ScriptFlourish } from './MonochromeAccents.tsx';
import { ScrollReveal, TactileButton } from './ScrollReveal.tsx';
import { WebsiteQRCard } from './WebsiteQRCard.tsx';
import { CustomerFeedbackForm } from './CustomerFeedbackForm.tsx';

export function ContactPage() {
  const storeStatus = getIstStoreStatus();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('Table Inquiry / Catering');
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
      const resp = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, email, subject, message }),
      });
      const data = (await resp.json()) as { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not submit inquiry.');
      }
      setSubmitted(true);
      setName('');
      setPhone('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white">
      {/* Header */}
      <section className="bg-[#111111] text-white border-b border-[#111111]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <ScriptFlourish label="Visit or Call Us" light />
          <h1 className="mt-2 font-display text-4xl sm:text-5xl font-extrabold tracking-tight">
            Find The Yumm Yumm
          </h1>
          <p className="mt-3 text-sm sm:text-base text-white/80 max-w-2xl">
            Dine in at Block A, Katwaria Sarai or call ahead for fresh takeaway.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Column: Address, Call CTA, Hours, Map */}
          <div className="lg:col-span-6 space-y-8">
            <ScrollReveal>
              <div className="border border-[#111111] p-6 space-y-5">
                <div className="flex items-start gap-3">
                  <MapPin className="h-5 w-5 text-[#111111] shrink-0 mt-0.5" />
                  <div>
                    <h2 className="font-display text-lg font-bold">Restaurant Address</h2>
                    <p className="mt-1 text-sm text-[#333333] leading-relaxed">
                      {RESTAURANT_INFO.fullAddress}
                    </p>
                    <p className="mt-1 text-xs font-mono-tabular text-[#555555]">
                      Coordinates: {RESTAURANT_INFO.coordinates} · Near Maa Ka Mandir, Katwaria Sarai
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-1">
                  <a
                    href={RESTAURANT_INFO.phoneHref}
                    className="btn-tactile inline-flex items-center gap-2 bg-[#111111] text-white border border-[#111111] px-5 py-2.5 text-sm font-bold hover:bg-white hover:text-[#111111]"
                  >
                    <Phone className="h-4 w-4" />
                    <span className="font-mono-tabular">Call {RESTAURANT_INFO.phoneDisplay}</span>
                  </a>
                  <a
                    href={RESTAURANT_INFO.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-tactile inline-flex items-center gap-2 bg-white text-[#111111] border border-[#111111] px-5 py-2.5 text-sm font-semibold hover:bg-[#111111] hover:text-white"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span className="font-mono-tabular">WhatsApp {RESTAURANT_INFO.whatsappDisplay}</span>
                  </a>
                  <a
                    href={RESTAURANT_INFO.mapsPlaceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-tactile inline-flex items-center gap-2 bg-white text-[#111111] border border-[#111111] px-5 py-2.5 text-sm font-semibold hover:bg-[#111111] hover:text-white"
                  >
                    <span>Open in Google Maps</span>
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              </div>
            </ScrollReveal>

            {/* Weekly Hours */}
            <ScrollReveal delayMs={60}>
              <div className="border border-[#111111] p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <Clock className="h-5 w-5 text-[#111111]" />
                    <h2 className="font-display text-lg font-bold">Opening Hours (IST)</h2>
                  </div>
                  <span className="text-xs font-semibold text-[#111111]">
                    {storeStatus.label} · {storeStatus.detail}
                  </span>
                </div>

                <div className="divide-y divide-[#111111]/10 border-t border-[#111111]/15">
                  {RESTAURANT_INFO.weeklyHours.map((row) => {
                    const isToday = row.day === storeStatus.istDayName;
                    return (
                      <div
                        key={row.day}
                        className={`flex items-center justify-between py-2.5 text-sm ${
                          isToday ? 'font-bold text-[#111111]' : 'text-[#555555]'
                        }`}
                      >
                        <span>
                          {row.day}
                          {isToday ? ' (Today)' : ''}
                        </span>
                        <span className="font-mono-tabular">{row.hours}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </ScrollReveal>

            {/* Embedded Google Map */}
            <ScrollReveal delayMs={120}>
              <div className="border border-[#111111] overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#111111] text-white px-4 py-2.5 text-xs font-semibold">
                  <span>Katwaria Sarai Location Map</span>
                  <a
                    href={RESTAURANT_INFO.mapsPlaceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-mono-tabular text-white hover:underline underline-offset-4"
                  >
                    <span>Open in Google Maps</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
                <iframe
                  title="The Yumm Yumm Katwaria Sarai Google Map"
                  src={RESTAURANT_INFO.mapsEmbedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="h-72 w-full border-0"
                />
              </div>
            </ScrollReveal>
          </div>

          {/* Right Column: Feedback & Contact Form */}
          <div className="lg:col-span-6">
            <ScrollReveal>
              <div className="border border-[#111111] p-6 sm:p-8 space-y-6">
                <div>
                  <ScriptFlourish label="Direct Message" />
                  <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight">
                    Send Feedback or Party Inquiry
                  </h2>
                  <p className="mt-1 text-sm text-[#555555]">
                    Planning a group order in Katwaria Sarai or sharing feedback on your meal? Reach
                    our kitchen desk directly.
                  </p>
                </div>

                {submitted && (
                  <div className="flex items-start gap-3 border border-[#111111] bg-[#111111] text-white p-4 text-sm">
                    <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Message Received</p>
                      <p className="text-xs text-white/80 mt-0.5">
                        Thank you for writing to The Yumm Yumm. Our team will reach out shortly.
                      </p>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="border border-[#111111] bg-[#111111]/5 px-4 py-3 text-xs font-medium">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Your Name *</label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Full name"
                        className="w-full border border-[#111111] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#111111]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">
                        10-Digit Mobile No. *
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="9876543210"
                        className="w-full border border-[#111111] px-3.5 py-2.5 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#111111]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Email (optional)</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full border border-[#111111]/40 px-3.5 py-2.5 text-sm focus:border-[#111111] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1.5">Topic</label>
                      <select
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="w-full border border-[#111111] bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#111111]"
                      >
                        <option>Table Inquiry / Catering</option>
                        <option>Food &amp; Service Feedback</option>
                        <option>Order Assistance</option>
                        <option>Bulk / College Event Order</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Message *</label>
                    <textarea
                      rows={5}
                      required
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Write your feedback, table request, or catering inquiry..."
                      className="w-full border border-[#111111] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#111111]"
                    />
                  </div>

                  <TactileButton
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 bg-[#111111] text-white border border-[#111111] py-3 px-6 text-sm font-bold hover:bg-white hover:text-[#111111]"
                  >
                    <Send className="h-4 w-4" />
                    <span>{submitting ? 'Sending...' : 'Submit Message'}</span>
                  </TactileButton>
                </form>
              </div>
            </ScrollReveal>
          </div>
        </div>

        <ScrollReveal delayMs={80}>
          <div className="mt-12">
            <CustomerFeedbackForm />
          </div>
        </ScrollReveal>

        <ScrollReveal delayMs={120}>
          <div className="mt-12">
            <WebsiteQRCard mode="public" />
          </div>
        </ScrollReveal>
      </section>
    </div>
  );
}
