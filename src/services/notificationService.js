// notificationService — NEW-ORDER ALERTS while the admin panel is open (7.3).
// Today: Web Audio beep + flashing title + browser Notification (no audio file,
// no push service — both would need Blaze). After the Blaze upgrade this module
// is replaced by Cloud Functions + FCM push and the WhatsApp Business API
// (see docs/BLAZE_UPGRADE.md).

import { LS_KEYS } from '../config/constants.js';

// Per-device preference, remembered in localStorage (try/catch everywhere).
export function getAlertPrefs() {
  try {
    const raw = localStorage.getItem(LS_KEYS.alerts);
    if (raw) return JSON.parse(raw);
  } catch {
    /* ignore */
  }
  return { soundEnabled: true, browserNotificationsEnabled: true, unlocked: false };
}

export function saveAlertPrefs(prefs) {
  try {
    localStorage.setItem(LS_KEYS.alerts, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------------------
// Web Audio beep — browsers block audio until a user gesture, so the admin
// must press "Enable alerts" once (the `unlocked` flag).
// ---------------------------------------------------------------------------
let audioCtx = null;
let beepTimer = null;

function ensureContext() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function beepOnce() {
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    /* ignore */
  }
}

/** Start/refresh the repeating beep (every 6 s while unacknowledged orders exist). */
export function startBeeping() {
  stopBeeping();
  beepOnce();
  beepTimer = window.setInterval(beepOnce, 6000);
}

export function stopBeeping() {
  if (beepTimer) {
    window.clearInterval(beepTimer);
    beepTimer = null;
  }
}

/** Flash "(N) New order!" in the page title until acknowledged. */
export function flashTitle(count) {
  window.__dhkBaseTitle = window.__dhkBaseTitle || document.title;
  document.title = count > 0 ? `(${count}) New order!` : window.__dhkBaseTitle;
}

export function resetTitle() {
  if (window.__dhkBaseTitle) document.title = window.__dhkBaseTitle;
}

/** Ask for browser notification permission (only after a user gesture). */
export async function requestNotificationPermission() {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') return false;
  try {
    const res = await Notification.requestPermission();
    return res === 'granted';
  } catch {
    return false;
  }
}

/** Show a background-tab notification for a new order. */
export function notifyNewOrder(order) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const n = new Notification('New order!', {
      body: `${order?.orderId || ''} · ₹${Math.round(order?.pricing?.total || 0)} · ${order?.customer?.name || ''}`,
      tag: order?.orderId || 'dhk-new-order',
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    /* ignore */
  }
}
