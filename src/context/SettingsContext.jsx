// SettingsContext — loads settings/store once per session (live via
// onSnapshot so admin changes reach customers immediately).
// While the document is missing (fresh project, before "Load default menu")
// we fall back to the local seed defaults so the UI still renders.

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { subscribeSettings } from '../services/settingsService.js';
import { buildSeedSettings } from '../data/seedSettings.js';
import { useAuth } from '../auth/AuthProvider.jsx';

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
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
    const unsub = subscribeSettings(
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
    const fallback = buildSeedSettings();
    return {
      settings: remote || fallback,
      // "remote" = live Firestore doc; "fallback" = local seed defaults.
      source: remote ? 'remote' : 'fallback',
      loading,
    };
  }, [remote, loading]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}
