import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { TactileButton } from './ScrollReveal.tsx';

export type AppPage = 'home' | 'about' | 'contact' | 'track' | 'admin';

interface NavbarProps {
  activePage: AppPage;
  isMenuOpen: boolean;
  onNavigate: (page: AppPage) => void;
  onOpenMenu: () => void;
  cartCount: number;
  onOpenCart: () => void;
  onOpenAccount: () => void;
}

const NAV_ITEMS: { id: AppPage; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
  { id: 'track', label: 'Track Order' },
  { id: 'admin', label: 'Admin' },
];

export function Navbar({
  activePage,
  isMenuOpen,
  onNavigate,
  onOpenMenu,
  cartCount,
  onOpenCart,
  onOpenAccount,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (page: AppPage) => {
    onNavigate(page);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleMenuNav = () => {
    setMobileOpen(false);
    onOpenMenu();
  };

  return (
    <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#111111] pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 md:h-16 max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark (single text element) */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-xl font-extrabold tracking-tight text-[#111111] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
        >
          The Yumm Yumm
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => handleNav('home')}
            className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111] ${
              activePage === 'home' && !isMenuOpen
                ? 'text-[#111111] font-semibold'
                : 'text-[#555555] hover:text-[#111111]'
            }`}
          >
            Home
            <span
              aria-hidden="true"
              className={`absolute inset-x-0 -bottom-0.5 h-[2px] bg-[#111111] transition-transform duration-200 origin-left ${
                activePage === 'home' && !isMenuOpen ? 'scale-x-100' : 'scale-x-0'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={handleMenuNav}
            className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111] ${
              activePage === 'home' && isMenuOpen
                ? 'text-[#111111] font-semibold'
                : 'text-[#555555] hover:text-[#111111]'
            }`}
          >
            Menu
            <span
              aria-hidden="true"
              className={`absolute inset-x-0 -bottom-0.5 h-[2px] bg-[#111111] transition-transform duration-200 origin-left ${
                activePage === 'home' && isMenuOpen ? 'scale-x-100' : 'scale-x-0'
              }`}
            />
          </button>

          {NAV_ITEMS.filter((i) => i.id !== 'home').map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111] ${
                  active ? 'text-[#111111] font-semibold' : 'text-[#555555] hover:text-[#111111]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-0.5 h-[2px] bg-[#111111] transition-transform duration-200 origin-left ${
                    active ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </button>
            );
          })}
          <button
            type="button"
            onClick={onOpenAccount}
            className="relative py-1 text-[#555555] hover:text-[#111111] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111]"
          >
            Account
          </button>
        </nav>

        {/* Zone 3: Install App & Primary Cart Action */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <PWAInstallButton variant="navbar" />

          <TactileButton
            type="button"
            onClick={onOpenCart}
            rippleTone="light"
            className="inline-flex items-center gap-2 bg-[#111111] text-white border border-[#111111] px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold hover:bg-white hover:text-[#111111] whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>Cart</span>
            <span className="font-mono-tabular">({cartCount})</span>
          </TactileButton>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex h-11 w-11 items-center justify-center border border-[#111111] text-[#111111] cursor-pointer active:scale-95 transition-transform"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#111111] bg-white px-4 py-4">
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => handleNav('home')}
              className={`flex items-center justify-between px-3 py-3 text-left text-sm font-medium border-b border-[#111111]/10 cursor-pointer ${
                activePage === 'home' && !isMenuOpen
                  ? 'bg-[#111111] text-white'
                  : 'text-[#111111] hover:bg-[#111111]/5'
              }`}
            >
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={handleMenuNav}
              className={`flex items-center justify-between px-3 py-3 text-left text-sm font-medium border-b border-[#111111]/10 cursor-pointer ${
                activePage === 'home' && isMenuOpen
                  ? 'bg-[#111111] text-white'
                  : 'text-[#111111] hover:bg-[#111111]/5'
              }`}
            >
              <span>Order Your Food (Menu)</span>
            </button>
            {NAV_ITEMS.filter((i) => i.id !== 'home').map((item) => {
              const active = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`flex items-center justify-between px-3 py-3 text-left text-sm font-medium border-b border-[#111111]/10 cursor-pointer ${
                    active ? 'bg-[#111111] text-white' : 'text-[#111111] hover:bg-[#111111]/5'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenAccount();
              }}
              className="flex items-center justify-between px-3 py-3 text-left text-sm font-medium text-[#111111] hover:bg-[#111111]/5 cursor-pointer"
            >
              <span>Account &amp; Loyalty Points</span>
            </button>
            <div className="pt-2">
              <PWAInstallButton
                variant="mobile-drawer"
                onAfterTrigger={() => setMobileOpen(false)}
              />
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
