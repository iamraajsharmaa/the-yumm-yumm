import React from 'react';
import { Clock, Home, QrCode, UtensilsCrossed } from 'lucide-react';
import type { AppPage } from './Navbar.tsx';

interface MobileBottomNavProps {
  activePage: AppPage;
  isMenuOpen: boolean;
  hasConfirmedView: boolean;
  onSelectHome: () => void;
  onSelectOrderFood: () => void;
  onSelectTrackOrder: () => void;
  onSelectContactQR: () => void;
}

export function MobileBottomNav({
  activePage,
  isMenuOpen,
  hasConfirmedView,
  onSelectHome,
  onSelectOrderFood,
  onSelectTrackOrder,
  onSelectContactQR,
}: MobileBottomNavProps) {
  const tabs = [
    {
      id: 'home',
      label: 'Home',
      active: !hasConfirmedView && activePage === 'home' && !isMenuOpen,
      onClick: onSelectHome,
      icon: Home,
    },
    {
      id: 'order',
      label: 'Order Food',
      active: !hasConfirmedView && activePage === 'home' && isMenuOpen,
      onClick: onSelectOrderFood,
      icon: UtensilsCrossed,
    },
    {
      id: 'track',
      label: 'Track Order',
      active: !hasConfirmedView && activePage === 'track',
      onClick: onSelectTrackOrder,
      icon: Clock,
    },
    {
      id: 'contact',
      label: 'Contact / QR',
      active: !hasConfirmedView && activePage === 'contact',
      onClick: onSelectContactQR,
      icon: QrCode,
    },
  ] as const;

  return (
    <nav
      aria-label="Mobile App Navigation"
      className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#111111] bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 h-14 items-stretch">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={tab.onClick}
              aria-current={tab.active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center min-h-[44px] px-1 transition-transform duration-150 active:scale-95 cursor-pointer select-none ${
                tab.active
                  ? 'bg-[#111111] text-white'
                  : 'bg-transparent text-[#444444] hover:text-[#111111]'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" strokeWidth={tab.active ? 2.4 : 1.8} aria-hidden="true" />
              <span className="mt-0.5 text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
