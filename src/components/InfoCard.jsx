// InfoCard — white card with logo, OPEN NOW / CLOSED pill, address, hours,
// tag pills and "Get directions" (section 4.3.4).

import { useMemo } from 'react';
import Logo from './Logo.jsx';
import { IconClock, IconPin, IconNav } from './icons.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { openState, nextOpenDate, hoursLabel, formatMinutes, kolkataParts, parseHHMM } from '../lib/hours.js';

export default function InfoCard() {
  const { settings } = useSettings();
  const hours = settings?.hours;

  const now = useMemo(() => new Date(), []);
  const state = openState(settings, now);
  const next = state.open ? null : nextOpenDate(settings, now);
  const label = hoursLabel(settings);

  // "Opens at 11:00 AM" — real next opening time in store timezone.
  let closedText = 'CLOSED';
  if (!state.open) {
    if (next) {
      const parts = kolkataParts(next, hours?.timezone || 'Asia/Kolkata');
      closedText = `CLOSED · Opens at ${formatMinutes(parts.minutes)}`;
    } else {
      closedText = 'CLOSED';
    }
  }

  const address = settings?.business?.address || '';
  const mapsUrl =
    settings?.contact?.mapsUrl ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

  const tags = settings?.contactTags || ['Pure Veg', 'Jain Available'];
  const paymentTag =
    settings?.payments?.codEnabled && settings?.payments?.prepaidEnabled
      ? 'UPI & COD'
      : settings?.payments?.codEnabled
        ? 'Cash on Delivery'
        : 'UPI Only';

  return (
    <section className="bg-white rounded-[22px] shadow-card p-[22px]" aria-label="Restaurant information">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Logo size={34} />
          <div className="min-w-0">
            <p className="font-display font-extrabold text-[15px] sm:text-[20px] uppercase text-deep truncate">
              {settings?.business?.name || 'Daily Healthy Kitchen'}
            </p>
            <p className="text-muted text-xs mt-0.5">🌿 100% Pure Vegetarian · Fresh • Healthy • Tasty</p>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 sm:px-3.5 py-1.5 text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wide ${
            state.open ? 'bg-mint text-primary' : 'bg-hairline text-red-600'
          }`}
        >
          {state.open ? 'Open now' : closedText}
        </span>
      </div>

      <div className="mt-4 grid sm:grid-cols-2 gap-2 text-sm text-ink font-medium">
        <p className="flex items-center gap-2">
          <IconClock className="w-4 h-4 text-primary shrink-0" />
          {label}
        </p>
        <p className="flex items-center gap-2">
          <IconPin className="w-4 h-4 text-primary shrink-0" />
          {settings?.business?.shortLocation || 'Vardhaman Nagar, Malegaon'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-4">
        {tags.map((t) => (
          <span key={t} className="rounded-full border border-hairline bg-cream px-3 py-1.5 text-[11px] font-bold text-muted">
            {t}
          </span>
        ))}
        <span className="rounded-full border border-hairline bg-cream px-3 py-1.5 text-[11px] font-bold text-muted">{paymentTag}</span>
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-primary font-bold text-sm min-h-[44px] ml-auto hover:underline whitespace-nowrap"
        >
          <IconNav className="w-4 h-4" /> Get directions
        </a>
      </div>
    </section>
  );
}
