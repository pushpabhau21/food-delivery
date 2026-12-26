// Home (`/`) — the storefront (section 4.3), in order:
// hero slider → green banner → kitchen carousel → info card → search/filter →
// sticky category chips → best sellers → menu sections → footer card.
// Plus the floating MENU button and the Browse Menu / Filter bottom sheets.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import HeroSlider from '../../components/HeroSlider.jsx';
import KitchenCarousel from '../../components/KitchenCarousel.jsx';
import InfoCard from '../../components/InfoCard.jsx';
import SearchBar from '../../components/SearchBar.jsx';
import FilterSheet, { activeFilterCount } from '../../components/FilterSheet.jsx';
import CategoryChips from '../../components/CategoryChips.jsx';
import BestSellerCard from '../../components/BestSellerCard.jsx';
import CategorySection from '../../components/CategorySection.jsx';
import BrowseMenuSheet from '../../components/BrowseMenuSheet.jsx';
import FooterCard from '../../components/FooterCard.jsx';
import ItemRow from '../../components/ItemRow.jsx';
import InstallAppButton from '../../components/InstallAppButton.jsx';
import { IconMenu } from '../../components/icons.jsx';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useMenu } from '../../context/MenuContext.jsx';
import { useAuth } from '../../auth/AuthProvider.jsx';

const EMPTY_FILTERS = { foodType: 'all', sort: 'recommended', maxPrice: null };

