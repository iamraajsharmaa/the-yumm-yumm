import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Award,
  ChevronUp,
  Clock,
  MapPin,
  Minus,
  Phone,
  Plus,
  Search,
  Utensils,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { MENU_CATEGORIES, MENU_ITEMS } from '../data/menuCatalog.ts';
import { CATEGORY_IMAGES, HERO_IMAGE_PATH } from '../data/categoryVisuals.ts';
import { getDishVisual } from '../data/dishVisuals.ts';
import type { CartItem, MenuCategoryId, MenuItem, PortionType } from '../types.ts';
import { getIstStoreStatus, RESTAURANT_INFO } from '../utils/istHours.ts';
import { PureVegMark, ScriptFlourish } from './MonochromeAccents.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { ScrollReveal, TactileButton } from './ScrollReveal.tsx';
import { WebsiteQRCard } from './WebsiteQRCard.tsx';

interface MenuSectionProps {
  isMenuOpen: boolean;
  onOpenMenu: (categoryId?: MenuCategoryId) => void;
  onCloseMenu: () => void;
  cartItems: CartItem[];
  unavailableIds: string[];
  onAddToCart: (item: MenuItem, portion: PortionType, price: number) => void;
  onUpdateCartQty: (key: string, delta: number) => void;
  onOpenAccount: () => void;
  accountPoints: number | null;
  scannedTableNumber?: string;
}

function MenuSpotlightImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="flex h-44 w-full items-center justify-center border border-[#111111] bg-[#111111] text-white p-6">
        <div className="text-center space-y-2">
          <Utensils className="h-6 w-6 mx-auto text-white/70" />
          <p className="text-xs font-medium text-white/80">{alt}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-44 sm:h-52 w-full overflow-hidden border border-[#111111] bg-[#111111]">
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
      />
    </div>
  );
}

interface MenuItemCardProps {
  item: MenuItem;
  isUnavailable: boolean;
  cartItems: CartItem[];
  onAddToCart: (item: MenuItem, portion: PortionType, price: number) => void;
  onUpdateCartQty: (key: string, delta: number) => void;
}

