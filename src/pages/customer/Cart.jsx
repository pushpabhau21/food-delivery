// Cart / checkout (`/cart`) — single page (section 4.4):
// items → offers & bill → delivery details → customer details → payment mode
// → consent → sticky "PROCEED TO PAY" bar.
// Before creating an order we RE-FETCH menu + settings from the server and
// re-run pricing so stale prices can never be ordered (section 4.4).

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Timestamp } from 'firebase/firestore';
import { useCart } from '../../context/CartContext.jsx';
import { useSettings } from '../../context/SettingsContext.jsx';
import { useMenu } from '../../context/MenuContext.jsx';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { useToast } from '../../components/Toast.jsx';
import StepperButton from '../../components/StepperButton.jsx';
import FoodImage from '../../components/FoodImage.jsx';
import { resolveItemImage } from '../../services/imageService.js';
import { IconArrowLeft, IconPlus } from '../../components/icons.jsx';
import { rupees, itemsLabel } from '../../lib/format.js';
import { calculateTotals, isPincodeDeliverable, minOrderFor } from '../../lib/pricing.js';
import { validateName, validatePhone, validatePincode, validateAddress, validateLandmark } from '../../lib/validators.js';
import { openState, nextOpenDate, kolkataParts, formatMinutes } from '../../lib/hours.js';
import { normalizeCouponCode, couponChipLabel } from '../../lib/coupons.js';
import * as couponService from '../../services/couponService.js';
import * as orderService from '../../services/orderService.js';
import * as userService from '../../services/userService.js';
import Modal from '../../components/Modal.jsx';
import { pickDefaultAddress, sameAddress, dedupeAddresses, formatAddress } from '../../lib/addresses.js';
import { getMenu } from '../../services/menuService.js';
import { getSettings } from '../../services/settingsService.js';

const EMPTY_FORM = {
  name: '',
  phone: '',
  location: 'Malegaon, Maharashtra',
  pincode: '',
  address: '',
  landmark: '',
};

