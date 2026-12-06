# Daily Healthy Kitchen — food ordering web app

A mobile-first, responsive, **pure-vegetarian** ordering app for *Daily
Healthy Kitchen, Malegaon* — a customer storefront plus a secure admin panel,
built to run entirely on the **Firebase Spark (free) plan**.

- **Customer app:** browse the menu (guests welcome), search/filter, cart,
  Google / email+password accounts with email verification, coupons, UPI or
  cash on delivery, live order tracking, WhatsApp order sharing, account + privacy.
- **Admin panel:** manual payment confirmation, order pipeline, menu/coupon/
  settings editors, customers, reports (CSV), team roles, print bill.
- **Stack:** Vite + React 18 (JavaScript) + React Router v6 + Tailwind CSS +
  Firebase JS SDK v10 (Auth, Firestore, Hosting). Extra libs: `qrcode` (UPI
  QR), `vitest` (tests).

Everything a user sees is in **English**.

> **Before you push to GitHub / deploy**
> - Keep this repository **PRIVATE** — it contains app configuration and test
>   credentials history.
> - **Never commit `.env`** (it is git-ignored; double-check before pushing).
>   Create it from `.env.example` (`cp .env.example .env`).
> - Set the project with `firebase use food-delivery-ff392` (also in
>   `.firebaserc`).
> - After deploying rules, run the **"Security test checklist"** in the
>   Firebase Rules Playground (section 7 below).
> - **Delete demo users** (Auth → Users) and any demo data before going live.
> - When you later attach your own domain, add it under Firebase
>   Authentication → Settings → **Authorized domains** (needed for Google
>   sign-in on that domain).

---

## 1. Prerequisites

- **Node.js 18 or newer** (`node --version`)
- **npm** (comes with Node)
- A free **Firebase account** (for the live deploy)
- (Optional) Firebase CLI: `npm install -g firebase-tools`

## 2. Run locally

```bash
cd dhk-food-app
npm install
cp .env.example .env      # Windows: copy .env.example .env
# edit .env with your Firebase keys (section 3 below) — or leave the
# placeholders to explore the app with built-in sample data
npm run dev               # opens http://localhost:5173
```

Other commands:

| Command | What it does |
|---|---|
| `npm run dev` | dev server with hot reload |
| `npm run build` | production build into `dist/` |
| `npm test` | run the unit tests (pricing, coupons, hours, UPI, validators incl. email/password/team, auth helpers, CSV, seed menu…) |
| `npm run preview` | serve the production build locally |

> Without real Firebase keys the app still runs: it shows the sample menu and
> settings (clearly noted by a banner) but login and orders are disabled.

### Develop without a real Firebase project (emulators)

You can run the **whole** app — login, orders, admin panel, security rules —
locally for free using the Firebase emulators (no billing, nothing deployed):

```bash
# 1. One-time: a Java 21+ JRE (the Firestore emulator needs it)
#    Ubuntu/Debian: sudo apt install openjdk-21-jre-headless

# 2. Start Auth + Firestore emulators (first run downloads them)
npx firebase-tools emulators:start --only auth,firestore --project demo-dhk

# 3. In a second terminal: point the app at the emulators
#    (.env is already set up this way — see .env.example comments)
npm run dev
```

`.env` for emulator mode:

```
VITE_FIREBASE_API_KEY=demo
VITE_FIREBASE_AUTH_DOMAIN=localhost
VITE_FIREBASE_PROJECT_ID=demo-dhk
VITE_FIREBASE_APP_ID=demo
VITE_AUTH_MODE=account
VITE_USE_AUTH_EMULATOR=1
VITE_USE_FIRESTORE_EMULATOR=1
```

The emulators enforce your real `firestore.rules`, so this is also the fastest
way to test security changes. Data lives in-memory per emulator run (reset
with each start) — press **Load default menu** once in the admin panel.

**First owner on the emulator:** the client can never create the first
`admins/{uid}` doc (by design). Either run the automated test below
(`node e2e.mjs` bootstraps it), or do it manually once: stop the emulators,
temporarily replace `firestore.rules` with an allow-all file, start the
emulators, create the owner user in the Auth emulator and POST the
`admins/{uid}` document, then restore the real rules.

