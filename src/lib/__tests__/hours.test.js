import { describe, it, expect } from 'vitest';
import { isOpenNow, openState, nextOpenDate, formatMinutes, hoursLabel, parseHHMM, kolkataParts } from '../hours.js';

// Schedule: 11:00 – 23:00 every day (the DHK default).
function settings(overrides = {}) {
  const days = {};
  for (const d of ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']) {
    days[d] = { open: '11:00', close: '23:00', closed: false };
  }
  return {
    hours: {
      timezone: 'Asia/Kolkata',
      days,
      override: 'auto',
      closedMessage: "We're closed right now.",
      ...overrides,
    },
  };
}

describe('parseHHMM', () => {
  it('parses valid times', () => {
    expect(parseHHMM('11:00')).toBe(660);
    expect(parseHHMM('23:00')).toBe(1380);
    expect(parseHHMM('00:30')).toBe(30);
  });
  it('rejects invalid input', () => {
    expect(parseHHMM('24:00')).toBeNull();
    expect(parseHHMM('11:60')).toBeNull();
    expect(parseHHMM('')).toBeNull();
    expect(parseHHMM(null)).toBeNull();
  });
});

describe('isOpenNow — normal schedule', () => {
  // 2026-06-15 is a Monday.
  it('open mid-day IST', () => {
    expect(isOpenNow(settings(), new Date('2026-06-15T12:00:00+05:30'))).toBe(true);
  });
  it('closed before opening', () => {
    expect(isOpenNow(settings(), new Date('2026-06-15T10:59:00+05:30'))).toBe(false);
  });
  it('closed after closing', () => {
    expect(isOpenNow(settings(), new Date('2026-06-15T23:00:00+05:30'))).toBe(false);
  });
  it('open at exactly opening time, closed at exactly closing time', () => {
    expect(isOpenNow(settings(), new Date('2026-06-15T11:00:00+05:30'))).toBe(true);
    expect(isOpenNow(settings(), new Date('2026-06-15T23:00:00+05:30'))).toBe(false);
  });
});

describe('isOpenNow — closed day', () => {
  it('respects a per-day closed flag', () => {
    const s = settings();
    s.hours.days.tue = { open: '11:00', close: '23:00', closed: true };
    expect(isOpenNow(s, new Date('2026-06-16T12:00:00+05:30'))).toBe(false); // Tuesday
    expect(isOpenNow(s, new Date('2026-06-15T12:00:00+05:30'))).toBe(true); // Monday
  });
});

describe('isOpenNow — past-midnight closing', () => {
  const s = settings({
    days: Object.fromEntries(
      ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => [d, { open: '18:00', close: '02:00', closed: false }])
    ),
  });

  it('open in the evening', () => {
    expect(isOpenNow(s, new Date('2026-06-15T20:00:00+05:30'))).toBe(true);
  });
  it('still open just before 2 AM next day', () => {
    expect(isOpenNow(s, new Date('2026-06-16T01:59:00+05:30'))).toBe(true);
  });
  it('closed after 2 AM', () => {
    expect(isOpenNow(s, new Date('2026-06-16T02:01:00+05:30'))).toBe(false);
  });
  it('closed in the afternoon', () => {
    expect(isOpenNow(s, new Date('2026-06-15T15:00:00+05:30'))).toBe(false);
  });
});

describe('isOpenNow — manual override', () => {
  it('forceOpen wins over a closed day', () => {
    const s = settings({ override: 'forceOpen' });
    s.hours.days.mon = { open: '11:00', close: '23:00', closed: true };
    expect(isOpenNow(s, new Date('2026-06-15T03:00:00+05:30'))).toBe(true);
  });
  it('forceClosed wins over an open schedule', () => {
    const s = settings({ override: 'forceClosed' });
    expect(isOpenNow(s, new Date('2026-06-15T12:00:00+05:30'))).toBe(false);
    expect(openState(s, new Date('2026-06-15T12:00:00+05:30')).reason).toBe("We're closed right now.");
  });
});

describe('Asia/Kolkata timezone handling', () => {
  it('ignores the device timezone: 10:30 UTC = 16:00 IST (open)', () => {
    // 10:30 UTC on Monday — well before 11:00 IST would be closed, but IST is 16:00.
    expect(isOpenNow(settings(), new Date('2026-06-15T10:30:00Z'))).toBe(true);
  });
  it('17:30 UTC = 23:00 IST next-day boundary → closed', () => {
    expect(isOpenNow(settings(), new Date('2026-06-15T17:30:00Z'))).toBe(false);
  });
  it('reports store-time parts', () => {
    const p = kolkataParts(new Date('2026-06-15T10:30:00Z'), 'Asia/Kolkata');
    expect(p.day).toBe('mon');
    expect(p.hour).toBe(16);
    expect(p.minute).toBe(0);
  });
});

describe('nextOpenDate', () => {
  it('returns today’s opening when closed early in the day', () => {
    const d = nextOpenDate(settings(), new Date('2026-06-15T07:00:00+05:30'));
    expect(d).not.toBeNull();
    expect(d.getTime()).toBe(new Date('2026-06-15T11:00:00+05:30').getTime());
  });
  it('returns tomorrow when closed for the day', () => {
    const d = nextOpenDate(settings(), new Date('2026-06-15T23:30:00+05:30'));
    expect(d).not.toBeNull();
    expect(d.getTime()).toBe(new Date('2026-06-16T11:00:00+05:30').getTime());
  });
  it('skips a closed day', () => {
    const s = settings();
    s.hours.days.tue = { open: '11:00', close: '23:00', closed: true };
    const d = nextOpenDate(s, new Date('2026-06-16T23:30:00+05:30')); // Tuesday night
    expect(d).not.toBeNull();
    expect(d.getTime()).toBe(new Date('2026-06-17T11:00:00+05:30').getTime()); // Wednesday
  });
});

describe('labels', () => {
  it('formats minutes', () => {
    expect(formatMinutes(660)).toBe('11:00 am');
    expect(formatMinutes(1380)).toBe('11:00 pm');
    expect(formatMinutes(0)).toBe('12:00 am');
  });
  it('builds the info-card hours label', () => {
    expect(hoursLabel(settings())).toBe('11:00 am – 11:00 pm');
  });
});
