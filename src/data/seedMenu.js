// Default menu seed (section 5) — 21 categories, 109 items, exact prices
// and spellings. Item names are stored in Title Case and displayed uppercase
// via CSS. `bestSeller` items are marked ★.
//
// Photos: the bundled /images/… paths come from data/defaultImages.js and are
// written into the SAME `image` field the admin editor already uses. Dishes
// with no photo keep image: '' and fall back to their category photo.

import { DEFAULT_CATEGORY_IMAGES, DEFAULT_MENU_IMAGES } from './defaultImages.js';

export const SEED_CATEGORIES = [
  { slug: 'fresh-pizza', name: 'Fresh Pizza', emoji: '🍕' },
  { slug: 'jambo-wheat-grill-sandwich', name: 'Jambo Wheat Grill Sandwich', emoji: '🥪' },
  { slug: 'wheat-jambo-burger', name: 'Wheat Jambo Burger', emoji: '🍔' },
  { slug: 'super-healthy-tacos', name: 'Super Healthy Tacos', emoji: '🌮' },
  { slug: 'wheat-subway-sandwich', name: 'Wheat Subway Sandwich', emoji: '🥖' },
  { slug: 'wrap', name: 'Wrap', emoji: '🌯' },
  { slug: 'healthy-pasta', name: 'Healthy Pasta', emoji: '🍝' },
  { slug: 'burrito-bowl', name: 'Burrito Bowl', emoji: '🥣' },
  { slug: 'healthy-chaat', name: 'Healthy Chaat', emoji: '🥗' },
  { slug: 'wheat-garlic-bread', name: 'Wheat Garlic Bread', emoji: '🥖' },
  { slug: 'open-toast', name: 'Open Toast', emoji: '🍞' },
  { slug: 'nachos', name: 'Nachos', emoji: '🧀' },
  { slug: 'healthy-momos', name: 'Healthy Momos', emoji: '🥟' },
  { slug: 'healthy-special', name: 'Healthy Special', emoji: '🥑' },
  { slug: 'jain-special', name: 'Jain Special', emoji: '🌿' },
  { slug: 'milk-shake', name: 'Milk Shake', emoji: '🥤' },
  { slug: 'mojito', name: 'Mojito', emoji: '🍹' },
  { slug: 'hot-and-cold', name: 'Hot & Cold', emoji: '☕' },
  { slug: 'dessert', name: 'Dessert', emoji: '🍨' },
  { slug: 'organic-cold-press-juice', name: 'Organic Cold Press Juice', emoji: '🍊' },
  { slug: 'fruit-salad', name: 'Fruit Salad', emoji: '🍓' },
];

