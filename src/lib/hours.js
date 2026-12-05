// Opening-hours logic — ALWAYS computed in the store timezone (Asia/Kolkata),
// never in the device timezone. Pure functions, unit-tested.

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

// Current wall-clock parts in the store timezone.
export function kolkataParts(date = new Date(), timeZone = 'Asia/Kolkata') {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(date);
  const map = {};
  for (const p of parts) if (p.type !== 'literal') map[p.type] = p.value;
  const weekday = (map.weekday || '').toLowerCase().slice(0, 3);
  // en-GB can return hour "24" for midnight in some engines; normalise.
  const hour = Number(map.hour) % 24;
  const minute = Number(map.minute);
  return {
    day: DAY_KEYS.includes(weekday) ? weekday : dayKeyFromDate(date, timeZone),
    minutes: hour * 60 + minute,
    hour,
    minute,
  };
}

// Fallback weekday key using the locale string (keeps tests deterministic).
function dayKeyFromDate(date, timeZone) {
  const wd = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' }).format(date);
  return wd.toLowerCase().slice(0, 3);
}

// "11:00" → 660 minutes past midnight. Invalid input → null.
export function parseHHMM(hhmm) {
  if (typeof hhmm !== 'string') return null;
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

// Is the store open right now?
// - override: "forceOpen" / "forceClosed" win over the schedule.
// - close < open means the session runs past midnight (e.g. 18:00 → 02:00).
export function isOpenNow(settings, now = new Date()) {
  const state = openState(settings, now);
  return state.open;
}

// Full state: { open, reason } — reason is null when open, otherwise a hint.
export function openState(settings, now = new Date()) {
  const hours = settings?.hours;
  if (!hours) return { open: false, reason: null };

  if (hours.override === 'forceOpen') return { open: true, reason: null };
  if (hours.override === 'forceClosed') return { open: false, reason: hours.closedMessage || "We're closed right now." };

  const tz = hours.timezone || 'Asia/Kolkata';
  const { day, minutes } = kolkataParts(now, tz);
  const today = hours.days?.[day];
  const yesterday = hours.days?.[prevDay(day)];

  // Open if today's session started and (same-day close not yet reached).
  if (today && !today.closed) {
    const o = parseHHMM(today.open);
    const c = parseHHMM(today.close);
    if (o != null && c != null) {
      if (c > o && minutes >= o && minutes < c) return { open: true, reason: null };
      // Past-midnight close: session ends tomorrow, so a plain close > open
      // already covered; when close < open, today's session runs into tomorrow.
      if (c < o && minutes >= o) return { open: true, reason: null };
    }
  }
  // Yesterday's past-midnight session may still be running (close < open).
  if (yesterday && !yesterday.closed) {
    const o = parseHHMM(yesterday.open);
    const c = parseHHMM(yesterday.close);
    if (o != null && c != null && c < o && minutes < c) return { open: true, reason: null };
  }
  return { open: false, reason: hours.closedMessage || "We're closed right now." };
}

// Next time the store opens, as a Date (searches up to 8 days ahead).
// Used for the closed-pill "Opens at 11:00 AM" and the disabled-cart message.
export function nextOpenDate(settings, now = new Date()) {
  const hours = settings?.hours;
  if (!hours) return null;
  if (hours.override === 'forceOpen') return now;
  if (hours.override === 'forceClosed') return null;

  const tz = hours.timezone || 'Asia/Kolkata';
  // Start scanning at the next minute boundary in store time.
  for (let addDays = 0; addDays <= 8; addDays++) {
    const base = new Date(now.getTime() + addDays * 86400000);
    const { day, minutes } = kolkataParts(base, tz);
    const sched = hours.days?.[day];
    if (!sched || sched.closed) continue;
    const o = parseHHMM(sched.open);
    if (o == null) continue;
    if (addDays === 0 && minutes >= o) {
      // Already opened today — only relevant if a past-midnight session ends
      // later today and the next open is tomorrow; handled by later iterations.
      if (isOpenNow(settings, now)) return now;
      continue;
    }
    return minutesToDate(base, o, tz, now);
  }
  return null;
}

// Human "11:00 AM" for a store-time minute-of-day.
export function formatMinutes(mins) {
  const m = ((mins % 1440) + 1440) % 1440;
  let h = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, '0');
  const ampm = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return `${h}:${mm} ${ampm}`;
}

// Short label for the info card, e.g. "11:00 AM – 11:00 PM".
export function hoursLabel(settings) {
  const days = settings?.hours?.days || {};
  const first = days.mon || days.tue || Object.values(days)[0];
  if (!first) return '';
  const o = parseHHMM(first.open);
  const c = parseHHMM(first.close);
  if (o == null || c == null) return '';
  return `${formatMinutes(o)} – ${formatMinutes(c)}`;
}

// Find the date (in store tz) whose open minute is `openMinutes`, as a real Date.
function minutesToDate(dayDate, openMinutes, timeZone, now) {
  // Walk minute-by-minute is too slow; construct via noon anchor + offset.
  // Take the day's 00:00 in store tz by subtracting the day's current minutes.
  const { minutes } = kolkataParts(dayDate, timeZone);
  const midnight = new Date(dayDate.getTime() - minutes * 60000);
  const target = new Date(midnight.getTime() + openMinutes * 60000);
  // Guard: if that lands in the past (clock skew), push to tomorrow's scan.
  return target > now ? target : new Date(target.getTime() + 86400000);
}

function prevDay(day) {
  const i = DAY_KEYS.indexOf(day);
  return DAY_KEYS[(i + 6) % 7];
}
