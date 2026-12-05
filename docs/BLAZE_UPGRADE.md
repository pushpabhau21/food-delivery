# Blaze upgrade plan — what changes when you move off the Spark free plan

The app is deliberately structured so the Blaze upgrade is a **swap of small
service functions**, not a redesign. No `functions/` folder exists yet; add it
only when you upgrade.

## 1. Move these client calls behind callable Cloud Functions

| Today (client) | After Blaze (server) | Why |
|---|---|---|
| `orderService.createOrder()` — browser computes pricing and writes `orders/{id}` in a batch | Callable `createOrder` that **re-reads `menu/current` + `settings/store`, recomputes `calculateTotals`, validates the coupon, enforces rate limits**, then writes the order + `users/{uid}.lastOrderAt` atomically | Stops price/coupon tampering permanently; removes the 20-second client-side rate-limit handshake |
| `couponService.validate()` — browser checks `maxTotalUses` cannot be verified (customer rules deny cross-customer order lists) | Callable `validateCoupon` with atomic usage counters on `coupons/{CODE}` (`totalUses`, incremented in a transaction when the order is created) | Enforces global usage limits and first-order-by-phone rules server-side |
| `AuthProvider` phone mode (`signInWithPhoneNumber`) | Enable Identity Platform phone auth; set an India-only SMS region policy; watch the daily SMS quota | Phone OTP is not available on Spark |
| `services/imageService.js` (paste an `https://` URL) | Cloud Storage upload + signed URLs; keep `validateImageUrl()` as the fallback path | No file uploads on Spark |
| `services/notificationService.js` (Web Audio beep + browser Notification while the panel is open) | Cloud Functions on `orders` onCreate → FCM push to the admin devices + WhatsApp Business API messages | Alerts now work while the panel is closed |
| `users` phone-based first-order check (currently uid-only) | Server-side query by `customer.phone` inside `createOrder` | Cross-customer reads must not be exposed to clients |

## 2. Rules to tighten after upgrading

1. **Delete the client order-create path entirely** — `allow create` on
   `orders` becomes `if false` (only the Admin SDK bypasses rules).
2. Remove the anti-spam handshake (`orderRateLimitOk()` in `firestore.rules`)
   — the Function enforces rate limits with server timestamps.
3. Keep everything else: read rules (`owner or admin`), the UTR-only customer
   update, admin-only status transitions and the default-deny block stay as-is.
4. Optionally move `admins` creation from the console to an owner-only
   callable (still never client-side from a non-owner).

## 3. Suggested order of work

1. `npm i firebase-admin` inside a new `functions/` folder (`firebase init functions`).
2. Port `src/lib/pricing.js`, `src/lib/coupons.js` and `src/config/constants.js`
   into `functions/` (they are pure JS — copy, don't import across boundaries).
3. Implement `createOrder`, `validateCoupon`, `sendOrderNotification`.
4. Switch `orderService.createOrder()` / `couponService.validate()` to
   `httpsCallable(...)` — the call signatures are already isolated for this.
5. Deploy rules with the tightened `orders` create rule.
6. Enable phone auth + update `VITE_AUTH_MODE=phone`.
7. Enable App Check **enforcement** in the console (it is already wired; see README).

## 4. What does NOT change

- Customer/admin screens, cart, pricing engine, print bill, CSV export.
- Firestore data model (`menu/current` single-doc design, `orders/{DHK-…}` ids).
- Hosting, CSP and security headers.