export default function Home() {
  const { settings } = useSettings();
  const { categories, items, itemById, categoryById } = useMenu();
  const { profile } = useAuth();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [browseOpen, setBrowseOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [activeChip, setActiveChip] = useState('all');
  const [params, setParams] = useSearchParams();

  const searchRef = useRef(null);
  const sectionEls = useRef(new Map());

  // Jain preference (users/{uid}.preferences.jain): Jain Special category and
  // Jain items are listed first.
  const jainFirst = Boolean(profile?.preferences?.jain);

  const visibleCategories = useMemo(() => {
    const list = [...categories];
    if (jainFirst) {
      list.sort((a, b) => Number(b.id === 'jain-special') - Number(a.id === 'jain-special'));
    }
    return list;
  }, [categories, jainFirst]);

  function itemsFor(categoryId) {
    let list = items.filter((i) => i.categoryId === categoryId);
    if (jainFirst) list = [...list].sort((a, b) => Number(Boolean(b.jain)) - Number(Boolean(a.jain)));
    return list;
  }

  // ---- Search + filters -------------------------------------------------
  const searching = search.trim().length > 0;
  const query = search.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    let list = items;
    if (filters.foodType === 'jain') list = list.filter((i) => i.jain);
    if (filters.maxPrice != null) list = list.filter((i) => i.price <= filters.maxPrice);
    if (filters.sort === 'price_asc') list = [...list].sort((a, b) => a.price - b.price);
    if (filters.sort === 'price_desc') list = [...list].sort((a, b) => b.price - a.price);
    return list;
  }, [items, filters]);

  const searchResults = useMemo(() => {
    if (!searching) return [];
    return filteredItems.filter((i) => {
      const cat = categoryById.get(i.categoryId);
      return i.name.toLowerCase().includes(query) || (cat?.name || '').toLowerCase().includes(query);
    });
  }, [searching, filteredItems, query, categoryById]);

  // Categories that still have items after filtering (used for sections).
  const shownCategories = useMemo(() => {
    if (filters.foodType === 'all' && filters.maxPrice == null && filters.sort === 'recommended') {
      return visibleCategories;
    }
    return visibleCategories.filter((c) => filteredItems.some((i) => i.categoryId === c.id));
  }, [visibleCategories, filteredItems, filters]);

  const bestSellers = useMemo(
    () => items.filter((i) => i.bestSeller && i.available !== false),
    [items]
  );

  const counts = useMemo(() => {
    const m = {};
    for (const c of categories) m[c.id] = items.filter((i) => i.categoryId === c.id).length;
    return m;
  }, [categories, items]);

  const maxMenuPrice = useMemo(() => items.reduce((m, i) => Math.max(m, i.price), 400), [items]);
  const filterCount = activeFilterCount(filters);

  // ?focus=1 from the header search button.
  useEffect(() => {
    if (params.get('focus') === '1') {
      searchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      searchRef.current?.focus({ preventScroll: true });
      params.delete('focus');
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  // ---- Scroll spy for the sticky chips ----------------------------------
  const onScrollSpy = useCallback(() => {
    if (searching) return;
    if (window.scrollY < 180) {
      setActiveChip('all');
      return;
    }
    let current = 'all';
    for (const [id, el] of sectionEls.current) {
      if (!el) continue;
      const top = el.getBoundingClientRect().top;
      if (top <= 140) current = id;
    }
    setActiveChip(current);
  }, [searching]);

  useEffect(() => {
    window.addEventListener('scroll', onScrollSpy, { passive: true });
    return () => window.removeEventListener('scroll', onScrollSpy);
  }, [onScrollSpy]);

  const scrollToCategory = useCallback((id) => {
    if (id === 'all') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = sectionEls.current.get(id);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  function pickFromSheet(catId) {
    setBrowseOpen(false);
    window.setTimeout(() => scrollToCategory(catId), 80);
  }

  return (
    <div className="mx-auto max-w-home px-4 pt-4 pb-48">
      {/* 1. Hero */}
      <HeroSlider onOrderNow={() => scrollToCategory(visibleCategories[0]?.id || 'all')} />
      <InstallAppButton />

      {/* 2. Green banner */}
      <section className="bg-deep text-white rounded-[30px] mt-5 px-6 py-8 sm:py-10 text-center shadow-card sm:h-[166px] flex flex-col items-center justify-center" aria-label="100% pure veg">
        <p className="text-[12px] sm:text-[14px] font-bold tracking-[0.3em] text-white/80 uppercase">
          {settings?.storefront?.greenBanner?.overline || 'DAILY HEALTHY KITCHEN'}
        </p>
        <p className="font-display font-extrabold text-[34px] sm:text-[48px] leading-tight mt-1.5">
          {settings?.storefront?.greenBanner?.headline || '100% PURE VEG'}
        </p>
        <p className="text-white/85 text-[16px] sm:text-[20px] mt-1">
          {settings?.storefront?.greenBanner?.subline || 'Fresh • Healthy • Tasty'}
        </p>
      </section>

      {/* 3. Kitchen carousel */}
      <div className="mt-8">
        <KitchenCarousel />
      </div>

      {/* 4. Info card */}
      <div className="mt-8">
        <InfoCard />
      </div>

      {/* 5. Search + filter */}
      <div className="mt-6" id="menu">
        <SearchBar
          ref={searchRef}
          value={search}
          onChange={setSearch}
          filterCount={filterCount}
          onFilterClick={() => setFilterOpen(true)}
        />
      </div>

      {/* 6. Sticky category chips */}
      {!searching && (
        <CategoryChips categories={shownCategories} activeId={activeChip} onPick={scrollToCategory} />
      )}

      {/* Search results mode */}
      {searching && (
        <div className="mt-4" aria-live="polite">
          {searchResults.length === 0 ? (
            <p className="text-center text-muted font-bold py-14">No dishes found.</p>
          ) : (
            <div className="space-y-5">
              {shownCategories.map((cat) => {
                const rows = searchResults.filter((i) => i.categoryId === cat.id);
                if (rows.length === 0) return null;
                return (
                  <section key={cat.id} className="bg-white rounded-[28px] shadow-card p-3.5">
                    <header className="bg-primary text-white px-5 py-5 rounded-[22px]">
                      <h2 className="font-display font-extrabold uppercase tracking-wide">{cat.name}</h2>
                    </header>
                    <ul>
                      {rows.map((item, i) => (
                        <ItemRow key={item.id} item={item} index={i + 1} />
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 7. Best sellers */}
      {!searching && bestSellers.length > 0 && (
        <section className="mt-8" aria-label="Best sellers">
          <div className="flex items-end justify-between gap-3 mb-3">
            <h2 className="font-display font-extrabold text-xl sm:text-2xl text-ink">🏆 Best Sellers</h2>
            <span className="text-muted text-sm font-semibold">Popular from the menu</span>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-none" tabIndex={0} role="region" aria-label="Best seller cards, scrollable">
            {bestSellers.map((item) => (
              <BestSellerCard key={item.id} item={item} category={categoryById.get(item.categoryId)} />
            ))}
          </div>
        </section>
      )}

      {/* 8. Menu sections */}
      {!searching && (
        <div className="mt-8 space-y-6">
          {shownCategories.map((cat) => (
            <CategorySection
              key={cat.id}
              category={cat}
              items={itemsFor(cat.id)}
              sectionRef={(el) => {
                if (el) sectionEls.current.set(cat.id, el);
                else sectionEls.current.delete(cat.id);
              }}
            />
          ))}
        </div>
      )}

      {/* 9. Footer */}
      <FooterCard />

      {/* Floating MENU button — fixed right edge, ~79% down the viewport (#1) */}
      {!searching && (
        <button
          type="button"
          onClick={() => setBrowseOpen(true)}
          style={{ top: '79%' }}
          className="fixed right-[22px] z-30 bg-white rounded-full w-[110px] h-[50px] flex items-center justify-center gap-2 shadow-pop font-extrabold text-sm tracking-wide text-deep hover:bg-mint transition-colors"
          aria-haspopup="dialog"
        >
          <IconMenu className="w-5 h-5" />
          MENU
        </button>
      )}

      <BrowseMenuSheet
        open={browseOpen}
        onClose={() => setBrowseOpen(false)}
        categories={shownCategories}
        counts={counts}
        onPick={pickFromSheet}
      />

      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        filters={filters}
        maxMenuPrice={maxMenuPrice}
        onApply={(f) => {
          setFilters(f);
          setFilterOpen(false);
        }}
      />
    </div>
  );
}