function MenuItemCard({
  item,
  isUnavailable,
  cartItems,
  onAddToCart,
  onUpdateCartQty,
}: MenuItemCardProps) {
  const hasHalfAndFull =
    typeof item.priceHalf === 'number' && typeof item.priceFull === 'number';

  const defaultPortion: PortionType = hasHalfAndFull
    ? 'Half'
    : item.portionLabel === 'Per Piece'
      ? 'Piece'
      : item.priceFull && !item.priceSingle
        ? 'Full'
        : 'Single';

  const [selectedPortion, setSelectedPortion] = useState<PortionType>(defaultPortion);
  const [imgFailed, setImgFailed] = useState(false);
  const dishVisual = getDishVisual(item);

  const activePrice =
    selectedPortion === 'Half'
      ? (item.priceHalf ?? 0)
      : selectedPortion === 'Full'
        ? (item.priceFull ?? item.priceSingle ?? 0)
        : (item.priceSingle ?? item.priceFull ?? 0);

  const cartKey = `${item.id}::${selectedPortion}`;
  const inCart = cartItems.find((c) => c.key === cartKey);

  return (
    <article
      className={`group flex flex-col justify-between border bg-white overflow-hidden transition-all ${
        isUnavailable
          ? 'border-[#111111]/15 opacity-60'
          : 'border-[#111111]/20 hover:border-[#111111] card-mono-lift'
      }`}
    >
      <div>
        {/* 4:3 Editorial Dish Photograph */}
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#111111] border-b border-[#111111]/15">
          {imgFailed ? (
            <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center text-white/75">
              <Utensils className="h-6 w-6 mb-2" />
              <span className="text-xs font-medium">{item.name}</span>
            </div>
          ) : (
            <img
              src={dishVisual.src}
              alt={dishVisual.alt}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          )}
        </div>

        <div className="p-5 pb-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="mt-1">
                <PureVegMark />
              </span>
              <h4 className="font-display text-base font-bold text-[#111111] leading-snug">
                {item.name}
              </h4>
            </div>
            <span className="font-mono-tabular text-base font-bold text-[#111111] shrink-0">
              {isUnavailable ? 'Sold Out' : `₹${activePrice}`}
            </span>
          </div>

          {item.description && (
            <p className="mt-2 text-xs leading-relaxed text-[#555555]">
              {item.description}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 mx-5 mb-5 pt-3.5 border-t border-[#111111]/10 flex items-center justify-between gap-3">
        {hasHalfAndFull ? (
          <div
            role="group"
            aria-label={`Portion size for ${item.name}`}
            className="inline-flex border border-[#111111]"
          >
            <button
              type="button"
              disabled={isUnavailable}
              onClick={() => setSelectedPortion('Half')}
              className={`px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer active:scale-95 whitespace-nowrap ${
                selectedPortion === 'Half'
                  ? 'bg-[#111111] text-white'
                  : 'bg-white text-[#111111] hover:bg-[#111111]/5'
              }`}
            >
              Half <span className="font-mono-tabular">₹{item.priceHalf}</span>
            </button>
            <button
              type="button"
              disabled={isUnavailable}
              onClick={() => setSelectedPortion('Full')}
              className={`px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer active:scale-95 whitespace-nowrap border-l border-[#111111] ${
                selectedPortion === 'Full'
                  ? 'bg-[#111111] text-white'
                  : 'bg-white text-[#111111] hover:bg-[#111111]/5'
              }`}
            >
              Full <span className="font-mono-tabular">₹{item.priceFull}</span>
            </button>
          </div>
        ) : (
          <span className="text-xs text-[#555555] font-medium">
            {item.portionLabel || 'Standard'}
          </span>
        )}

        {isUnavailable ? (
          <span className="text-xs font-semibold text-[#555555]">Unavailable</span>
        ) : inCart ? (
          <div className="inline-flex items-center border border-[#111111] bg-[#111111] text-white">
            <TactileButton
              type="button"
              onClick={() => onUpdateCartQty(cartKey, -1)}
              aria-label={`Decrease quantity of ${item.name}`}
              className="px-2.5 py-1.5 hover:bg-white hover:text-[#111111]"
            >
              <Minus className="h-3.5 w-3.5" />
            </TactileButton>
            <span className="px-2.5 font-mono-tabular text-xs font-bold">
              {inCart.quantity}
            </span>
            <TactileButton
              type="button"
              onClick={() => onUpdateCartQty(cartKey, 1)}
              aria-label={`Increase quantity of ${item.name}`}
              className="px-2.5 py-1.5 hover:bg-white hover:text-[#111111]"
            >
              <Plus className="h-3.5 w-3.5" />
            </TactileButton>
          </div>
        ) : (
          <TactileButton
            type="button"
            onClick={() => onAddToCart(item, selectedPortion, activePrice)}
            className="bg-[#111111] text-white border border-[#111111] px-3.5 py-1.5 text-xs font-semibold hover:bg-white hover:text-[#111111] whitespace-nowrap shrink-0"
          >
            Add +
          </TactileButton>
        )}
      </div>
    </article>
  );
}

export function MenuSection({
  isMenuOpen,
  onOpenMenu,
  onCloseMenu,
  cartItems,
  unavailableIds,
  onAddToCart,
  onUpdateCartQty,
  onOpenAccount,
  accountPoints,
  scannedTableNumber,
}: MenuSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<MenuCategoryId | 'all'>('all');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [storeStatus, setStoreStatus] = useState(() => getIstStoreStatus());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStoreStatus(getIstStoreStatus());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const unavailableSet = useMemo(() => new Set(unavailableIds), [unavailableIds]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredByCategory = useMemo(() => {
    return MENU_CATEGORIES.map((category) => {
      const items = MENU_ITEMS.filter((item) => {
        if (item.categoryId !== category.id) return false;
        if (!normalizedQuery) return true;
        return (
          item.name.toLowerCase().includes(normalizedQuery) ||
          (item.description?.toLowerCase().includes(normalizedQuery) ?? false) ||
          category.title.toLowerCase().includes(normalizedQuery)
        );
      });
      return { category, items };
    }).filter((group) => group.items.length > 0);
  }, [normalizedQuery]);

  const totalMatchCount = useMemo(
    () => filteredByCategory.reduce((sum, g) => sum + g.items.length, 0),
    [filteredByCategory],
  );

  const handleSelectCategory = (catId: MenuCategoryId | 'all') => {
    setActiveCategory(catId);
    if (catId === 'all') {
      document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const target = document.getElementById(`cat-${catId}`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div>
      {/* Full-Width Monochrome Hero Banner */}
      <section className="relative bg-[#111111] text-white overflow-hidden border-b border-[#111111]">
        {!heroImgFailed && (
          <img
            src={HERO_IMAGE_PATH}
            alt="Charcoal-grilled tandoori chaap and paneer tikka at The Yumm Yumm"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#111111] via-[#111111]/85 to-[#111111]/45"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24 lg:py-28">
          <div className="max-w-2xl space-y-6">
            <ScriptFlourish label="100% Pure Vegetarian · Katwaria Sarai" light />

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06] text-balance">
              The Yumm Yumm
            </h1>

            <p className="text-base sm:text-lg text-white/80 leading-relaxed max-w-xl">
              Charcoal-kissed Tandoori Chaap, smoky Paneer Tikka, blazing carbon-steel Wok bowls,
              and slow-simmered North Indian gravies crafted fresh daily in New Delhi.
            </p>

            {/* Unboxed Clean Metadata Row (IST Status + Location + Hours) */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-white/85 pt-1">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                <Clock className="h-4 w-4 text-white/80" aria-hidden="true" />
                <span>{storeStatus.label}</span>
                <span className="text-white/60">·</span>
                <span className="font-normal text-white/80">{storeStatus.detail}</span>
              </span>
              <span aria-hidden="true" className="text-white/40">/</span>
              <a
                href={RESTAURANT_INFO.mapsPlaceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-white/90 hover:text-white underline-offset-4 hover:underline"
              >
                <MapPin className="h-4 w-4 text-white/75" aria-hidden="true" />
                <span>124/A-1, Katwaria Sarai</span>
              </a>
              <span aria-hidden="true" className="text-white/40">/</span>
              <a
                href={RESTAURANT_INFO.phoneHref}
                className="inline-flex items-center gap-1.5 font-mono-tabular text-white/90 hover:text-white underline-offset-4 hover:underline"
              >
                <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{RESTAURANT_INFO.phoneDisplay}</span>
              </a>
            </div>

            {scannedTableNumber && (
              <div className="inline-flex items-center gap-2 border border-white/60 bg-white/10 px-3 py-1.5 text-xs font-mono-tabular font-bold text-white">
                <span>Dine-In Table #{scannedTableNumber} Selected via QR</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-2">
              <TactileButton
                type="button"
                rippleTone="dark"
                onClick={() => onOpenMenu()}
                className="inline-flex items-center gap-2.5 bg-white text-[#111111] border border-white px-6 py-3.5 text-sm font-bold hover:bg-[#111111] hover:text-white"
              >
                <Utensils className="h-4 w-4" aria-hidden="true" />
                <span>Order Your Food</span>
                <ArrowDown
                  className={`h-4 w-4 transition-transform duration-300 ${
                    isMenuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </TactileButton>

              <PWAInstallButton variant="hero" />

              <button
                type="button"
                onClick={onOpenAccount}
                className="inline-flex items-center gap-2 border border-white/40 px-4 py-3.5 text-xs sm:text-sm font-medium text-white hover:border-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Award className="h-4 w-4" aria-hidden="true" />
                <span>
                  {accountPoints !== null
                    ? `Loyalty Balance: ${accountPoints.toLocaleString('en-IN')} pts`
                    : 'Loyalty Rewards (1,000 pts = 10% Off)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Home Page Highlights & Signature Kitchens Showcase */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 border-b border-[#111111]/15">
        <ScrollReveal>
          <div className="grid grid-cols-1 md:grid-cols-3 border border-[#111111] divide-y md:divide-y-0 md:divide-x divide-[#111111] mb-12">
            <div className="p-6 space-y-1.5">
              <p className="font-mono-tabular text-xs font-semibold text-[#555555]">01.</p>
              <h2 className="font-display text-lg font-bold text-[#111111]">Dine-In at Block A</h2>
              <p className="text-xs leading-relaxed text-[#555555]">
                Order from your seat by entering your Table Number at checkout and pay directly at
                the billing counter.
              </p>
            </div>
            <div className="p-6 space-y-1.5">
              <p className="font-mono-tabular text-xs font-semibold text-[#555555]">02.</p>
              <h2 className="font-display text-lg font-bold text-[#111111]">
                Fresh Takeaway Counter
              </h2>
              <p className="text-xs leading-relaxed text-[#555555]">
                Hot pure-veg meals packed fresh for quick pickup at our Katwaria Sarai counter with
                WhatsApp order updates.
              </p>
            </div>
            <div className="p-6 space-y-1.5">
              <p className="font-mono-tabular text-xs font-semibold text-[#555555]">03.</p>
              <h2 className="font-display text-lg font-bold text-[#111111]">
                Loyalty Rewards Program
              </h2>
              <p className="text-xs leading-relaxed text-[#555555]">
                Earn 1 point for every ₹100 spent. Reach 1,000 points to unlock a 10% OFF discount on
                your order.
              </p>
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <ScriptFlourish label="Signature Kitchens" />
              <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111111]">
                Fresh From Our Tandoor &amp; Wok
              </h2>
            </div>
            <TactileButton
              type="button"
              onClick={() => onOpenMenu()}
              className="inline-flex items-center gap-2 bg-[#111111] text-white border border-[#111111] px-5 py-2.5 text-xs sm:text-sm font-bold hover:bg-white hover:text-[#111111] self-start sm:self-auto whitespace-nowrap"
            >
              <span>{isMenuOpen ? 'Jump to Full Menu' : 'Order Your Food'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </TactileButton>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {(
            [
              {
                catId: 'tandoor-chaap',
                title: 'Tandoori Chaap',
                subtitle: 'Half ₹149 · Full ₹239+',
              },
              {
                catId: 'tandoor-tikka',
                title: 'Paneer & Mushroom Tikka',
                subtitle: 'Half ₹169 · Full ₹269+',
              },
              {
                catId: 'wok-to-plate',
                title: 'Wok to Plate',
                subtitle: 'Noodles & Starters ₹99+',
              },
              {
                catId: 'main-course',
                title: 'North Indian Mains',
                subtitle: 'Dal Makhni & Paneer ₹129+',
              },
            ] as const
          ).map((card, idx) => {
            const visual = CATEGORY_IMAGES[card.catId];
            return (
              <ScrollReveal key={card.catId} delayMs={idx * 60}>
                <button
                  type="button"
                  onClick={() => onOpenMenu(card.catId)}
                  className="group w-full text-left border border-[#111111]/20 hover:border-[#111111] bg-white overflow-hidden card-mono-lift cursor-pointer"
                >
                  {visual && (
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#111111] border-b border-[#111111]/15">
                      <img
                        src={visual.src}
                        alt={visual.alt}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                    </div>
                  )}
                  <div className="p-4 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#111111]">
                        {card.title}
                      </h3>
                      <p className="text-xs font-mono-tabular text-[#555555] mt-0.5">
                        {card.subtitle}
                      </p>
                    </div>
                    <ArrowRight
                      className="h-4 w-4 text-[#111111] shrink-0 transition-transform duration-200 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              </ScrollReveal>
            );
          })}
        </div>
      </section>

      {/* Animated Single-Section Complete Menu */}
      <AnimatePresence initial={false}>
        {isMenuOpen && (
          <motion.section
            id="menu"
            key="animated-complete-menu"
            initial={{ opacity: 0, y: 36, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.99 }}
            transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16"
          >
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#111111]">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <ScriptFlourish label="Complete Kitchen Menu" />
                  <button
                    type="button"
                    onClick={onCloseMenu}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#555555] hover:text-[#111111] underline underline-offset-4 cursor-pointer"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                    <span>Hide Menu</span>
                  </button>
                </div>
                <h2 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#111111]">
                  All 8 Kitchens, One Menu
                </h2>
                <p className="mt-1.5 text-sm text-[#555555]">
                  Mon–Fri 12:00 PM – 11:30 PM · Sat–Sun 12:00 PM – 12:30 AM · Earn 1 loyalty point
                  per ₹100 spent
                </p>
              </div>

            {/* Live Search Bar */}
            <div className="relative w-full md:w-80">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#555555]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search chaap, paneer, noodles, naan..."
                aria-label="Search menu items"
                className="w-full border border-[#111111] bg-white pl-10 pr-9 py-2.5 text-sm text-[#111111] placeholder:text-[#777777] focus:outline-none focus:ring-2 focus:ring-[#111111]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#555555] hover:text-[#111111] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Sticky Category Headline Tabs (sticky on md+ only to respect mobile 15% sticky height cap) */}
        <div className="md:sticky md:top-16 z-20 bg-white/95 backdrop-blur-sm border-b border-[#111111]/15 py-3.5 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <TactileButton
              type="button"
              rippleTone="dark"
              onClick={() => handleSelectCategory('all')}
              className={`px-3.5 py-2 text-xs font-bold border whitespace-nowrap shrink-0 ${
                activeCategory === 'all'
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-[#111111] border-[#111111]/25 hover:border-[#111111]'
              }`}
            >
              All ({MENU_ITEMS.length})
            </TactileButton>

            {MENU_CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <TactileButton
                  key={cat.id}
                  type="button"
                  rippleTone="dark"
                  onClick={() => handleSelectCategory(cat.id)}
                  className={`px-3.5 py-2 text-xs font-semibold border whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-white text-[#111111] border-[#111111]/25 hover:border-[#111111] hover:bg-[#111111] hover:text-white'
                  }`}
                >
                  {cat.title}
                </TactileButton>
              );
            })}
          </div>
          {normalizedQuery && (
            <p className="mt-2 text-xs text-[#555555] font-mono-tabular">
              Showing {totalMatchCount} dish{totalMatchCount === 1 ? '' : 'es'} matching &ldquo;
              {searchQuery.trim()}&rdquo;
            </p>
          )}
        </div>

        {/* All 8 Categories Rendered inside One Dedicated Menu Section */}
        {filteredByCategory.length === 0 ? (
          <div className="my-14 border border-[#111111]/20 p-10 text-center space-y-3">
            <h3 className="font-display text-xl font-bold">No dishes matched your search</h3>
            <p className="text-sm text-[#555555]">
              Try searching for &ldquo;Chaap&rdquo;, &ldquo;Tikka&rdquo;, &ldquo;Noodles&rdquo;, or
              &ldquo;Naan&rdquo;.
            </p>
            <TactileButton
              type="button"
              onClick={() => setSearchQuery('')}
              className="bg-[#111111] text-white border border-[#111111] px-4 py-2 text-xs font-semibold hover:bg-white hover:text-[#111111]"
            >
              Reset Search
            </TactileButton>
          </div>
        ) : (
          <div className="space-y-16 pt-10">
            {filteredByCategory.map(({ category, items }, index) => {
              const catImage = CATEGORY_IMAGES[category.id];
              const breadItems =
                category.id === 'bread-rice'
                  ? items.filter((i) => i.subGroup === 'Breads (Per Piece)')
                  : [];
              const riceItems =
                category.id === 'bread-rice'
                  ? items.filter((i) => i.subGroup === 'Rice (Half / Full)')
                  : [];

              return (
                <div
                  key={category.id}
                  id={`cat-${category.id}`}
                  className="scroll-mt-36 space-y-6"
                >
                  <ScrollReveal variant="slide">
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#111111] pb-4">
                      <div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono-tabular text-xs font-semibold text-[#555555]">
                            0{index + 1}.
                          </span>
                          <ScriptFlourish label={category.scriptSubtitle} />
                        </div>
                        <h3 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight text-[#111111]">
                          {category.title}
                        </h3>
                        <p className="mt-1 text-sm text-[#555555]">{category.tagline}</p>
                      </div>
                      <span className="font-mono-tabular text-xs font-medium text-[#555555] shrink-0">
                        {items.length} item{items.length === 1 ? '' : 's'}
                      </span>
                    </div>
                  </ScrollReveal>

                  {catImage && !normalizedQuery && (
                    <ScrollReveal>
                      <MenuSpotlightImage src={catImage.src} alt={catImage.alt} />
                    </ScrollReveal>
                  )}

                  {category.id === 'bread-rice' ? (
                    <div className="space-y-8">
                      {breadItems.length > 0 && (
                        <div className="space-y-4">
                          <h4 className="font-display text-sm font-bold uppercase tracking-wider text-[#555555]">
                            Breads (Per Piece)
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {breadItems.map((item) => (
                              <MenuItemCard
                                key={item.id}
                                item={item}
                                isUnavailable={unavailableSet.has(item.id)}
                                cartItems={cartItems}
                                onAddToCart={onAddToCart}
                                onUpdateCartQty={onUpdateCartQty}
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      {riceItems.length > 0 && (
                        <div className="space-y-4">
                          <h4 className="font-display text-sm font-bold uppercase tracking-wider text-[#555555]">
                            Rice (Half / Full)
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {riceItems.map((item) => (
                              <MenuItemCard
                                key={item.id}
                                item={item}
                                isUnavailable={unavailableSet.has(item.id)}
                                cartItems={cartItems}
                                onAddToCart={onAddToCart}
                                onUpdateCartQty={onUpdateCartQty}
                              />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {items.map((item) => (
                        <MenuItemCard
                          key={item.id}
                          item={item}
                          isUnavailable={unavailableSet.has(item.id)}
                          cartItems={cartItems}
                          onAddToCart={onAddToCart}
                          onUpdateCartQty={onUpdateCartQty}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* Home Page Website QR Code ("Scan to Open & Order") Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 border-t border-[#111111]/15">
        <ScrollReveal>
          <WebsiteQRCard mode="public" initialTable={scannedTableNumber || ''} />
        </ScrollReveal>
      </section>
    </div>
  );
}
