// Settings (owner only, section 7.5) — grouped sections, each with its own
// Save button and success toast; every field validated.

import { useEffect, useState } from 'react';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useToast } from '../../components/Toast.jsx';
import { saveSettings } from '../../services/settingsService.js';
import { validateHttpsUrl, validateImageSource, validateIntRange, validatePhone, normalizePhone } from '../../lib/validators.js';
import { isOpenNow } from '../../lib/hours.js';
import { logAdminAction } from '../../services/adminService.js';
import { useAdmin } from '../../admin/AdminGuard.jsx';

const DAY_LABELS = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

export default function Settings() {
  const { settings } = useSettings();
  const { admin } = useAdmin();
  const { show } = useToast();
  const [form, setForm] = useState(null);
  const [section, setSection] = useState(null); // which section is saving
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (settings && !form) setForm(JSON.parse(JSON.stringify(settings)));
  }, [settings, form]);

  if (!form) return <p className="text-muted font-bold">Loading settings…</p>;

  const openNow = isOpenNow(form, new Date());

  function set(path, value) {
    setForm((f) => {
      const next = JSON.parse(JSON.stringify(f));
      const keys = path.split('.');
      let obj = next;
      for (let i = 0; i < keys.length - 1; i++) obj = obj[keys[i]];
      obj[keys[keys.length - 1]] = value;
      return next;
    });
  }

  async function save(sectionName, payload, validate) {
    setSection(sectionName);
    try {
      if (validate) {
        const errs = validate();
        setErrors(errs);
        if (Object.keys(errs).length > 0) {
          show('Please fix the highlighted fields.', 'error');
          return;
        }
      }
      await saveSettings(payload);
      await logAdminAction({ adminUid: admin.uid, action: `settings:${sectionName}` });
      show('Settings saved.', 'success');
    } catch (err) {
      show(err?.message || 'Could not save settings.', 'error');
    } finally {
      setSection(null);
    }
  }

  return (
    <div className="max-w-4xl">
      <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-ink">Settings</h1>
      <p className="text-muted text-sm mt-1">
        Currently:{' '}
        <span className={`font-extrabold ${openNow ? 'text-primary' : 'text-red-600'}`}>
          {openNow ? 'OPEN' : 'CLOSED'}
        </span>
      </p>

      {/* ---- Business & contact ---- */}
      <Card title="Business & contact">
        <Grid>
          <Field label="Business name" value={form.business.name} onChange={(v) => set('business.name', v)} error={errors.name} />
          <Field label="Tagline" value={form.business.tagline} onChange={(v) => set('business.tagline', v)} />
          <Field label="Sub-tagline" value={form.business.subTagline} onChange={(v) => set('business.subTagline', v)} />
          <Field label="Hero subtitle" value={form.business.heroSubtitle} onChange={(v) => set('business.heroSubtitle', v)} />
          <Field label="Short location" value={form.business.shortLocation} onChange={(v) => set('business.shortLocation', v)} />
          <Field label="GSTIN (optional)" value={form.business.gstin} onChange={(v) => set('business.gstin', v)} />
          <Field label="WhatsApp number (10 digits)" value={form.contact.whatsappNumber} onChange={(v) => set('contact.whatsappNumber', v)} error={errors.whatsapp} />
          <Field label="Instagram URL" value={form.contact.instagramUrl} onChange={(v) => set('contact.instagramUrl', v)} error={errors.instagram} />
          <Field label="Google Maps URL" value={form.contact.mapsUrl} onChange={(v) => set('contact.mapsUrl', v)} error={errors.maps} />
          <div className="sm:col-span-2">
            <Field label="Full address" value={form.business.address} onChange={(v) => set('business.address', v)} textarea />
          </div>
        </Grid>
        <SaveBtn
          busy={section === 'business'}
          onClick={() =>
            save(
              'business',
              { business: form.business, contact: form.contact },
              () => {
                const errs = {};
                if (!form.business.name.trim()) errs.name = 'Name is required.';
                const wa = form.contact.whatsappNumber;
                if (wa && wa !== 'YOUR_WHATSAPP_NUMBER' && validatePhone(normalizePhone(wa))) errs.whatsapp = 'Enter a valid 10-digit number.';
                const ig = validateHttpsUrl(form.contact.instagramUrl);
                if (ig) errs.instagram = ig;
                const mp = validateHttpsUrl(form.contact.mapsUrl);
                if (mp) errs.maps = mp;
                return errs;
              }
            )
          }
        />
      </Card>

      {/* ---- Opening hours ---- */}
      <Card title="Opening hours">
        <div className="space-y-3">
          {Object.keys(DAY_LABELS).map((day) => {
            const d = form.hours.days[day] || { open: '11:00', close: '23:00', closed: false };
            return (
              <div key={day} className="flex flex-wrap items-center gap-3">
                <span className="w-24 text-sm font-bold text-ink">{DAY_LABELS[day]}</span>
                <label className="flex items-center gap-1.5 text-xs font-bold text-muted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!d.closed}
                    onChange={(e) => set(`hours.days.${day}.closed`, !e.target.checked)}
                    className="w-5 h-5 accent-primary"
                  />
                  Open
                </label>
                <input
                  type="time"
                  value={d.open}
                  disabled={d.closed}
                  onChange={(e) => set(`hours.days.${day}.open`, e.target.value)}
                  aria-label={`${DAY_LABELS[day]} opening time`}
                  className="min-h-[42px] rounded-xl border border-hairline bg-cream px-3 text-sm font-semibold disabled:opacity-50"
                />
                <span className="text-muted text-sm">–</span>
                <input
                  type="time"
                  value={d.close}
                  disabled={d.closed}
                  onChange={(e) => set(`hours.days.${day}.close`, e.target.value)}
                  aria-label={`${DAY_LABELS[day]} closing time`}
                  className="min-h-[42px] rounded-xl border border-hairline bg-cream px-3 text-sm font-semibold disabled:opacity-50"
                />
              </div>
            );
          })}
        </div>
        <Grid className="mt-5">
          <Field label="ETA text" value={form.eta} onChange={(v) => set('eta', v)} />
          <Field label="Closed message" value={form.hours.closedMessage} onChange={(v) => set('hours.closedMessage', v)} />
          <div>
            <label className="block text-xs font-bold text-muted mb-1.5">Manual override</label>
            <select
              value={form.hours.override}
              onChange={(e) => set('hours.override', e.target.value)}
              className="w-full min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="auto">Auto (follow the schedule)</option>
              <option value="forceOpen">Force open</option>
              <option value="forceClosed">Force closed</option>
            </select>
          </div>
        </Grid>
        <SaveBtn
          busy={section === 'hours'}
          onClick={() => save('hours', { hours: form.hours, eta: form.eta })}
        />
      </Card>

      {/* ---- Charges ---- */}
      <Card title="Charges">
        <Grid>
          <Field
            label={`${form.gstLabel} (%)`}
            type="number"
            value={form.gstPercent}
            onChange={(v) => set('gstPercent', v)}
            error={errors.gst}
          />
          <Field label="GST label" value={form.gstLabel} onChange={(v) => set('gstLabel', v)} />
          <div>
            <label className="block text-xs font-bold text-muted mb-1.5">Packaging mode</label>
            <select
              value={form.packaging.mode}
              onChange={(e) => set('packaging.mode', e.target.value)}
              className="w-full min-h-[46px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="perOrder">Per order (fixed)</option>
              <option value="perItem">Per item (× quantity)</option>
            </select>
          </div>
          <Field label="Packaging amount (₹)" type="number" value={form.packaging.amount} onChange={(v) => set('packaging.amount', v)} error={errors.pack} />
          <Field label="Delivery base fee (₹)" type="number" value={form.delivery.baseFee} onChange={(v) => set('delivery.baseFee', v)} error={errors.baseFee} />
          <Field
            label="Free delivery above (₹, blank = never)"
            type="number"
            value={form.delivery.freeAbove ?? ''}
            onChange={(v) => set('delivery.freeAbove', v === '' ? null : Number(v))}
          />
          <Field label="Minimum order (₹)" type="number" value={form.delivery.minOrder} onChange={(v) => set('delivery.minOrder', v)} />
        </Grid>
        <SaveBtn
          busy={section === 'charges'}
          onClick={() =>
            save(
              'charges',
              { gstPercent: Number(form.gstPercent), gstLabel: form.gstLabel, packaging: { mode: form.packaging.mode, amount: Number(form.packaging.amount) || 0 }, delivery: { ...form.delivery, baseFee: Number(form.delivery.baseFee) || 0, minOrder: Number(form.delivery.minOrder) || 0 } },
              () => {
                const errs = {};
                const g = validateIntRange(String(form.gstPercent), 0, 100, 'GST');
                if (g) errs.gst = g;
                const p = validateIntRange(String(form.packaging.amount), 0, 1000, 'Packaging');
                if (p) errs.pack = p;
                const b = validateIntRange(String(form.delivery.baseFee), 0, 1000, 'Delivery fee');
                if (b) errs.baseFee = b;
                return errs;
              }
            )
          }
        />
      </Card>

      {/* ---- Delivery areas ---- */}
      <Card title="Delivery areas">
        <p className="text-muted text-xs font-semibold mb-3">Leave empty to deliver to every pincode.</p>
        <div className="space-y-2">
          {(form.delivery.pincodes || []).map((p, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 rounded-2xl border border-hairline p-3">
              <input
                value={p.pincode}
                onChange={(e) => set(`delivery.pincodes.${i}.pincode`, e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Pincode"
                aria-label={`Pincode ${i + 1}`}
                className="w-28 min-h-[42px] rounded-xl border border-hairline bg-cream px-3 text-sm font-bold"
              />
              <input
                type="number"
                value={p.fee ?? ''}
                onChange={(e) => set(`delivery.pincodes.${i}.fee`, e.target.value === '' ? null : Number(e.target.value))}
                placeholder="Fee (blank = base)"
                aria-label={`Fee for pincode ${i + 1}`}
                className="w-44 min-h-[42px] rounded-xl border border-hairline bg-cream px-3 text-sm"
              />
              <input
                type="number"
                value={p.minOrder ?? ''}
                onChange={(e) => set(`delivery.pincodes.${i}.minOrder`, e.target.value === '' ? null : Number(e.target.value))}
                placeholder="Min order (blank = none)"
                aria-label={`Minimum order for pincode ${i + 1}`}
                className="w-52 min-h-[42px] rounded-xl border border-hairline bg-cream px-3 text-sm"
              />
              <label className="flex items-center gap-1.5 text-xs font-bold text-muted">
                <input
                  type="checkbox"
                  checked={p.enabled !== false}
                  onChange={(e) => set(`delivery.pincodes.${i}.enabled`, e.target.checked)}
                  className="w-5 h-5 accent-primary"
                />
                Enabled
              </label>
              <button
                type="button"
                onClick={() =>
                  setForm((f) => ({
                    ...f,
                    delivery: { ...f.delivery, pincodes: f.delivery.pincodes.filter((_, j) => j !== i) },
                  }))
                }
                aria-label={`Remove pincode ${i + 1}`}
                className="ml-auto w-10 h-10 rounded-full bg-red-50 text-red-600 font-bold hover:bg-red-100"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            setForm((f) => ({
              ...f,
              delivery: { ...f.delivery, pincodes: [...(f.delivery.pincodes || []), { pincode: '', fee: null, minOrder: null, enabled: true }] },
            }))
          }
          className="mt-3 text-primary font-extrabold text-sm min-h-[44px] hover:underline"
        >
          + Add pincode
        </button>
        <SaveBtn
          busy={section === 'areas'}
          onClick={() => {
            const cleaned = (form.delivery.pincodes || []).filter((p) => p.pincode);
            for (const p of cleaned) {
              if (!/^[0-9]{6}$/.test(p.pincode)) {
                show('Every pincode must be 6 digits.', 'error');
                return;
              }
            }
            save('areas', { delivery: { ...form.delivery, pincodes: cleaned } });
          }}
        />
      </Card>

      {/* ---- Payments ---- */}
      <Card title="Payments">
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm font-bold text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={form.payments.prepaidEnabled}
              onChange={(e) => set('payments.prepaidEnabled', e.target.checked)}
              className="w-5 h-5 accent-primary"
            />
            Prepaid (UPI)
          </label>
          <label className="flex items-center gap-2 text-sm font-bold text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={form.payments.codEnabled}
              onChange={(e) => set('payments.codEnabled', e.target.checked)}
              className="w-5 h-5 accent-primary"
            />
            Cash on Delivery
          </label>
          <label className="flex items-center gap-2 text-sm font-bold text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={form.payments.askForUtr}
              onChange={(e) => set('payments.askForUtr', e.target.checked)}
              className="w-5 h-5 accent-primary"
            />
            Ask customers for UTR
          </label>
        </div>

        <h3 className="font-bold text-sm text-ink mt-5 mb-2">UPI accounts</h3>
        <div className="space-y-3">
          {(form.payments.upiAccounts || []).map((a, i) => (
            <div key={a.id || i} className="rounded-2xl border border-hairline p-4 space-y-3">
              <div className="flex flex-wrap gap-3">
                <input
                  value={a.label}
                  onChange={(e) => set(`payments.upiAccounts.${i}.label`, e.target.value)}
                  placeholder="Label"
                  aria-label={`UPI account ${i + 1} label`}
                  className="min-h-[42px] rounded-xl border border-hairline bg-cream px-3 text-sm font-bold w-40"
                />
                <input
                  value={a.vpa}
                  onChange={(e) => set(`payments.upiAccounts.${i}.vpa`, e.target.value.trim())}
                  placeholder="name@bank"
                  aria-label={`UPI account ${i + 1} VPA`}
                  className="min-h-[42px] rounded-xl border border-hairline bg-cream px-3 text-sm font-mono flex-1 min-w-[200px]"
                />
                <input
                  value={a.payeeName}
                  onChange={(e) => set(`payments.upiAccounts.${i}.payeeName`, e.target.value)}
                  placeholder="Payee name"
                  aria-label={`UPI account ${i + 1} payee name`}
                  className="min-h-[42px] rounded-xl border border-hairline bg-cream px-3 text-sm flex-1 min-w-[180px]"
                />
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-1.5 text-xs font-bold text-muted">
                  <input
                    type="radio"
                    name="active-upi"
                    checked={Boolean(a.active)}
                    onChange={() =>
                      setForm((f) => {
                        const next = JSON.parse(JSON.stringify(f));
                        next.payments.upiAccounts = next.payments.upiAccounts.map((x, j) => ({ ...x, active: j === i }));
                        return next;
                      })
                    }
                  />
                  Active
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      payments: { ...f.payments, upiAccounts: f.payments.upiAccounts.filter((_, j) => j !== i) },
                    }))
                  }
                  className="text-red-600 text-xs font-bold hover:underline"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() =>
            setForm((f) => ({
              ...f,
              payments: {
                ...f.payments,
                upiAccounts: [
                  ...(f.payments.upiAccounts || []),
                  { id: `upi-${Date.now()}`, label: 'New account', vpa: '', payeeName: '', active: false },
                ],
              },
            }))
          }
          className="mt-3 text-primary font-extrabold text-sm min-h-[44px] hover:underline"
        >
          + Add UPI account
        </button>
        <SaveBtn
          busy={section === 'payments'}
          onClick={() => {
            const errs = {};
            if (!form.payments.prepaidEnabled && !form.payments.codEnabled) {
              show('Keep at least one payment mode enabled.', 'error');
              return;
            }
            const accounts = form.payments.upiAccounts || [];
            if (accounts.length > 0 && accounts.filter((a) => a.active).length !== 1) {
              show('Exactly one UPI account must be active.', 'error');
              return;
            }
            for (const a of accounts) {
              if (a.vpa && a.vpa !== 'YOUR_UPI_ID@bank' && !/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(a.vpa)) {
                errs.vpa = true;
              }
            }
            if (errs.vpa) {
              show('One of the VPA values is invalid (e.g. name@bank).', 'error');
              return;
            }
            save('payments', { payments: form.payments });
          }}
        />
      </Card>

      {/* ---- Storefront ---- */}
      <Card title="Storefront">
        <h3 className="font-bold text-sm text-ink mb-2">Green banner</h3>
        <Grid>
          <Field label="Overline" value={form.storefront.greenBanner.overline} onChange={(v) => set('storefront.greenBanner.overline', v)} />
          <Field label="Headline" value={form.storefront.greenBanner.headline} onChange={(v) => set('storefront.greenBanner.headline', v)} />
          <Field label="Sub-line" value={form.storefront.greenBanner.subline} onChange={(v) => set('storefront.greenBanner.subline', v)} />
          <Field
            label="Footer note (blank = automatic)"
            value={form.storefront.footerNote}
            onChange={(v) => set('storefront.footerNote', v)}
          />
        </Grid>

        <h3 className="font-bold text-sm text-ink mt-5 mb-2">Hero slides</h3>
        <div className="space-y-4">
          {(form.storefront.heroSlides || []).map((s, i) => (
            <div key={s.id || i} className="rounded-2xl border border-hairline p-4 space-y-3">
              <SlideRow slide={s} onChange={(patch) => setForm((f) => {
                const next = JSON.parse(JSON.stringify(f));
                next.storefront.heroSlides[i] = { ...next.storefront.heroSlides[i], ...patch };
                return next;
              })} />
            </div>
          ))}
        </div>

        <h3 className="font-bold text-sm text-ink mt-5 mb-2">Kitchen carousel slides</h3>
        <div className="space-y-4">
          {(form.storefront.carouselSlides || []).map((s, i) => (
            <div key={s.id || i} className="rounded-2xl border border-hairline p-4 space-y-3">
              <SlideRow
                slide={s}
                showSubtitle
                onChange={(patch) => setForm((f) => {
                  const next = JSON.parse(JSON.stringify(f));
                  next.storefront.carouselSlides[i] = { ...next.storefront.carouselSlides[i], ...patch };
                  return next;
                })}
              />
            </div>
          ))}
        </div>
        <SaveBtn busy={section === 'storefront'} onClick={() => save('storefront', { storefront: form.storefront })} />
      </Card>

      {/* ---- Notifications ---- */}
      <Card title="Notifications">
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm font-bold text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={form.notifications.soundEnabled}
              onChange={(e) => set('notifications.soundEnabled', e.target.checked)}
              className="w-5 h-5 accent-primary"
            />
            New-order sound in the panel
          </label>
          <label className="flex items-center gap-2 text-sm font-bold text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={form.notifications.browserNotificationsEnabled}
              onChange={(e) => set('notifications.browserNotificationsEnabled', e.target.checked)}
              className="w-5 h-5 accent-primary"
            />
            Browser notifications
          </label>
        </div>
        <SaveBtn busy={section === 'notifications'} onClick={() => save('notifications', { notifications: form.notifications })} />
      </Card>

      {/* ---- Privacy policy ---- */}
      <Card title="Privacy policy">
        <label htmlFor="privacy-text" className="block text-xs font-bold text-muted mb-1.5">
          Plain text (rendered paragraph by paragraph — never as HTML)
        </label>
        <textarea
          id="privacy-text"
          rows={14}
          value={form.privacyPolicyText}
          onChange={(e) => set('privacyPolicyText', e.target.value)}
          className="w-full rounded-2xl border border-hairline bg-cream px-4 py-3 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary"
        />
        <SaveBtn busy={section === 'privacy'} onClick={() => save('privacy', { privacyPolicyText: form.privacyPolicyText })} />
      </Card>
    </div>
  );
}

/* ---- small pieces ---- */

function Card({ title, children }) {
  return (
    <section className="bg-white rounded-3xl shadow-card p-5 sm:p-6 border border-hairline/60 mt-5" aria-label={title}>
      <h2 className="font-display font-extrabold text-lg text-ink">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Grid({ children, className = '' }) {
  return <div className={`grid sm:grid-cols-2 gap-4 ${className}`}>{children}</div>;
}

function Field({ label, value, onChange, error, type = 'text', textarea = false }) {
  const cls = `w-full min-h-[46px] rounded-2xl border bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary ${
    error ? 'border-red-400' : 'border-hairline'
  }`;
  return (
    <div>
      <label className="block text-xs font-bold text-muted mb-1.5">{label}</label>
      {textarea ? (
        <textarea rows={3} value={value} onChange={(e) => onChange(e.target.value)} className={cls} />
      ) : (
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)} className={cls} />
      )}
      {error && <p className="text-red-600 text-xs font-bold mt-1">{error}</p>}
    </div>
  );
}

function SlideRow({ slide, onChange, showSubtitle = false }) {
  const urlErr = slide.image ? validateImageSource(slide.image) : null;
  return (
    <>
      <div className="flex flex-wrap gap-3">
        <input
          value={slide.image}
          onChange={(e) => onChange({ image: e.target.value })}
          placeholder="https://image-url or /images/… path"
          aria-label="Slide image URL"
          className={`min-h-[42px] rounded-xl border bg-cream px-3 text-sm flex-1 min-w-[240px] ${urlErr ? 'border-red-400' : 'border-hairline'}`}
        />
        {slide.image && !urlErr && (
          <img
            src={slide.image}
            alt=""
            width={64}
            height={64}
            loading="lazy"
            decoding="async"
            className="w-16 h-16 rounded-xl object-cover border border-hairline"
          />
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        <input
          value={slide.heading || slide.title || ''}
          onChange={(e) => onChange(showSubtitle ? { title: e.target.value } : { heading: e.target.value })}
          placeholder={showSubtitle ? 'Title' : 'Heading'}
          aria-label="Slide heading"
          className="min-h-[42px] rounded-xl border border-hairline bg-cream px-3 text-sm flex-1 min-w-[180px]"
        />
        <input
          value={slide.subText || slide.subtitle || ''}
          onChange={(e) => onChange(showSubtitle ? { subtitle: e.target.value } : { subText: e.target.value })}
          placeholder={showSubtitle ? 'Subtitle' : 'Sub-text'}
          aria-label="Slide sub-text"
          className="min-h-[42px] rounded-xl border border-hairline bg-cream px-3 text-sm flex-1 min-w-[180px]"
        />
      </div>
    </>
  );
}

function SaveBtn({ onClick, busy }) {
  return (
    <div className="mt-5 flex justify-end">
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        className="rounded-full bg-primary text-white font-extrabold text-sm px-7 min-h-[46px] hover:bg-deep disabled:opacity-60"
      >
        {busy ? 'Saving…' : 'Save'}
      </button>
    </div>
  );
}
