import React, { useState } from 'react';
import { Award, ExternalLink, Flame, MapPin, ShieldCheck, Sparkles, Utensils } from 'lucide-react';
import { ABOUT_KITCHEN_IMAGE_PATH } from '../data/categoryVisuals.ts';
import { RESTAURANT_INFO } from '../utils/istHours.ts';
import { PureVegMark, ScriptFlourish } from './MonochromeAccents.tsx';
import { ScrollReveal, TactileButton } from './ScrollReveal.tsx';
import { CustomerFeedbackForm } from './CustomerFeedbackForm.tsx';

interface AboutPageProps {
  onOrderNow: () => void;
}

const HIGHLIGHTS = [
  {
    name: 'Rohan Malhotra',
    context: 'Dine-In Regular · IIT Delhi Campus',
    quote:
      'Before The Yumm Yumm opened on Block A, finding genuinely smoky charcoal Malai Chaap late at night near Katwaria Sarai was tough. Their Stuff Chaap and Garlic Naan arrive piping hot every single time.',
  },
  {
    name: 'Ananya Verma',
    context: 'Takeaway Customer · Katwaria Sarai',
    quote:
      'Pure-veg hygiene was my biggest concern when ordering Indo-Chinese. Watching their open wok station and sealed takeaway packaging made Veg Noodles & Chilli Paneer our weekly go-to.',
  },
  {
    name: 'Siddharth Kapoor',
    context: 'Weekend Family Dining · Ber Sarai',
    quote:
      'We dine in almost every Saturday after 11 PM. Dal Makhni paired with Pudina Paratha tastes slow-cooked from scratch, and the 10% loyalty reward kicks in right when you expect it.',
  },
];