## 3. Firebase setup — step by step (for beginners)

### 3.1 Create the project

1. Go to <https://console.firebase.google.com> → **Add project** → name it
   `daily-healthy-kitchen` → continue → **disable** Google Analytics (not
   needed) → **Create project**.
2. Wait for “Your new project is ready” → **Continue**.

### 3.2 Add a Web app

1. On the project overview page click the **</> (Web)** icon → nickname
   `dhk-web` → **Register app**.
2. Firebase shows a `firebaseConfig` object. Copy the values into your
   `.env` file:

   ```env
   VITE_FIREBASE_API_KEY=AIza...
   VITE_FIREBASE_AUTH_DOMAIN=daily-healthy-kitchen.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=daily-healthy-kitchen
   VITE_FIREBASE_STORAGE_BUCKET=daily-healthy-kitchen.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=1234567890
   VITE_FIREBASE_APP_ID=1:1234567890:web:abcdef
   ```

   Keep `.env` out of git (it is already in `.gitignore`). These values are
   public identifiers, not secrets.

### 3.3 Enable Authentication

1. Left menu → **Build → Authentication → Get started**.
2. **Sign-in method → Google → Enable → Save** (customer one-tap login).
3. **Sign-in method → Email/Password → Enable → Save** (customer accounts + admin login). Leave **Anonymous OFF**.

### 3.4 Create the Firestore database

1. Left menu → **Build → Firestore Database → Create database**.
2. Choose **Production mode**, region **`asia-south1` (Mumbai)** → Create.

### 3.5 Deploy security rules and indexes

```bash
npm install -g firebase-tools     # if you don't have the CLI yet
firebase login
# In the project folder, when asked, pick your project and accept the
# defaults (public dir is configured later for hosting; for now run:)
firebase deploy --only firestore:rules,firestore:indexes
```

Or copy the contents of `firestore.rules` / `firestore.indexes.json` into the
console tabs **Firestore → Rules** and **Firestore → Indexes** and hit Publish.

### 3.6 Create the first admin (owner)

1. **Authentication → Users → Add user** → email + password (this is your
   admin login) → **Add user**.
2. Copy the **UID** of the new user.
3. **Firestore → Start collection** → collection ID: `admins` → Document ID:
   paste the UID → add fields:

   | Field | Type | Value |
   |---|---|---|
   | `role` | string | `owner` |
   | `email` | string | your admin email |
   | `name` | string | your name |

   → **Save**.

> The first owner can only be created this way — the security rules
> deliberately block creating the first owner from the app.

### 3.7 First run of the admin panel

1. `npm run dev` → open `http://localhost:5173/admin/login`.
2. Sign in with the admin account from 3.6.
3. Go to **Menu** → press **Load default menu** (21 categories, 109 items,
   default settings and 3 coupons: `DHK10`, `FIRST50`, `FREEDEL`).
4. Open **Settings** and fill in: UPI ID + payee name, WhatsApp number,
   Instagram URL, Maps URL, opening hours, GST, delivery rules.
5. Go to **Account** in the customer app to try a test order end-to-end.

### 3.8 Real images

The app ships with clearly-labelled placeholder images in `public/images/`.
Drop your real files in with the **same names**:

```
logo.png, favicon.png
hero-1.jpg, hero-2.jpg, hero-3.jpg
carousel-1.jpg … carousel-7.jpg
category-<slug>.jpg   (e.g. category-fresh-pizza.jpg)
```

Every image can also be replaced per-item/per-slide by pasting an `https://`
URL in the admin panel (no file upload on the free plan).

### 3.9 Deploy hosting

```bash
npm run build
firebase login
firebase init hosting
```

Answers for `firebase init`:

- **Public directory:** `dist`
- **Single-page app rewrite (rewrite all non-file requests to index.html):** **Yes**
- **Firebase Hosting GitHub integration:** No (unless you want it)

Then:

```bash
firebase deploy --only hosting
```

