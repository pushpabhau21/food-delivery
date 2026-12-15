// Account (`/account`) — profile, stats, Jain preference, saved addresses,
// restaurant card, app version and the privacy/delete links (section 4.8).

import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useMenu } from '../../context/MenuContext.jsx';
import Modal from '../../components/Modal.jsx';
import { useToast } from '../../components/Toast.jsx';
import { IconPencil, IconTrash, IconWhatsApp, IconInstagram, IconPin } from '../../components/icons.jsx';
import { rupees } from '../../lib/format.js';
import { validateName, validatePhone, normalizePhone } from '../../lib/validators.js';
import { hoursLabel } from '../../lib/hours.js';
import { buildWhatsAppLink } from '../../lib/whatsapp.js';
import { pickDefaultAddress } from '../../lib/addresses.js';
import * as userService from '../../services/userService.js';
import { subscribeMyOrders } from '../../services/orderService.js';
import { useEffect } from 'react';
import { APP_VERSION } from '../../config/constants.js';

export default function Account() {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const { settings } = useSettings();
  const { categories } = useMenu();
  const { show } = useToast();

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editError, setEditError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [addresses, setAddresses] = useState([]);
  const [orders, setOrders] = useState([]);
  const [deleteSent, setDeleteSent] = useState(false);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    if (!user) return undefined;
    setLoadError(null);
    const unsubA = userService.subscribeAddresses(
      user.uid,
      setAddresses,
      () => setLoadError('Could not load your saved addresses.')
    );
    const unsubO = subscribeMyOrders(
      user.uid,
      setOrders,
      () => setLoadError('Could not load your orders.')
    );
    return () => {
      unsubA();
      unsubO();
    };
  }, [user]);

  // Stats: total orders + total spent (excluding cancelled/rejected).
  const stats = useMemo(() => {
    let spent = 0;
    for (const o of orders) {
      if (o.status !== 'cancelled' && o.status !== 'rejected') spent += Number(o.pricing?.total || 0);
    }
    return { count: orders.length, spent };
  }, [orders]);

  // Only ONE saved address is shown: the one used last.
  const savedAddress = useMemo(() => pickDefaultAddress(addresses), [addresses]);

  const name = profile?.name || 'Guest';
  const jainOn = Boolean(profile?.preferences?.jain);

  function openEdit() {
    setEditName(profile?.name || '');
    setEditPhone(profile?.phone || '');
    setEditError(null);
    setEditOpen(true);
  }

  async function saveProfile() {
    const nameErr = validateName(editName);
    const phoneRaw = normalizePhone(editPhone);
    const phoneErr = phoneRaw ? validatePhone(phoneRaw) : null;
    if (nameErr || phoneErr) {
      setEditError(nameErr || phoneErr);
      return;
    }
    setSaving(true);
    try {
      await userService.updateProfile(user.uid, { name: editName, phone: phoneRaw });
      setEditOpen(false);
      show('Profile updated.', 'success');
    } catch {
      setEditError('Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleJain(on) {
    try {
      await userService.setJainPreference(user.uid, on);
      show(on ? 'Jain choices will be listed first.' : 'Jain preference turned off.', 'success');
    } catch {
      show('Could not save your preference.', 'error');
    }
  }

  async function removeAddress(id) {
    try {
      await userService.deleteAddress(user.uid, id);
      show('Address removed.', 'success');
    } catch {
      show('Could not remove the address.', 'error');
    }
  }

  async function deleteMyData() {
    if (deleteSent) return;
    try {
      await userService.createDataRequest({ uid: user.uid, name: profile?.name, phone: profile?.phone });
      setDeleteSent(true);
      show('Request sent. We will contact you.', 'success');
    } catch {
      show('Could not send the request. Please try again.', 'error');
    }
  }

  const waLink = buildWhatsAppLink(settings?.contact?.whatsappNumber, 'Hello Daily Healthy Kitchen!');
  const igUrl = settings?.contact?.instagramUrl || '#';
  const mapsUrl =
    settings?.contact?.mapsUrl ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings?.business?.address || 'Daily Healthy Kitchen Malegaon')}`;

  return (
    <div className="mx-auto max-w-sheet px-4 pt-6 pb-32">
      <p className="text-[11px] font-extrabold tracking-[0.2em] text-muted uppercase">Account</p>

      {/* Profile card */}
      <section className="bg-white rounded-[30px] shadow-card p-[22px] mt-3 flex items-center gap-4" aria-label="Profile">
        <span
          className="w-[72px] h-[72px] rounded-full grid place-items-center font-display font-extrabold text-white text-3xl shrink-0"
          style={{ background: 'linear-gradient(135deg, #7CB99A, #1E7A55)' }}
          aria-hidden="true"
        >
          {name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-extrabold tracking-[0.2em] text-muted uppercase">Account</p>
          <p className="font-display font-extrabold text-[30px] leading-tight text-ink truncate">{name}</p>
          {user?.email && <p className="text-muted text-sm truncate">{user.email}</p>}
          <p className="text-muted text-sm">{profile?.phone || 'No phone number yet'}</p>
        </div>
        <button
          type="button"
          onClick={openEdit}
          aria-label="Edit profile"
          className="w-[46px] h-[46px] rounded-[14px] bg-mint text-primary grid place-items-center hover:bg-primary hover:text-white transition-colors shrink-0"
        >
          <IconPencil />
        </button>
      </section>

      <button
        type="button"
        onClick={async () => { await signOut(); navigate('/', { replace: true }); }}
        className="w-full mt-4 rounded-[16px] bg-white border border-hairline text-deep font-extrabold text-sm uppercase tracking-wide h-[52px] hover:bg-mint transition-colors"
      >
        Sign out
      </button>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 mt-4">
        <div className="bg-white rounded-[24px] shadow-card p-5">
          <p className="text-muted text-sm">Total orders</p>
          <p className="font-display font-extrabold text-[28px] text-ink mt-1">{stats.count}</p>
        </div>
        <div className="bg-white rounded-[24px] shadow-card p-5">
          <p className="text-muted text-sm">Total spent</p>
          <p className="font-display font-extrabold text-[28px] text-ink mt-1">{rupees(stats.spent)}</p>
        </div>
      </div>

      {/* Preferences */}
      <section className="bg-white rounded-[28px] shadow-card p-[22px] mt-4" aria-label="Preferences">
        <h2 className="font-display font-extrabold text-lg text-ink">Preferences</h2>
        <label className="flex items-center justify-between gap-4 mt-3 cursor-pointer min-h-[44px]">
          <span className="text-muted text-sm">Prioritise Jain choices in future browsing.</span>
          <button
            type="button"
            role="switch"
            aria-checked={jainOn}
            aria-label="Prioritise Jain choices"
            onClick={() => toggleJain(!jainOn)}
            className={`w-14 h-8 rounded-full p-1 transition-colors shrink-0 ${jainOn ? 'bg-primary' : 'bg-hairline'}`}
          >
            <span
              className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${jainOn ? 'translate-x-6' : ''}`}
            />
          </button>
        </label>
      </section>

      {loadError && (
        <div className="mt-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-bold p-4" role="alert">
          {loadError}{' '}
          <button type="button" className="underline" onClick={() => window.location.reload()}>
            Retry
          </button>
        </div>
      )}

      {/* Saved address — the one used last (older duplicates live quietly until
          the next order cleans them up). */}
      <section className="bg-white rounded-[28px] shadow-card p-[22px] mt-4" aria-label="Saved address">
        <h2 className="font-display font-extrabold text-lg text-ink">Saved address</h2>
        {savedAddress === null ? (
          <p className="text-muted text-sm mt-3">Addresses saved during checkout appear here.</p>
        ) : (
          <div className="mt-3 flex items-start justify-between gap-3 rounded-2xl border border-hairline p-3.5">
            <div className="min-w-0 text-sm">
              <p className="font-bold text-ink">{savedAddress.name} · {savedAddress.phone}</p>
              <p className="text-muted mt-1">
                {[savedAddress.address, savedAddress.landmark, savedAddress.location, savedAddress.pincode].filter(Boolean).join(', ')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => removeAddress(savedAddress.id)}
              aria-label="Delete address"
              className="w-10 h-10 rounded-full bg-red-50 text-red-600 grid place-items-center shrink-0 hover:bg-red-100"
            >
              <IconTrash />
            </button>
          </div>
        )}
      </section>

      {/* Restaurant card */}
      <section className="bg-deep text-white rounded-[30px] p-[22px] mt-4 shadow-card" aria-label="Restaurant">
        <p className="font-display font-extrabold text-[26px] leading-tight">
          {settings?.business?.name || 'Daily Healthy Kitchen'}
        </p>
        <p className="text-white/85 text-sm mt-2">{settings?.business?.address}</p>
        <p className="text-white/85 text-sm mt-1">{hoursLabel(settings)}</p>
        <div className="flex flex-wrap gap-2.5 mt-4">
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full bg-white text-deep font-bold text-sm px-4 h-[38px] hover:bg-mint"
          >
            <IconWhatsApp className="w-4 h-4 text-primary" /> WhatsApp
          </a>
          <a
            href={igUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-white/30 text-white font-bold text-sm px-4 h-[38px] hover:bg-white/10"
          >
            <IconInstagram className="w-4 h-4" /> Instagram
          </a>
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-full border border-white/30 text-white font-bold text-sm px-4 h-[38px] hover:bg-white/10"
          >
            <IconPin className="w-4 h-4" /> Directions
          </a>
        </div>
      </section>

      {/* Version + privacy links */}
      <p className="text-center text-muted text-xs mt-8">{APP_VERSION}</p>
      <div className="flex justify-center gap-6 mt-2">
        <Link to="/privacy" className="text-muted text-xs font-bold underline hover:text-primary">
          Privacy Policy
        </Link>
        <button
          type="button"
          onClick={deleteMyData}
          disabled={deleteSent}
          className="text-muted text-xs font-bold underline hover:text-primary disabled:text-primary"
        >
          {deleteSent ? 'Request sent' : 'Delete my data'}
        </button>
      </div>
      {deleteSent && (
        <p className="text-primary text-xs font-bold text-center mt-2" role="status">
          Request sent. We will contact you.
        </p>
      )}

      {/* Edit modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit profile">
        <div className="space-y-4">
          <div>
            <label htmlFor="e-name" className="block text-xs font-bold text-muted mb-1.5">
              Name
            </label>
            <input
              id="e-name"
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              maxLength={60}
              className="w-full min-h-[48px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label htmlFor="e-phone" className="block text-xs font-bold text-muted mb-1.5">
              Phone Number
            </label>
            <input
              id="e-phone"
              type="tel"
              value={editPhone}
              onChange={(e) => setEditPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="10-digit mobile number"
              className="w-full min-h-[48px] rounded-2xl border border-hairline bg-cream px-4 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          {editError && (
            <p className="text-red-600 text-xs font-bold" role="alert">
              {editError}
            </p>
          )}
          <button
            type="button"
            onClick={saveProfile}
            disabled={saving}
            className="w-full rounded-full bg-primary text-white font-extrabold text-sm min-h-[48px] hover:bg-deep disabled:opacity-60"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
