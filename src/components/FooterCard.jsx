// FooterCard — deep-green contact footer (section 4.3.9) plus the small
// admin-editable footer note underneath.

import Logo from './Logo.jsx';
import { IconClock, IconPin, IconWhatsApp, IconInstagram } from './icons.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { hoursLabel } from '../lib/hours.js';
import { buildWhatsAppLink } from '../lib/whatsapp.js';

export default function FooterCard() {
  const { settings } = useSettings();
  const b = settings?.business || {};
  const c = settings?.contact || {};

  // Default note is derived from the enabled payment modes unless the admin
  // typed a custom one (section 4.3.9).
  const autoNote =
    settings?.payments?.codEnabled && settings?.payments?.prepaidEnabled
      ? 'Prepaid & Cash on Delivery available · © Daily Healthy Kitchen'
      : 'Prepaid orders only · No automatic payment verification is claimed · © Daily Healthy Kitchen';
  const note = (settings?.storefront?.footerNote || '').trim() || autoNote;

  const waLink = buildWhatsAppLink(c.whatsappNumber, 'Hello Daily Healthy Kitchen!');
  const igUrl = c.instagramUrl || '#';
  const mapsUrl =
    c.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.address || 'Daily Healthy Kitchen Malegaon')}`;

  return (
    <footer className="mt-8">
      <div className="bg-deep text-white rounded-[28px] p-6 shadow-card">
        <div className="flex items-center gap-3">
          <span className="w-12 h-12 rounded-2xl bg-white grid place-items-center overflow-hidden shrink-0">
            <Logo size={48} className="!w-full !h-full" />
          </span>
          <span className="min-w-0">
            <p className="font-display font-extrabold uppercase text-[20px] sm:text-[24px] leading-tight">
              {b.name || 'Daily Healthy Kitchen'}
            </p>
            <p className="text-white/85 text-sm">100% Pure Vegetarian · Fresh • Healthy • Tasty</p>
          </span>
        </div>

        <p className="flex items-start gap-2 text-white/90 text-sm mt-5">
          <IconPin className="w-4 h-4 shrink-0" />
          <span>{b.address}</span>
        </p>
        <p className="flex items-center gap-2 text-white/90 text-sm mt-2">
          <IconClock className="w-4 h-4 shrink-0" />
          {hoursLabel(settings)}
        </p>

        <div className="flex flex-wrap gap-3 mt-6">
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-[14px] bg-white text-deep font-extrabold text-xs uppercase tracking-wide px-5 h-11 hover:bg-mint transition-colors"
          >
            <IconWhatsApp className="w-4 h-4 text-primary" /> Contact on WhatsApp
          </a>
          <a
            href={igUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-[14px] border border-white/30 text-white font-extrabold text-xs uppercase tracking-wide px-5 h-11 hover:bg-white/10 transition-colors"
          >
            <IconInstagram className="w-4 h-4" /> Follow on Instagram
          </a>
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-[14px] border border-white/30 text-white font-extrabold text-xs uppercase tracking-wide px-5 h-11 hover:bg-white/10 transition-colors"
          >
            Directions
          </a>
        </div>
      </div>

      <p className="text-center text-muted text-xs px-4 py-5">{note}</p>
    </footer>
  );
}
