// New-order alerts while the panel is open (section 7.3).
// A hook that wires services/notificationService.js to the live order list:
// Enable-alerts button (user gesture unlocks audio), repeating 6 s beep while
// unacknowledged orders exist, flashing page title, visible banner and a
// background-tab browser Notification.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getAlertPrefs,
  saveAlertPrefs,
  startBeeping,
  stopBeeping,
  flashTitle,
  resetTitle,
  notifyNewOrder,
} from '../services/notificationService.js';

/**
 * @param {Array} needsOrders live list of orders awaiting action
 *   (payment_submitted / placed), newest first.
 */
export function useOrderAlerts(needsOrders) {
  const [prefs, setPrefs] = useState(() => getAlertPrefs());
  const knownIdsRef = useRef(null); // null = first load (don't beep for history)
  const ackedRef = useRef(new Set());
  const [ackedTick, setAckedTick] = useState(0);

  const pendingCount = (needsOrders || []).filter((o) => !ackedRef.current.has(o.orderId)).length;

  // Detect NEW orders vs. the first snapshot.
  useEffect(() => {
    const list = needsOrders || [];
    if (knownIdsRef.current === null) {
      knownIdsRef.current = new Set(list.map((o) => o.orderId));
      return;
    }
    for (const o of list) {
      if (!knownIdsRef.current.has(o.orderId)) {
        knownIdsRef.current.add(o.orderId);
        if (prefs.browserNotificationsEnabled && document.hidden) notifyNewOrder(o);
      }
    }
    // Also drop ids that left the needs list (acknowledged elsewhere).
  }, [needsOrders, prefs.browserNotificationsEnabled]);

  // Beep + title while unacknowledged orders exist and sound is on + unlocked.
  useEffect(() => {
    const active = pendingCount > 0 && prefs.soundEnabled && prefs.unlocked;
    if (active) startBeeping();
    else stopBeeping();
    return stopBeeping;
  }, [pendingCount, prefs.soundEnabled, prefs.unlocked]);

  useEffect(() => {
    if (pendingCount > 0) flashTitle(pendingCount);
    else resetTitle();
    return resetTitle;
  }, [pendingCount, ackedTick]);

  const enable = useCallback(async () => {
    const next = { ...prefs, unlocked: true, soundEnabled: true };
    setPrefs(next);
    saveAlertPrefs(next);
    // Unlock audio with a direct user-gesture call.
    startBeeping();
    if (pendingCount === 0) stopBeeping();
    // Ask for notification permission (only allowed from a gesture).
    if ('Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        /* ignore */
      }
    }
  }, [prefs, pendingCount]);

  const silence = useCallback(() => {
    for (const o of needsOrders || []) ackedRef.current.add(o.orderId);
    setAckedTick((t) => t + 1);
    stopBeeping();
    resetTitle();
  }, [needsOrders]);

  const acknowledge = useCallback((orderId) => {
    ackedRef.current.add(orderId);
    setAckedTick((t) => t + 1);
  }, []);

  const setSound = useCallback((on) => {
    setPrefs((p) => {
      const next = { ...p, soundEnabled: on };
      saveAlertPrefs(next);
      return next;
    });
  }, []);

  return {
    prefs,
    unlocked: Boolean(prefs.unlocked),
    pendingCount,
    enable,
    silence,
    acknowledge,
    setSound,
  };
}
