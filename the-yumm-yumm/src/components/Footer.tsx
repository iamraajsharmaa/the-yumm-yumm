import React from 'react';
import { ExternalLink, MapPin, MessageSquare, Phone } from 'lucide-react';
import { RESTAURANT_INFO } from '../utils/istHours.ts';
import type { AppPage } from './Navbar.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface FooterProps {
  onNavigate: (page: AppPage) => void;
  onOpenMenu: () => void;
  onOpenAccount: () => void;
}

export function Footer({ onNavigate, onOpenMenu, onOpenAccount }: FooterProps) {
  const go = (page: AppPage) => {
    onNavigate(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="bg-[#111111] text-white border-t border-[#111111]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-white/15">
          <div className="md:col-span-5 space-y-3">
            <h2 className="font-display text-2xl font-extrabold tracking-tight">
              The Yumm Yumm
            </h2>
            <p className="text-sm text-white/75 leading-relaxed max-w-sm">
              100% Pure Vegetarian Tandoor, Wok &amp; North Indian Kitchen serving Katwaria Sarai
              and New Delhi.
            </p>
            <div className="pt-2 space-y-2 text-xs text-white/80">
              <p className="flex items-start gap-2">
                <MapPin className="h-4 w-4 shrink-0 mt-0.5 text-white/70" />
                <a
                  href={RESTAURANT_INFO.mapsPlaceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline underline-offset-4"
                >
                  {RESTAURANT_INFO.fullAddress}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-white/70" />
                <a
                  href={RESTAURANT_INFO.phoneHref}
                  className="font-mono-tabular hover:underline underline-offset-4"
                >
                  {RESTAURANT_INFO.phoneDisplay}
                </a>
              </p>
              <p className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 shrink-0 text-white/70" />
                <a
                  href={RESTAURANT_INFO.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono-tabular hover:underline underline-offset-4"
                >
                  WhatsApp: {RESTAURANT_INFO.whatsappDisplay}
                </a>
              </p>
              <div className="pt-1.5">
                <a
                  href={RESTAURANT_INFO.mapsPlaceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-tactile inline-flex items-center gap-2 border border-white bg-white text-[#111111] px-3.5 py-2 text-xs font-bold hover:bg-[#111111] hover:text-white"
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open in Google Maps</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-sm">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white/60">
              Opening Hours (IST)
            </h3>
            <div className="space-y-1 text-xs text-white/85">
              <div className="flex justify-between max-w-xs">
                <span>Monday – Friday</span>
                <span className="font-mono-tabular">12:00 PM – 11:30 PM</span>
              </div>
              <div className="flex justify-between max-w-xs">
                <span>Saturday – Sunday</span>
                <span className="font-mono-tabular">12:00 PM – 12:30 AM</span>
              </div>
            </div>
            <p className="pt-2 text-xs text-white/65">
              Loyalty Rewards: 1 pt per ₹100 spent · 1,000 pts = 10% off your order
            </p>
            <div className="pt-2">
              <PWAInstallButton variant="footer" />
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-white/60">
              Navigation
            </h3>
            <ul className="space-y-1.5 text-sm text-white/85">
              <li>
                <button type="button" onClick={() => go('home')} className="hover:underline cursor-pointer">
                  Home
                </button>
              </li>
              <li>
                <button type="button" onClick={onOpenMenu} className="hover:underline cursor-pointer">
                  Order Your Food (Menu)
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('about')} className="hover:underline cursor-pointer">
                  About Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('contact')} className="hover:underline cursor-pointer">
                  Contact &amp; Map
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('track')} className="hover:underline cursor-pointer">
                  Track Order
                </button>
              </li>
              <li>
                <button type="button" onClick={onOpenAccount} className="hover:underline cursor-pointer">
                  Account &amp; Loyalty
                </button>
              </li>
              <li>
                <button type="button" onClick={() => go('admin')} className="hover:underline cursor-pointer">
                  Owner Admin Console
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/60">
          <p>© {new Date().getFullYear()} The Yumm Yumm, Katwaria Sarai, New Delhi.</p>
          <p>Dine-In · Takeaway</p>
        </div>
      </div>
    </footer>
  );
}