// [slug, name, price, bestSeller?, jain?]
const RAW_ITEMS = [
  // Fresh Pizza — 10
  ['fresh-pizza', 'Cheese Pizza', 235, true],
  ['fresh-pizza', 'Farm Fresh Pizza', 240],
  ['fresh-pizza', 'Sweet Corn Pizza', 260],
  ['fresh-pizza', 'Paneer Loaded Pizza', 280],
  ['fresh-pizza', 'Chilli Garlic Pizza', 270],
  ['fresh-pizza', 'Veggie Paneer Pizza', 290],
  ['fresh-pizza', 'Paneer Tikka Pizza', 300],
  ['fresh-pizza', 'Onion Tomato', 260],
  ['fresh-pizza', 'Capsicum Pizza', 260],
  ['fresh-pizza', 'Healthy Special Pizza', 370],
  // Jambo Wheat Grill Sandwich — 11
  ['jambo-wheat-grill-sandwich', 'Potato Masala Sandwich', 105],
  ['jambo-wheat-grill-sandwich', 'Bombay Sandwich', 125],
  ['jambo-wheat-grill-sandwich', 'Veg Cheese Grill Sandwich', 130, true],
  ['jambo-wheat-grill-sandwich', 'Paneer Sandwich', 160],
  ['jambo-wheat-grill-sandwich', 'Veg Club Cheese Sandwich', 200],
  ['jambo-wheat-grill-sandwich', 'Corn Cheese Grill Sandwich', 190],
  ['jambo-wheat-grill-sandwich', 'Paneer Club Sandwich', 200],
  ['jambo-wheat-grill-sandwich', 'Paneer Peri Peri Sandwich', 250],
  ['jambo-wheat-grill-sandwich', 'Healthy Special Sandwich', 240],
  ['jambo-wheat-grill-sandwich', 'Thecha Sandwich', 190],
  ['jambo-wheat-grill-sandwich', 'Avocado Sandwich', 240],
  // Wheat Jambo Burger — 7
  ['wheat-jambo-burger', 'Veg Burger', 100],
  ['wheat-jambo-burger', 'Veg Cheese Burger', 110],
  ['wheat-jambo-burger', 'Fresh Paneer Burger', 130, true],
  ['wheat-jambo-burger', 'Italian Burger', 120],
  ['wheat-jambo-burger', 'Double Tikki Cheese Burger', 180],
  ['wheat-jambo-burger', 'Super Exotic Burger', 198],
  ['wheat-jambo-burger', 'Black Ragi Burger', 220],
  // Super Healthy Tacos — 2
  ['super-healthy-tacos', 'Paneer Tacos', 210],
  ['super-healthy-tacos', 'Mexican Tacos', 205],
  // Wheat Subway Sandwich — 6
  ['wheat-subway-sandwich', 'Farm Fresh Subway', 210],
  ['wheat-subway-sandwich', 'Paneer Subway', 240, true],
  ['wheat-subway-sandwich', 'Paneer Peri Peri Subway', 270],
  ['wheat-subway-sandwich', 'Paneer Tikka Subway', 290],
  ['wheat-subway-sandwich', 'Veg Tikki Subway', 230],
  ['wheat-subway-sandwich', 'Falafel Subway', 280],
  // Wrap — 3
  ['wrap', 'Farm Fresh Wrap', 155],
  ['wrap', 'Paneer Tikka Wrap', 290, true],
  ['wrap', 'Paneer Peri Peri Wrap', 270],
  // Healthy Pasta — 6
  ['healthy-pasta', 'Aglio Olio Pasta', 130],
  ['healthy-pasta', 'White Sauce Pasta', 185],
  ['healthy-pasta', 'Red Sauce Pasta', 195],
  ['healthy-pasta', 'Red Sauce Paneer Pasta', 205],
  ['healthy-pasta', 'Pink Sauce Pasta', 230],
  ['healthy-pasta', 'Pesto Pasta', 300],
  // Burrito Bowl — 5
  ['burrito-bowl', 'Burrito Bowl', 240],
  ['burrito-bowl', 'Mexican Salad Bowl', 260],
  ['burrito-bowl', 'High Protein Salad', 290],
  ['burrito-bowl', 'Quinoa Burrito Bowl', 320],
  ['burrito-bowl', 'Quinoa High Protein Bowl', 360],
  // Healthy Chaat — 2
  ['healthy-chaat', 'Mix Chaat', 190],
  ['healthy-chaat', 'Mix Sprout Chaat', 260],
  // Wheat Garlic Bread — 3
  ['wheat-garlic-bread', 'Cheese Garlic Bread', 90],
  ['wheat-garlic-bread', 'Cheese Chilli Garlic Bread', 100],
  ['wheat-garlic-bread', 'Veg Garlic Bread', 120],
  // Open Toast — 4
  ['open-toast', 'Avocado Toast', 210],
  ['open-toast', 'Avocado Paneer Toast', 250],
  ['open-toast', 'Avocado Veg Toast', 260],
  ['open-toast', 'Hummus Toast', 280],
  // Nachos — 2
  ['nachos', 'Veggie Nachos', 270],
  ['nachos', 'Cheese Nachos', 310],
  // Healthy Momos — 3
  ['healthy-momos', 'Veg Wheat Momos', 200],
  ['healthy-momos', 'Ragi Momos', 240],
  ['healthy-momos', 'Jhol Gravy Momos', 280],
  // Healthy Special — 2
  ['healthy-special', 'Veggie Quesadilla', 210],
  ['healthy-special', 'Paneer Quesadilla', 240],
  // Jain Special — 12 (all jain=true)
  ['jain-special', 'Jain Paneer Burger', 125, false, true],
  ['jain-special', 'Jain Paneer Subway', 260, false, true],
  ['jain-special', 'Jain Special Paneer Pizza', 330, false, true],
  ['jain-special', 'Jain Chana Chaat', 150, false, true],
  ['jain-special', 'Jain Peanut Chaat', 190, false, true],
  ['jain-special', 'Jain Mix Chaat', 210, false, true],
  ['jain-special', 'Jain Wrap', 175, false, true],
  ['jain-special', 'Jain Mix Sprout Chaat', 260, false, true],
  ['jain-special', 'Jain Chhole Bhature', 180, false, true],
  ['jain-special', 'Jain Veg Grill Sandwich', 130, false, true],
  ['jain-special', 'Jain Paneer Grill Sandwich', 160, false, true],
  ['jain-special', 'Jain Red Sauce Pasta', 205, false, true],
  // Milk Shake — 6
  ['milk-shake', 'Kit Kat Shake', 150],
  ['milk-shake', 'Chocolate Shake', 160],
  ['milk-shake', 'Oreo Shake', 150],
  ['milk-shake', 'Vanilla Shake', 140],
  ['milk-shake', 'Caramel Banana Shake', 190],
  ['milk-shake', 'Paan Shake', 200],
  // Mojito — 3
  ['mojito', 'Classic Mojito', 130],
  ['mojito', 'Blue Lagoon Mojito', 165],
  ['mojito', 'Pina Colada Mojito', 200],
  // Hot & Cold — 5
  ['hot-and-cold', 'Hot Coffee', 50],
  ['hot-and-cold', 'Chocolate Coffee', 60],
  ['hot-and-cold', 'Cold Coffee', 100],
  ['hot-and-cold', 'Special Chocolate Cold Coffee', 180],
  ['hot-and-cold', 'Kuka Cold Coffee', 140],
  // Dessert — 4
  ['dessert', 'Fruit Cream', 150],
  ['dessert', 'Fruit Cream With Ice Cream', 190],
  ['dessert', 'Vanilla Ice Cream', 60],
  ['dessert', 'Chocolate Ice Cream', 70],
  // Organic Cold Press Juice — 12
  ['organic-cold-press-juice', 'Mosambi Juice', 99],
  ['organic-cold-press-juice', 'Watermelon Juice', 99],
  ['organic-cold-press-juice', 'Pineapple Juice', 99],
  ['organic-cold-press-juice', 'Orange Juice', 99],
  ['organic-cold-press-juice', 'Ganga Jamuna Juice', 110],
  ['organic-cold-press-juice', 'Anar Juice', 150],
  ['organic-cold-press-juice', 'ABC Juice', 150],
  ['organic-cold-press-juice', 'Beetroot Juice', 99],
  ['organic-cold-press-juice', 'Beet Carrot Juice', 110],
  ['organic-cold-press-juice', 'Carrot Juice', 99],
  ['organic-cold-press-juice', 'Apple Juice', 150],
  ['organic-cold-press-juice', 'Mix Juice', 130],
  // Fruit Salad — 1
  ['fruit-salad', 'Mix Fruit Salad', 180],
];

// Stable ids so cart, orders and best-seller flags survive menu reloads.
function itemId(slug, name) {
  const base = `${slug}--${name}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return base;
}

export const SEED_ITEMS = RAW_ITEMS.map(([slug, name, price, bestSeller, jain]) => ({
  id: itemId(slug, name),
  categoryId: slug,
  name,
  price,
  available: true,
  bestSeller: Boolean(bestSeller),
  jain: Boolean(jain),
  // Bundled dish photo when we have one; otherwise empty → category photo.
  image: DEFAULT_MENU_IMAGES[itemId(slug, name)] || '',
}));

export const SEED_CATEGORIES_FULL = SEED_CATEGORIES.map((c, i) => ({
  id: c.slug,
  slug: c.slug,
  name: c.name,
  emoji: c.emoji,
  // Real food photo when bundled; otherwise the legacy generated tile.
  image: DEFAULT_CATEGORY_IMAGES[c.slug] || `/images/category-${c.slug}.jpg`,
  active: true,
  order: i,
}));

// Build the exact `menu/current` document shape.
export function buildSeedMenu() {
  return {
    categories: SEED_CATEGORIES_FULL,
    items: SEED_ITEMS,
    version: 1,
    updatedAt: null, // set by the server timestamp at seed time
  };
}