export default function Cart() {
  const { resolved, count, itemTotal, setQty, clear, hasUnavailable } = useCart();
  const { settings } = useSettings();
  const { menu, items: menuItems } = useMenu();
  const categoryById = useMemo(
    () => new Map((menu?.categories || []).map((c) => [c.id, c])),
    [menu]
  );
  const { user, profile, isVerified } = useAuth();
  const { show } = useToast();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState([]);
  const [addressesLoaded, setAddressesLoaded] = useState(false);
  const [addressPickerOpen, setAddressPickerOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saveAddress, setSaveAddress] = useState(true);
  const [touched, setTouched] = useState(false);
  const [paymentMode, setPaymentMode] = useState(null); // 'upi' | 'cod'
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [visibleCoupons, setVisibleCoupons] = useState([]);
  const [saving, setSaving] = useState(false);
  const [priceWarning, setPriceWarning] = useState(null);
  const [serverTotals, setServerTotals] = useState(null);
  const [autoFilled, setAutoFilled] = useState(false); // form filled from saved address
  const placingRef = useRef(false);
  const prefilledRef = useRef(false); // auto-fill runs once per visit

  // ---- Saved addresses ---------------------------------------------------
  useEffect(() => {
    if (!user) return undefined;
    return userService.subscribeAddresses(
      user.uid,
      (list) => {
        setAddresses(list);
        setAddressesLoaded(true);
      },
      () => {
        // A failed address read must never block checkout — the form still works.
        setAddresses([]);
        setAddressesLoaded(true);
      }
    );
  }, [user]);

  // ---- Pre-fill from profile --------------------------------------------
  useEffect(() => {
    if (profile) {
      setForm((f) => ({
        ...f,
        name: f.name || profile.name || '',
        phone: f.phone || profile.phone || '',
      }));
    }
  }, [profile]);

  // ---- Auto-fill from the most recently used saved address ----------------
  // Runs ONCE per visit, only while the form is untouched, and only after BOTH
  // the profile and the addresses have loaded (merging with the name/phone
  // pre-fill above instead of overwriting it). A returning customer therefore
  // never has to tap anything.
  useEffect(() => {
    if (prefilledRef.current || touched) return;
    if (!profile || !addressesLoaded) return;
    const def = pickDefaultAddress(addresses);
    prefilledRef.current = true;
    if (!def) return; // no saved address → name + phone from the profile only
    setForm((f) => ({
      ...f,
      name: f.name || def.name || profile.name || '',
      phone: f.phone || def.phone || profile.phone || '',
      location: def.location || f.location,
      pincode: def.pincode || '',
      address: def.address || '',
      landmark: def.landmark || '',
    }));
    setAutoFilled(true);
  }, [profile, addresses, addressesLoaded, touched]);

  // ---- Visible coupon chips ----------------------------------------------
  useEffect(() => {
    return couponService.subscribeVisibleCoupons(
      (list) => setVisibleCoupons(list.filter((c) => c.active !== false)),
      () => setVisibleCoupons([])
    );
  }, []);

  // ---- Totals ------------------------------------------------------------
  const itemsForPricing = useMemo(() => resolved.map((l) => ({ price: l.item.price, qty: l.qty })), [resolved]);
  const totals = useMemo(
    () => calculateTotals({ items: itemsForPricing, settings, coupon: appliedCoupon, pincode: form.pincode }),
    [itemsForPricing, settings, appliedCoupon, form.pincode]
  );

  // Default payment mode when both are enabled.
  useEffect(() => {
    if (paymentMode) return;
    if (settings?.payments?.prepaidEnabled) setPaymentMode('upi');
    else if (settings?.payments?.codEnabled) setPaymentMode('cod');
  }, [settings, paymentMode]);

  const bothPayments = Boolean(settings?.payments?.prepaidEnabled && settings?.payments?.codEnabled);

  // ---- Validation --------------------------------------------------------
  const errors = {
    name: validateName(form.name),
    phone: validatePhone(form.phone),
    pincode: validatePincode(form.pincode),
    address: validateAddress(form.address),
    landmark: validateLandmark(form.landmark),
  };
  const formValid = Object.values(errors).every((e) => e === null);

  const pincodeOk = form.pincode.length === 0 || isPincodeDeliverable(settings, form.pincode);
  const minOrder = minOrderFor(settings, form.pincode);
  const meetsMin = itemTotal >= minOrder;

  const storeOpen = openState(settings, new Date()).open;

  // Closed message uses the REAL next opening time (section 4.3).
  let closedMessage = "We're closed right now.";
  if (!storeOpen) {
    const next = nextOpenDate(settings, new Date());
    if (next) {
      const parts = kolkataParts(next, settings?.hours?.timezone || 'Asia/Kolkata');
      closedMessage = `We're closed right now. We open at ${formatMinutes(parts.minutes)}.`;
    }
  }

  const canProceed =
    count > 0 &&
    formValid &&
    pincodeOk &&
    meetsMin &&
    storeOpen &&
    !saving &&
    !hasUnavailable &&
    Boolean(paymentMode);

  const proceedLabel = paymentMode === 'cod' ? 'PLACE ORDER →' : 'PROCEED TO PAY →';

  // ---- Coupon ------------------------------------------------------------
  async function applyCoupon(raw) {
    const code = normalizeCouponCode(raw);
    if (!code) return;
    setCouponBusy(true);
    setCouponError(null);
    try {
      const res = await couponService.validate({ code, itemTotal, uid: user?.uid });
      if (res.valid) {
        setAppliedCoupon(res.coupon);
        setCouponInput(code);
        setCouponError(null);
        show(`Coupon ${code} applied.`, 'success');
      } else {
        setAppliedCoupon(null);
        setCouponError(res.reason);
      }
    } catch {
      setCouponError('Could not check the coupon. Please try again.');
    } finally {
      setCouponBusy(false);
    }
  }

  // Re-validate an applied coupon when the cart total changes.
  useEffect(() => {
    if (!appliedCoupon) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const res = await couponService.validate({
          code: appliedCoupon.id,
          itemTotal,
          uid: user?.uid,
        });
        if (!cancelled && !res.valid) {
          setAppliedCoupon(null);
          setCouponError(res.reason);
        }
      } catch {
        /* keep the coupon; server-side re-check comes with Blaze */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [itemTotal, appliedCoupon, user]);

  // ---- Address helpers ----------------------------------------------------
  // Distinct saved addresses for the picker (the database may hold duplicates
  // from earlier orders — they are only collapsed for display, never deleted).
  const uniqueAddresses = useMemo(() => dedupeAddresses(addresses), [addresses]);

  function pickAddress(a) {
    setForm((f) => ({
      ...f,
      name: a.name || f.name,
      phone: a.phone || f.phone,
      location: a.location || f.location,
      pincode: a.pincode || '',
      address: a.address || '',
      landmark: a.landmark || '',
    }));
    setAutoFilled(true);
    setAddressPickerOpen(false);
  }

  // New address: clear ONLY the address fields, keep name and phone.
  function addNewAddress() {
    setAutoFilled(false);
    setAddressPickerOpen(false);
    setForm((f) => ({ ...EMPTY_FORM, name: f.name, phone: f.phone }));
    setTouched(false);
  }

  // ---- Place order --------------------------------------------------------
  async function proceed() {
    // Part C: guests may fill the cart but must sign in (verified) to order.
    // The cart lives in localStorage, so it survives the login round-trip.
    if (!user) {
      navigate('/login', { state: { from: { pathname: '/cart' } } });
      return;
    }
    if (!isVerified) {
      navigate('/login', { state: { from: { pathname: '/cart' } } });
      return;
    }
    if (!canProceed || placingRef.current) return; // idempotent: guard double-tap
    placingRef.current = true;
    setSaving(true);
    setPriceWarning(null);

    try {
      // (a) Re-fetch menu + settings FROM THE SERVER (not the cache).
      const [freshMenu, freshSettings] = await Promise.all([getMenu(), getSettings()]);
      const menuToUse = freshMenu || menu;
      const settingsToUse = freshSettings || settings;

      // (b) Re-run pricing with the server's data.
      let changed = false;
      const freshLines = [];
      for (const l of resolved) {
        const freshItem = menuToUse.items.find((i) => i.id === l.item.id);
        if (!freshItem) {
          changed = true;
          continue;
        }
        if (freshItem.price !== l.item.price || freshItem.available === false) changed = true;
        freshLines.push({ price: freshItem.price, qty: l.qty, item: freshItem });
      }
      const freshTotals = calculateTotals({
        items: freshLines.map((l) => ({ price: l.price, qty: l.qty })),
        settings: settingsToUse,
        coupon: appliedCoupon,
        pincode: form.pincode,
      });
      if (JSON.stringify(freshTotals) !== JSON.stringify(totals)) changed = true;

      if (changed) {
        // Stop and show the refreshed totals (stale-price guard).
        setServerTotals(freshTotals);
        setPriceWarning('Some prices were updated. Please review your cart.');
        show('Some prices were updated. Please review your cart.', 'error');
        return;
      }

      // (c) Create the order
       const status = paymentMode === 'cod' ? 'placed' : 'awaiting_payment';
      
      const activeUpi = (settings.payments?.upiAccounts || []).find((a) => a.active) || null;

      const order = {
        uid: user.uid,
        status,
        customer: {
          name: form.name.trim(),
          phone: form.phone.replace(/\D/g, '').slice(-10),
          location: form.location.trim(),
          pincode: form.pincode.trim(),
          address: form.address.trim(),
          landmark: form.landmark.trim(),
        },
        items: resolved.map((l) => ({
          itemId: l.item.id,
          name: l.item.name,
          price: l.item.price,
          qty: l.qty,
        })),
        couponCode: appliedCoupon ? appliedCoupon.id : null,
        pricing: {
          itemTotal: freshTotals.itemTotal,
          discount: freshTotals.discount,
          gstPercent: freshTotals.gstPercent,
          gst: freshTotals.gst,
          packaging: freshTotals.packaging,
          delivery: freshTotals.delivery,
          total: freshTotals.total,
        },
        payment: {
          method: paymentMode,
          upiVpa: paymentMode === 'upi' ? activeUpi?.vpa || '' : '',
          payeeName: paymentMode === 'upi' ? activeUpi?.payeeName || '' : '',
          utr: null,
        },
        // Timestamp.now() (not serverTimestamp()): the SDK forbids sentinels
        // inside arrays; rules accept ≤5 min of clock skew (freshHistoryTime).
        statusHistory: [{ status, at: Timestamp.now(), by: 'customer', note: null }],
        adminNote: null,
        rejectReason: null,
      };
      let orderId;
      try {
        orderId = await orderService.createOrder({ uid: user.uid, order });
      } catch (err) {
        if (err?.code !== 'permission-denied') throw err;
        // A denied commit saves nothing, so retrying is safe. A permission-denied
        // here is usually a stale login token — refresh it and try once more.
        await user.getIdToken(true);
        orderId = await orderService.createOrder({ uid: user.uid, order });
      }

      // Keep the profile phone current so the admin can always see it.
      try {
        await userService.updateProfile(user.uid, { phone: form.phone.replace(/\D/g, '').slice(-10) });
      } catch {
        /* non-critical: the order already carries the phone */
      }

      // (d) Optionally save the address for next time — never as a duplicate.
      // Same phone + pincode + address text already saved → only refresh
      // lastUsedAt, so the list cannot grow on every order.
      if (saveAddress && form.address.trim().length >= 10) {
        try {
          const normalisedPhone = form.phone.replace(/\D/g, '').slice(-10);
          const candidate = {
            name: form.name.trim(),
            phone: normalisedPhone,
            location: form.location.trim(),
            pincode: form.pincode.trim(),
            address: form.address.trim(),
            landmark: form.landmark.trim(),
          };
          const existing = addresses.find((a) => sameAddress(a, candidate));
          if (existing) await userService.markAddressUsed(user.uid, existing.id);
          else await userService.addAddress(user.uid, candidate);
        } catch {
          /* non-critical */
        }
      }

      clear();

      if (paymentMode === 'cod') navigate(`/order/${orderId}/done`, { replace: true });
      else navigate(`/pay/${orderId}`, { replace: true });
    } catch (err) {
           
      console.error(err);
      const offline = err?.code === 'unavailable' || err?.code === 'network-request-failed' || !navigator.onLine;
      const friendly = offline
        ? 'Could not connect. Check your internet and try again.'
        : err?.code === 'permission-denied'
          ? 'Your order was not saved. Please try again in a moment.'
          : 'Could not place your order. Please try again.';
      // Never hide the cause: a small grey line under the message.
      show(friendly, 'error', `Error code: ${err?.code || 'unknown'} · step: checkout`);
    } finally {
      setSaving(false);
      placingRef.current = false;
    }
  }

  // ---- Empty cart ----------------------------------------------------------
  if (count === 0) {
    return (
      <div className="mx-auto max-w-narrow px-4 pt-6 pb-32">
        <BackLink />
        <Overline>Your cart</Overline>
        <h1 className="font-display font-extrabold text-[38px] leading-tight text-ink mt-1">Order summary</h1>
        <div className="bg-white rounded-[40px] shadow-card mt-6 p-10 text-center">
          <div className="w-[100px] h-[100px] rounded-full bg-mint text-primary grid place-items-center mx-auto text-4xl" aria-hidden="true">
            🛒
          </div>
          <h2 className="font-display font-extrabold text-[28px] mt-4">Your cart is empty</h2>
          <p className="text-muted text-[20px] mt-1">Add something delicious from the menu.</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-6 rounded-[20px] bg-primary text-white font-extrabold text-sm uppercase tracking-wide px-8 h-[69px] w-full sm:w-[226px] hover:bg-deep transition-colors"
          >
            Browse Menu
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-narrow px-4 pt-6 pb-44">
      <BackLink />

      <div className="flex items-end justify-between gap-3 mt-4">
        <div>
          <Overline>Your cart</Overline>
          <h1 className="font-display font-extrabold text-[38px] leading-tight text-ink mt-1">Order summary</h1>
        </div>
        <p className="text-muted font-semibold text-sm pb-1">{itemsLabel(count)}</p>
      </div>

      {hasUnavailable && (
        <div className="mt-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-semibold p-4" role="alert">
          An item in your cart is no longer available. Please remove it to continue.
        </div>
      )}

      {priceWarning && serverTotals && (
        <div className="mt-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-sm font-semibold p-4" role="alert">
          <p>{priceWarning}</p>
          <p className="mt-1">
            New total: <strong>{rupees(serverTotals.total)}</strong> (items {rupees(serverTotals.itemTotal)} + GST{' '}
            {rupees(serverTotals.gst)} + packaging {rupees(serverTotals.packaging)} + delivery{' '}
            {rupees(serverTotals.delivery)})
          </p>
        </div>
      )}

      {/* ---- Item cards ---- */}
      <ul className="mt-5 space-y-3">
        {resolved.map(({ item, qty, lineTotal }) => (
          <li key={item.id} className="bg-white rounded-[28px] shadow-card p-4 flex gap-3.5 items-center">
            <FoodImage
              src={resolveItemImage(item, categoryById.get(item.categoryId))}
              alt={item.name}
              width={100}
              height={100}
              className="w-[76px] h-[76px] sm:w-[100px] sm:h-[100px] rounded-[14px] object-cover shrink-0 bg-mint"
            />
            <div className="flex-1 min-w-0">
              <p className="font-medium uppercase text-[17px] sm:text-[22px] text-ink leading-snug">{item.name}</p>
              <p className="text-muted text-base mt-0.5">{rupees(item.price)} each</p>
              <div className="mt-2.5">
                <StepperButton qty={qty} onChange={(n) => setQty(item.id, n)} label={`${item.name} quantity`} variant="beige" />
              </div>
            </div>
            <p className="font-bold text-[19px] sm:text-[22px] text-ink shrink-0">{rupees(lineTotal)}</p>
          </li>
        ))}
      </ul>

      {/* ---- Offers & bill ---- */}
      <section className="bg-white rounded-[28px] shadow-card mt-5 p-5" aria-label="Offers and bill">
        <h2 className="font-display font-extrabold text-[24px] text-ink">Offers &amp; bill</h2>

        <div className="flex gap-2 mt-3">
          <label htmlFor="coupon-code" className="sr-only">
            Coupon code
          </label>
          <input
            id="coupon-code"
            type="text"
            value={couponInput}
            onChange={(e) => {
              setCouponInput(e.target.value.toUpperCase());
              setCouponError(null);
            }}
            placeholder="Coupon code"
            maxLength={20}
            className="flex-1 h-[55px] rounded-[18px] border border-hairline bg-beige px-4 text-base font-semibold uppercase tracking-wide focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            type="button"
            onClick={() => applyCoupon(couponInput)}
            disabled={couponBusy || !couponInput.trim()}
            className="rounded-[18px] bg-primary text-white font-extrabold text-base px-5 w-[94px] h-[55px] hover:bg-deep transition-colors disabled:opacity-50"
          >
            {couponBusy ? '…' : 'APPLY'}
          </button>
        </div>
        {couponError && (
          <p className="text-red-600 text-xs font-bold mt-2" role="alert">
            {couponError}
          </p>
        )}

        <dl className="mt-5 space-y-[18px] text-base">
          <Row label="Item Total" value={rupees(totals.itemTotal)} strong />
          {totals.discount > 0 && (
            <div className="flex items-center justify-between text-primary font-bold">
              <dt>
                Discount ({appliedCoupon?.id}){' '}
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCoupon(null);
                    setCouponInput('');
                    setCouponError(null);
                  }}
                  className="text-muted underline text-[11px] font-semibold ml-1"
                >
                  Remove
                </button>
              </dt>
              <dd>−{rupees(totals.discount)}</dd>
            </div>
          )}
          <Row label="Restaurant Packaging" value={rupees(totals.packaging)} />
          <Row label="Delivery Fee" value={totals.delivery === 0 ? 'FREE' : rupees(totals.delivery)} />
          <Row label={`${settings?.gstLabel || 'GST & Charges'} (${totals.gstPercent}%)`} value={rupees(totals.gst)} />
        </dl>

        <div className="border-t border-hairline mt-4 pt-4 flex items-center justify-between">
          <span className="font-extrabold tracking-widest text-sm text-ink uppercase">To Pay</span>
          <span className="font-display font-extrabold text-2xl text-ink">{rupees(totals.total)}</span>
        </div>
        <p className="text-muted text-xs mt-2">
          Prices inclusive as shown.{' '}
          {settings?.payments?.codEnabled && settings?.payments?.prepaidEnabled
            ? 'Prepaid & Cash on Delivery available.'
            : settings?.payments?.codEnabled
              ? 'Cash on Delivery available.'
              : 'Prepaid orders only.'}
        </p>

        {/* Visible coupon chips */}
        {visibleCoupons.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-4">
            {visibleCoupons.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => applyCoupon(c.id)}
                className="rounded-[12px] bg-mint text-deep text-sm font-bold px-3.5 h-[31px] inline-flex items-center hover:bg-primary hover:text-white transition-colors"
              >
                {couponChipLabel(c)}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* ---- Delivery details (saved addresses) ---- */}
      <section className="bg-white rounded-[28px] shadow-card mt-5 p-5" aria-label="Delivery details">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display font-extrabold text-[26px] text-ink">Delivery details</h2>
          <button
            type="button"
            onClick={addNewAddress}
            className="text-primary font-semibold text-[18px] min-h-[44px] hover:underline whitespace-nowrap"
          >
            + Add new address
          </button>
        </div>

        {uniqueAddresses.length > 0 ? (
          <>
            <p className="text-primary text-sm font-bold mt-2" role="status">
              {autoFilled ? 'Delivering to your saved address.' : 'Delivering to this address.'}
            </p>
            <p className="text-muted text-xs mt-0.5 line-clamp-2">{formatAddress(form)}</p>
            <button
              type="button"
              onClick={() => setAddressPickerOpen(true)}
              className="text-primary font-extrabold text-sm underline mt-1.5 min-h-[40px] hover:text-deep"
            >
              Change address
            </button>
          </>
        ) : (
          <p className="text-muted text-sm mt-2">
            No saved address yet — fill the details below once and we will remember them.
          </p>
        )}
      </section>

      {/* ---- Customer details ---- */}
      <section className="bg-white rounded-[28px] shadow-card mt-5 p-5" aria-label="Customer details">
        <h2 className="font-display font-extrabold text-[26px] text-ink mb-4">Customer details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field id="c-name" label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} error={touched || form.name ? errors.name : null} autoComplete="name" />
          <Field id="c-phone" label="Phone Number" type="tel" value={form.phone} onChange={(v) => setForm({ ...form, phone: v.replace(/\D/g, '').slice(0, 10) })} error={touched ? errors.phone : null} autoComplete="tel" />
          <Field id="c-location" label="Location" value={form.location} onChange={(v) => setForm({ ...form, location: v })} />
          <Field
            id="c-pincode"
            label="Pincode"
            inputMode="numeric"
            value={form.pincode}
            onChange={(v) => setForm({ ...form, pincode: v.replace(/\D/g, '').slice(0, 6) })}
            error={
              touched && errors.pincode
                ? errors.pincode
                : form.pincode.length === 6 && !pincodeOk
                  ? "Sorry, we don't deliver to this pincode yet."
                  : null
            }
            autoComplete="postal-code"
          />
          <div className="sm:col-span-2">
            <label htmlFor="c-address" className="block text-base font-bold text-ink mb-1.5">
              Full Delivery Address
            </label>
            <textarea
              id="c-address"
              rows={3}
              maxLength={300}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              autoComplete="street-address"
              className={`w-full rounded-[16px] border bg-beige px-4 py-3 text-[17px] sm:text-[20px] focus:outline-none focus:ring-2 focus:ring-primary ${
                touched && errors.address ? 'border-red-400' : 'border-hairline'
              }`}
            />
            {touched && errors.address && (
              <p className="text-red-600 text-xs font-bold mt-1" role="alert">
                {errors.address}
              </p>
            )}
          </div>
          <Field id="c-landmark" label="Landmark" value={form.landmark} onChange={(v) => setForm({ ...form, landmark: v })} error={touched ? errors.landmark : null} />
        </div>

        <label className="flex items-center gap-2.5 mt-4 text-sm text-muted font-semibold cursor-pointer min-h-[44px]">
          <input
            type="checkbox"
            checked={saveAddress}
            onChange={(e) => setSaveAddress(e.target.checked)}
            className="w-5 h-5 rounded accent-primary"
          />
          Save this address for next time
        </label>
      </section>

      {/* ---- Saved-address picker (replaces the long list of cards) ---- */}
      <Modal open={addressPickerOpen} onClose={() => setAddressPickerOpen(false)} title="Change address">
        <p className="text-sm text-muted">
          Choose where this order should be delivered. Duplicate saved copies are shown once.
        </p>
        <ul className="mt-3 space-y-2 max-h-[45vh] overflow-y-auto">
          {uniqueAddresses.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => pickAddress(a)}
                className="w-full text-left rounded-2xl border-2 border-hairline p-3.5 hover:border-primary/60 hover:bg-mint/40 transition-colors"
              >
                <p className="font-bold text-sm text-ink">
                  {a.name} · {a.phone}
                </p>
                <p className="text-muted text-xs mt-1 line-clamp-2">{formatAddress(a)}</p>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={addNewAddress}
          className="w-full mt-4 rounded-full bg-primary text-white font-extrabold text-sm min-h-[48px] hover:bg-deep"
        >
          + Add new address
        </button>
        <button
          type="button"
          onClick={() => setAddressPickerOpen(false)}
          className="w-full mt-2 rounded-full border-2 border-hairline bg-white text-muted font-extrabold text-sm min-h-[48px]"
        >
          Keep this address
        </button>
      </Modal>

      {/* ---- Payment mode selector (only when BOTH modes are enabled) ---- */}
      {bothPayments && (
        <div className="mt-5" role="group" aria-label="Payment mode">
          <div className="flex bg-white rounded-full border border-hairline p-1.5 shadow-card">
            {[
              { id: 'upi', label: 'Pay online (UPI)' },
              { id: 'cod', label: 'Cash on delivery' },
            ].map((o) => (
              <button
                key={o.id}
                type="button"
                aria-pressed={paymentMode === o.id}
                onClick={() => setPaymentMode(o.id)}
                className={`flex-1 min-h-[44px] rounded-full text-sm font-extrabold transition-colors ${
                  paymentMode === o.id ? 'bg-primary text-white' : 'text-muted'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ---- Consent ---- */}
      <p className="text-muted text-xs text-center mt-5">
        By placing this order you agree to our{' '}
        <Link to="/privacy" className="underline font-bold text-primary">
          Privacy Policy
        </Link>
        .
      </p>

      {/* ---- Sticky proceed bar ---- */}
      <div
        className="fixed inset-x-0 z-40 px-3 pointer-events-none"
        style={{ bottom: 'calc(86px + env(safe-area-inset-bottom) + 10px)' }}
      >
        <div className="mx-auto max-w-narrow pointer-events-auto bg-deep text-white rounded-[24px] shadow-bar px-5 py-3.5 flex items-center justify-between gap-4">
          <span className="text-left">
            <span className="block text-[11px] font-bold tracking-widest text-mint/80 uppercase">To Pay</span>
            <span className="block font-display font-extrabold text-2xl leading-tight">{rupees(totals.total)}</span>
          </span>
          <div className="text-right">
            {!storeOpen && (
              <p className="text-[11px] font-bold text-gold mb-1 max-w-[220px]">{closedMessage}</p>
            )}
            {storeOpen && !meetsMin && (
              <p className="text-[11px] font-bold text-gold mb-1">Minimum order is {rupees(minOrder)}.</p>
            )}
            <button
              type="button"
              onClick={() => {
                setTouched(true);
                proceed();
              }}
              disabled={saving || count === 0 || (Boolean(user) && isVerified && !canProceed)}
              className={`rounded-[16px] font-extrabold text-sm px-6 h-[54px] transition-colors ${
                !saving && (canProceed || !user || !isVerified)
                  ? 'bg-white text-deep hover:bg-mint'
                  : 'bg-white/40 text-white/80 cursor-not-allowed'
              }`}
            >
              {saving ? 'Placing…' : proceedLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- small pieces ---------- */

function BackLink() {
  return (
    <Link to="/" className="inline-flex items-center gap-1.5 text-primary font-semibold text-[18px] min-h-[44px] hover:underline">
      <IconArrowLeft className="w-4 h-4" /> Back to menu
    </Link>
  );
}

function Overline({ children }) {
  return <p className="text-[11px] font-extrabold tracking-[0.2em] text-muted uppercase">{children}</p>;
}

function Row({ label, value, strong = false }) {
  return (
    <div className="flex items-center justify-between">
      <dt className={strong ? 'font-semibold text-ink' : 'text-muted'}>{label}</dt>
      <dd className={strong ? 'font-bold text-ink' : 'text-ink'}>{value}</dd>
    </div>
  );
}

function Field({ id, label, value, onChange, error, type = 'text', ...rest }) {
  return (
    <div>
      <label htmlFor={id} className="block text-base font-bold text-ink mb-1.5">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full h-[55px] rounded-[16px] border bg-beige px-4 text-[17px] sm:text-[20px] focus:outline-none focus:ring-2 focus:ring-primary ${
          error ? 'border-red-400' : 'border-hairline'
        }`}
        {...rest}
      />
      {error && (
        <p className="text-red-600 text-xs font-bold mt-1" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