Your app is live at `https://<project-id>.web.app`.

### 3.10 Custom domain (later)

Firebase Console → **Hosting → Add custom domain** → follow the DNS
instructions (CNAME/A record) → Firebase issues the SSL certificate
automatically. Point your DNS, wait for the green “Connected”.

### 3.11 Backups (free-plan reality)

The Spark plan has **no scheduled exports**. Your options:

- **Manual export:** install the [gcloud CLI](https://cloud.google.com/sdk/docs/install),
  then run
  `gcloud firestore export gs://<your-bucket>/backups/$(date +%F)`
  — note: Cloud Storage exports require the **Blaze plan**.
- **Practical free backup:** from the admin **Reports** page use
  **Export CSV** regularly and keep the files; also copy the
  `settings/store`, `menu/current` and `coupons` documents from the Firestore
  console once in a while (they are small).

---

## 4. How the app is organised

```
dhk-food-app/
  firebase.json            # hosting headers (CSP, HSTS…), rules + indexes paths
  firestore.rules          # all security (section 9.2 of the spec)
  firestore.indexes.json   # composite indexes used by the queries
  public/images/           # placeholder images (replace with real ones)
  src/
    firebase.js            # init from VITE_ env vars; App Check if key set
    config/constants.js    # statuses, order-id charset, regexes
    data/                  # seed menu (21/109), settings, coupons
    lib/                   # pure logic: pricing, coupons, hours, upi, csv…
      __tests__/           # vitest unit tests
    auth/                  # AuthProvider (Google + email/password; phone behind a flag)
    services/              # ALL Firestore writes live here (Blaze-ready)
    context/               # Settings / Menu / Cart providers
    components/            # shared UI (Header, BottomNav, sheets, cards…)
    pages/customer/        # Login, Home, Cart, Pay, OrderDone, Orders…
    pages/admin/           # AdminApp + Dashboard, Orders, Menu, Settings…
    admin/                 # AdminGuard, alerts, PrintBill
  docs/BLAZE_UPGRADE.md    # exact plan for the paid-plan upgrade
```

**Read budget:** the whole menu is one Firestore document, so a customer home
page costs ~2 reads; the local cache (persistent cache with multi-tab
manager) serves repeat visits. Orders are only listened to on their own detail
page; the customer list is capped at 50.

## 5. Assumptions (things not visible in the reference screenshots)

1. **Fonts:** Plus Jakarta Sans (body) + Bricolage Grotesque (headings) — the
   closest free Google Fonts match to the design; swap in `index.html` +
   `tailwind.config.js` if the originals differ.
2. **Filter sheet** (food type / sort / max price) and its count badge were
   specified in the prompt but not shown in the screenshots.
3. **Coupon hidden rules** are assumed: `DHK10` = 10% (min ₹300, no cap),
   `FIRST50` = ₹50 flat (first order only, min ₹0), `FREEDEL` = free delivery
   (min ₹399). All editable in **Admin → Coupons**.
4. **First-order-by-phone** and **global coupon usage caps** cannot be safely
   enforced from the browser on the Spark plan (they would require reading
   other customers’ orders). The uid-based checks run in the browser; the
   admin visually re-checks; full enforcement arrives with Blaze
   (`docs/BLAZE_UPGRADE.md`).
5. **Phone numbers are typed at checkout** — the number is entered at
   checkout. Enabling verified OTP requires Blaze (section 6 below).
6. **Closed-store behaviour:** browsing and cart stay open; only
   *Proceed to pay* is disabled, with the real next opening time.
7. **Test data from the screenshots** (names, phones, personal UPI details)
   is intentionally **not** included anywhere.
8. The **UTR field** on the Order Done page is off by default
   (`settings.payments.askForUtr`).
9. Customer **sign-out** is shown on the Account page (signed-out visitors can
   device-local); admin sign-out is in the sidebar.
10. **Image placeholders** are generated solid-colour tiles with labels —
    replace them with the real photography before launch.

## 6. Spark-plan limitations (please read)

- **No automatic WhatsApp/push alerts while the admin panel is closed.** The
  in-panel beep, flashing title and browser Notification work only while a
  panel tab is open and “Enable alerts” was pressed (browsers block audio
  until a click). Blaze adds FCM push + WhatsApp Business API.
- **Price and coupon checks run in the browser.** Rules enforce internal
  arithmetic and bounds; the admin integrity banner catches tampering; full
  server-side price validation needs a Cloud Function (Blaze).
- **Phone numbers are entered at checkout** and saved to the profile; email is verified, phone is not OTP-verified.
- **No image upload** — paste `https://` URLs instead (or host files
  elsewhere).
- **No scheduled database exports** (see 3.11).
- **Coupon `maxTotalUses`** is checked in the admin panel only (see 4.4 above).

## 7. Security notes

- Customers = **Google or Email/Password with a verified email**
  (`isCustomer()` in the rules); admins = **Email/Password only** with an
  `admins/{uid}` document whose role is `owner` or `staff` (`isAdmin()`).
  A `removed` role grants nothing. Anonymous Auth is OFF — anonymous or
  signed-out sessions can read only the two public storefront documents
  (`menu/current`, `settings/store`).
- Orders: create-only for the owner with strict field/type/arithmetic
  validation; read = owner or admin; list = admin, or a query pinned to
  `uid == caller`; customer updates are limited to a one-time UTR while
  `payment_submitted`; **no deletes**.
- Order IDs are random (`DHK-` + 6 safe characters) and cannot be overwritten
  (create-only).
- Rate limit: one order per 20 seconds per user, enforced by a rules-level
  batch handshake (`lastOrderAt`).
- No `dangerouslySetInnerHTML` anywhere; privacy policy renders as plain
  paragraphs; all URLs (WhatsApp, UPI, maps) are encoded; CSV cells starting
  with `= + - @` are quoted against formula injection.
- Transport: HSTS, `nosniff`, `X-Frame-Options: DENY`, strict Referrer-Policy,
  a tight CSP (see `firebase.json`) and long-term caching for `/assets/**`.
- **Three rules techniques worth knowing** (all commented in
  `firestore.rules`):
  1. *History timestamps* — the Firestore SDK refuses `serverTimestamp()`
     inside arrays, so `statusHistory[].at` uses `Timestamp.now()` from the
     device; the rules accept a value that is not in the future and at most
     5 minutes old (`freshHistoryTime`). Everything else still uses
     `serverTimestamp()`/`request.time`.
  2. *Order-ID probe* — the client reads the (not-yet-existing) order ID
     before creating it to retry on collision. The `get` rule therefore
     allows a **missing** document (`resource == null`) but still requires
     the uid match for any document that exists.
  3. *Item validation without loops* — rules cannot loop, so `validItems`
     checks each element by index (the per-rule 1000-expression budget caps
     the unroll at ~24 explicit entries plus first/last). Every cart up to
     ~25 items is fully checked; larger carts still get first/last checks,
     size 1–60, qty 1–50, price 1–5000. Full per-price verification against
     `menu/current` needs Blaze (section 14 of the plan / `docs/BLAZE_UPGRADE.md`).

- **App Check (optional):** set `VITE_RECAPTCHA_SITE_KEY` in `.env`, reload
  (App Check initialises automatically), then in Firebase Console →
  **App Check → reCAPTCHA v3 → Start protecting** (use a debug token while
  developing). When you enable **enforcement** for Firestore/Auth, also add
  the Google reCAPTCHA domains to the CSP in `firebase.json`:
  `script-src https://www.google.com https://www.gstatic.com`,
  `frame-src https://www.google.com`,
  `connect-src https://www.google.com`.

### Security test checklist (Firebase Rules Playground)

Open **Firestore → Rules → Rules playground**, pick a test auth (or none) and
verify each attack is **denied**:

| # | Attack | How to simulate | Expected |
|---|---|---|---|
| 1 | Read someone else’s order | Auth: any uid; Doc: `orders/DHK-AAAA11` (owned by another uid) → **get** | denied |
| 2 | List all orders | Auth: any uid; Collection: `orders` → **list** | denied |
| 3 | List own orders | Collection `orders` with `where uid == <own uid>` → **list** | allowed |
| 4 | Change an order’s status as a customer | Auth: customer uid; Doc: `orders/<id>`; operation **update** with new `status` | denied |
| 5 | Create an order for someone else | Doc: `orders/DHK-BBBB22` with `uid: <other>` → **create** | denied |
| 6 | Overwrite an existing order ID | Doc: `orders/<existing>` → **create** | denied |
| 7 | Write `menu/current` / `settings/store` as customer | Doc: `menu/current` → **update** | denied |
| 8 | Write coupons / admins as customer | Doc: `coupons/DHK10` → **update** | denied |
| 9 | Read another user’s profile | Auth: uid A; Doc: `users/<uid B>` → **get** | denied |
| 10 | Admin-looking write from an anonymous session | Auth: anonymous token; Doc: `orders/<id>` → **update** as “admin” | denied |
| 11 | First-owner self-promotion | Auth: staff uid; Doc: `admins/<own uid>` with `role: owner` → **create/update** | denied (only an existing owner can write) |
| 12 | Bypass the order rate limit | Customer update of `users/<own uid>` setting `lastOrderAt` to an old date | denied |

## 8. Testing

```bash
npm test          # unit tests: pricing (₹900→₹960, ₹450→₹488), coupons,
                  # hours, UPI links, validators, CSV escaping, seed menu counts

# Optional end-to-end test (dev-only tool, not part of the app bundle):
# needs the emulators running + npm run dev in another terminal
npm i -D playwright && npx playwright install chromium   # once
node e2e.mjs
```

`e2e.mjs` drives the real UI against the emulators and your real security
rules: owner login → Load default menu → guest browse (home: 21 sections /
109 items / 5 best sellers) → add item → PROCEED TO PAY lands on `/login` →
email sign-up + verification via the Auth emulator → cart still intact →
order create → pay → Order Done → admin confirm → preparing → out for
delivery → delivered, plus live status updates, Team add/remove staff
checks, and rules probes (signed-out/anonymous/unverified denials,
cross-customer denials, removed-admin denial, public menu/settings reads).
It finishes with `ALL PASS` and zero console errors. Owner credentials come
from `E2E_OWNER_EMAIL` / `E2E_OWNER_PASSWORD` (local-emulator fallbacks are
documented at the top of the script); the script refuses to run unless both
emulator hosts are localhost.

## 9. Troubleshooting

| Symptom | Fix |
|---|---|
| “Firebase is not configured” banner | Copy `.env.example` → `.env`, fill the keys, restart `npm run dev`. |
| Login says *Email or password is incorrect* for a known-good password | The user exists but has no `admins/{uid}` doc → you’ll see *You are not authorised.* Create the doc (step 3.6). |
| Home shows the banner “sample data” and orders fail | Firestore rules/indexes not deployed, or signed out. Redeploy rules (3.5), sign in again. |
| `permission-denied` on orders/coupons | Rules not deployed, or the query isn’t constrained as the rules expect — redeploy `firestore.rules` and check the browser console for the failed query. |
| `failed-precondition` / index errors | Deploy indexes: `firebase deploy --only firestore:indexes`, then wait a minute for them to build. |
| Order creation denied with a rate-limit message | Wait 20 seconds and retry — one order per 20 s per user (anti-spam). |
| Admin hears no beep | Press **Enable alerts** once (browsers block sound before a click) and check the Sound toggle. |
| UPI button does nothing | The VPA is still the placeholder `YOUR_UPI_ID@bank` → set the real UPI ID in **Settings → Payments**. |
| Images do not appear | Check file names in `public/images/` (3.8) or the pasted `https://` URL. |
| CSP errors in the browser console | You added an external resource — allow it in `firebase.json` CSP (keep the rest strict) and redeploy hosting. |
| `npm run build` fails on `AdminApp` | Run from the project root (`dhk-food-app/`) after `npm install`. |

## 10. License / ownership

Code and content belong to Daily Healthy Kitchen. The privacy policy text is
a plain-language **template, not legal advice** — have it reviewed before
launch.
