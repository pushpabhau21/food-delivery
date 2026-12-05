// MenuContext — the whole menu (one Firestore document) with a local seed
// fallback so the storefront renders before the admin presses
// "Load default menu".

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { subscribeMenu } from '../services/menuService.js';
import { buildSeedMenu } from '../data/seedMenu.js';
import { useAuth } from '../auth/AuthProvider.jsx';

const MenuContext = createContext(null);

export function MenuProvider({ children }) {
  const { user, configured } = useAuth();
  const [remote, setRemote] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!configured || !user) {
      setRemote(null);
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    const unsub = subscribeMenu(
      (data) => {
        setRemote(data);
        setLoading(false);
      },
      () => {
        setRemote(null);
        setLoading(false);
      }
    );
    return unsub;
  }, [user, configured]);

  const value = useMemo(() => {
    const fallback = buildSeedMenu();
    const menu = remote || fallback;
    // Fast lookups used by the cart and item rows.
    const itemById = new Map(menu.items.map((i) => [i.id, i]));
    const categoryById = new Map(menu.categories.map((c) => [c.id, c]));
    return {
      menu,
      items: menu.items,
      categories: menu.categories,
      itemById,
      categoryById,
      source: remote ? 'remote' : 'fallback',
      loading,
    };
  }, [remote, loading]);

  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
}

export function useMenu() {
  const ctx = useContext(MenuContext);
  if (!ctx) throw new Error('useMenu must be used inside <MenuProvider>');
  return ctx;
}
