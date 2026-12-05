import { describe, it, expect } from 'vitest';
import { SEED_CATEGORIES, SEED_ITEMS, buildSeedMenu } from '../../data/seedMenu.js';

// Expected per-category item counts from section 5 (in category order).
const EXPECTED_COUNTS = [10, 11, 7, 2, 6, 3, 6, 5, 2, 3, 4, 2, 3, 2, 12, 6, 3, 5, 4, 12, 1];

describe('seed menu', () => {
  it('has exactly 21 categories', () => {
    expect(SEED_CATEGORIES).toHaveLength(21);
  });

  it('has exactly 109 items with the right per-category counts', () => {
    expect(SEED_ITEMS).toHaveLength(109);
    const counts = SEED_CATEGORIES.map(
      (c) => SEED_ITEMS.filter((i) => i.categoryId === c.slug).length
    );
    expect(counts).toEqual(EXPECTED_COUNTS);
    expect(counts.reduce((a, b) => a + b, 0)).toBe(109);
  });

  it('every price is a positive integer', () => {
    for (const item of SEED_ITEMS) {
      expect(Number.isInteger(item.price)).toBe(true);
      expect(item.price).toBeGreaterThan(0);
    }
  });

  it('has exactly the five default best sellers', () => {
    const best = SEED_ITEMS.filter((i) => i.bestSeller).map((i) => i.name).sort();
    expect(best).toEqual(
      ['Cheese Pizza', 'Fresh Paneer Burger', 'Paneer Subway', 'Paneer Tikka Wrap', 'Veg Cheese Grill Sandwich'].sort()
    );
  });

  it('marks every Jain Special item as jain', () => {
    const jainCat = SEED_ITEMS.filter((i) => i.categoryId === 'jain-special');
    expect(jainCat).toHaveLength(12);
    for (const item of jainCat) expect(item.jain).toBe(true);
    // and no non-Jain-Special item is flagged
    const others = SEED_ITEMS.filter((i) => i.categoryId !== 'jain-special' && i.jain);
    expect(others).toHaveLength(0);
  });

  it('spells key items exactly as specified', () => {
    const names = SEED_ITEMS.map((i) => i.name);
    for (const n of ['Cheese Pizza', 'ABC Juice', 'Jain Chhole Bhature', 'Kuka Cold Coffee', 'Ganga Jamuna Juice']) {
      expect(names).toContain(n);
    }
    expect(names).not.toContain('Cheese pizza'); // stored Title Case, rendered uppercase by CSS
  });

  it('buildSeedMenu returns the menu/current document shape', () => {
    const m = buildSeedMenu();
    expect(m.categories).toHaveLength(21);
    expect(m.items).toHaveLength(109);
    expect(m.version).toBe(1);
    expect(m.categories[0]).toMatchObject({ id: 'fresh-pizza', emoji: '🍕', active: true, order: 0 });
  });
});