export function AboutPage({ onOrderNow }: AboutPageProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="bg-white">
      {/* Editorial Header */}
      <section className="bg-[#111111] text-white border-b border-[#111111]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <div className="max-w-3xl space-y-5">
            <ScriptFlourish label="Our Story · Katwaria Sarai" light />
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight text-balance">
              Pure Vegetarian Craftsmanship in the Heart of South Delhi.
            </h1>
            <p className="text-base sm:text-lg text-white/80 leading-relaxed">
              Located at {RESTAURANT_INFO.fullAddress}, The Yumm Yumm brings together three
              distinct vegetarian kitchens under one roof: charcoal-fired tandoori skewers, blazing
              high-flame Indo-Chinese woks, and slow-simmered North Indian handis.
            </p>
          </div>
        </div>
      </section>

      {/* Kitchen Photo + Story Split */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7">
            <ScrollReveal>
              {imgFailed ? (
                <div className="flex h-full min-h-[320px] items-center justify-center border border-[#111111] bg-[#111111] text-white p-8">
                  <div className="text-center space-y-2">
                    <Utensils className="h-8 w-8 mx-auto text-white/70" />
                    <p className="text-sm font-medium">
                      The Yumm Yumm — Pure Veg Tandoor &amp; Wok Kitchen, Katwaria Sarai
                    </p>
                  </div>
                </div>
              ) : (
                <div className="h-full min-h-[320px] overflow-hidden border border-[#111111]">
                  <img
                    src={ABOUT_KITCHEN_IMAGE_PATH}
                    alt="Chef preparing fresh dishes at The Yumm Yumm kitchen in Katwaria Sarai"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
            </ScrollReveal>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
            <ScrollReveal variant="slide">
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <PureVegMark />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                    100% Pure Vegetarian Kitchen
                  </span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111111]">
                  Built for Late-Night Cravings &amp; Family Dinners
                </h2>
                <p className="text-sm leading-relaxed text-[#555555]">
                  Every skewer of Masala, Afghani, and Stuff Chaap is marinated in small batches
                  using house-ground spices and fresh cream, then roasted over real charcoal embers.
                  Our wok station runs separate carbon-steel pans strictly for vegetarian noodles,
                  crisp Manchurian, and Chilli Paneer.
                </p>
                <p className="text-sm leading-relaxed text-[#555555]">
                  Whether you are dining in at Block A, grabbing a quick bowl after lectures, or
                  ordering past midnight on weekends until 12:30 AM, consistency and warmth come
                  first.
                </p>
              </div>
            </ScrollReveal>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <TactileButton
                type="button"
                onClick={onOrderNow}
                className="bg-[#111111] text-white border border-[#111111] px-6 py-3 text-sm font-bold hover:bg-white hover:text-[#111111]"
              >
                Explore the Complete Menu
              </TactileButton>
              <a
                href={RESTAURANT_INFO.mapsPlaceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-tactile inline-flex items-center gap-2 bg-white text-[#111111] border border-[#111111] px-5 py-3 text-sm font-semibold hover:bg-[#111111] hover:text-white"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <span>Open in Google Maps</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Hygiene & Culinary Pillars */}
      <section className="border-y border-[#111111] bg-[#111111]/[0.03]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
          <ScrollReveal>
            <div className="mb-10">
              <ScriptFlourish label="Kitchen Standards" />
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#111111]">
                Clean Prep, Zero Shortcuts
              </h2>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <ScrollReveal delayMs={0}>
              <div className="h-full border border-[#111111] bg-white p-6 space-y-3 card-mono-lift">
                <ShieldCheck className="h-6 w-6 text-[#111111]" />
                <h3 className="font-display text-lg font-bold">Pure-Veg Dedicated Prep</h3>
                <p className="text-sm text-[#555555] leading-relaxed">
                  Dedicated vegetarian cold storage, chopping surfaces, tandoor clay ovens, and
                  stainless-steel utensils with zero non-veg handling on premises.
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delayMs={70}>
              <div className="h-full border border-[#111111] bg-white p-6 space-y-3 card-mono-lift">
                <Flame className="h-6 w-6 text-[#111111]" />
                <h3 className="font-display text-lg font-bold">Made-to-Order Fire</h3>
                <p className="text-sm text-[#555555] leading-relaxed">
                  Tikkas, chaaps, and tandoori breads are fired only when your order hits the pass,
                  preserving crisp char and soft malai texture.
                </p>
              </div>
            </ScrollReveal>

            <ScrollReveal delayMs={140}>
              <div className="h-full border border-[#111111] bg-white p-6 space-y-3 card-mono-lift">
                <Sparkles className="h-6 w-6 text-[#111111]" />
                <h3 className="font-display text-lg font-bold">Daily Fresh Dairy &amp; RO Water</h3>
                <p className="text-sm text-[#555555] leading-relaxed">
                  Morning-sourced malai paneer, cold-pressed oils, and RO-filtered water across all
                  soups, gravies, and wok sauces.
                </p>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Customer Highlights & Loyalty Callout */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <ScrollReveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <ScriptFlourish label="Katwaria Sarai Voices" />
              <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#111111]">
                Guest Highlights
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#111111]">
              <Award className="h-4 w-4" />
              <span>Earn 1 loyalty pt per ₹100 · 1,000 pts = 10% Off</span>
            </div>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {HIGHLIGHTS.map((item, idx) => (
            <ScrollReveal key={item.name} delayMs={idx * 70}>
              <figure className="h-full flex flex-col justify-between border border-[#111111]/20 p-6 bg-white card-mono-lift">
                <blockquote className="text-sm leading-relaxed text-[#333333]">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-6 pt-4 border-t border-[#111111]/10">
                  <div className="font-display text-sm font-bold text-[#111111]">{item.name}</div>
                  <div className="text-xs text-[#555555]">{item.context}</div>
                </figcaption>
              </figure>
            </ScrollReveal>
          ))}
        </div>

        <ScrollReveal delayMs={100}>
          <div className="mt-12">
            <CustomerFeedbackForm compact />
          </div>
        </ScrollReveal>
      </section>
    </div>
  );
}
