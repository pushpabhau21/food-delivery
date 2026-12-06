// End-to-end smoke test against the LOCAL Firebase emulators only.
// Run: node e2e.mjs   (emulators + dev server must be running)
//
// Safety (Part A3/C7):
// - Refuses to run unless BOTH emulator hosts are 127.0.0.1/localhost, so it
//   can never touch a real Firebase project.
// - Aborts at start-up if firestore.rules currently contains an allow-all
//   rule (left behind by a crashed bootstrap).
// - The first-owner bootstrap briefly swaps in allow-all rules and ALWAYS
//   restores the committed rules in a finally block (plus a final restore
//   in this script's own finally).
// Owner credentials come from E2E_OWNER_EMAIL / E2E_OWNER_PASSWORD. The
// fallbacks below are ONLY for the local emulator (demo project, throwaway
// users) — never reuse them anywhere real.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';

const AUTH_HOST = process.env.E2E_AUTH_HOST || '127.0.0.1';
const FS_HOST = process.env.E2E_FIRESTORE_HOST || '127.0.0.1';
for (const [name, host] of [['Auth', AUTH_HOST], ['Firestore', FS_HOST]]) {
  if (!['127.0.0.1', 'localhost'].includes(host)) {
    console.error(`REFUSING TO RUN: ${name} emulator host "${host}" is not 127.0.0.1/localhost.`);
    console.error('This script must only ever run against local emulators.');
    process.exit(2);
  }
}

const BASE = process.env.E2E_BASE_URL || 'http://localhost:5173';
const OWNER_EMAIL = process.env.E2E_OWNER_EMAIL || 'owner@dhk.test'; // LOCAL EMULATOR ONLY
const OWNER_PASS = process.env.E2E_OWNER_PASSWORD || 'Test1234!'; // LOCAL EMULATOR ONLY
const PROJECT = 'demo-dhk';
const AUTH_BASE = `http://${AUTH_HOST}:9099/identitytoolkit.googleapis.com/v1`;
const EMU_BASE = `http://${AUTH_HOST}:9099/emulator/v1/projects/${PROJECT}`;
const FS_BASE = `http://${FS_HOST}:8080/v1/projects/${PROJECT}/databases/(default)/documents`;
const FS_COMMIT = `http://${FS_HOST}:8080/v1/projects/${PROJECT}/databases/(default)/documents:commit`;

const rulesPath = new URL('./firestore.rules', import.meta.url);
const realRules = readFileSync(rulesPath, 'utf8');
if (/allow\s+read\s*,\s*write\s*:\s*if\s+true/.test(realRules)) {
  console.error('REFUSING TO RUN: firestore.rules currently contains "allow read, write: if true".');
  console.error('Restore the committed rules first (a previous bootstrap may have crashed).');
  process.exit(2);
}
let rulesRestored = false;
async function restoreRules() {
  if (rulesRestored) return;
  rulesRestored = true;
  writeFileSync(rulesPath, realRules);
  await new Promise((r) => setTimeout(r, 1500));
}

// First owner bootstrap: the client is never allowed to create the first
// admins/{uid} doc (spec 9.2), so on a fresh emulator we briefly open the
// rules, write the doc, and restore the real rules — same as doing it once
// in the Firebase console against a real project.
let ownerUid = null;
let ownerToken = null;
async function ensureOwner() {
  let res = await fetch(`${AUTH_BASE}/accounts:signUp?key=demo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: OWNER_EMAIL, password: OWNER_PASS, returnSecureToken: true }),
  });
  if (!res.ok) {
    res = await fetch(`${AUTH_BASE}/accounts:signInWithPassword?key=demo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: OWNER_EMAIL, password: OWNER_PASS, returnSecureToken: true }),
    });
    if (!res.ok) throw new Error('Could not create or sign in the owner test user');
  }
  const { localId: uid, idToken } = await res.json();
  ownerUid = uid;
  ownerToken = idToken;

  const existing = await fetch(`${FS_BASE}/admins/${uid}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (existing.status === 200) return;
  if (existing.status !== 404) throw new Error(`unexpected admins read status ${existing.status}`);

  try {
    writeFileSync(
      rulesPath,
      'rules_version = "2";\nservice cloud.firestore { match /databases/{database}/documents { match /{document=**} { allow read, write: if true; } } }\n'
    );
    rulesRestored = false;
    await new Promise((r) => setTimeout(r, 1500));
    const created = await fetch(`${FS_BASE}/admins?documentId=${uid}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          role: { stringValue: 'owner' },
          email: { stringValue: OWNER_EMAIL },
          name: { stringValue: 'Owner' },
          createdAt: { timestampValue: new Date().toISOString() },
        },
      }),
    });
    if (!created.ok && created.status !== 409) throw new Error(`owner doc create failed: ${created.status}`);
  } finally {
    await restoreRules();
  }
  console.log('[BOOTSTRAP] first owner created (rules restored)');
}

const allErrors = [];
let failed = 0;

function step(name, ok, extra = '') {
  const tag = ok ? 'PASS' : 'FAIL';
  if (!ok) failed++;
  console.log(`[${tag}] ${name}${extra ? ' — ' + extra : ''}`);
}

function watch(page, label) {
  page.on('console', (m) => {
    if (m.type() === 'error') allErrors.push(`[${label}] ${m.text()}`);
  });
  page.on('pageerror', (e) => allErrors.push(`[${label}] pageerror: ${e.message}`));
}

async function authPost(path, body) {
  const res = await fetch(`${AUTH_BASE}/${path}?key=demo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => ({})) };
}

// Verify an email/password account through the Auth emulator: trigger the
// verification email, fetch the oob code, apply it, return a fresh token.
async function verifyViaEmulator(email) {
  const signin = await authPost('accounts:signInWithPassword', { email, password: PROBE_PASS, returnSecureToken: true });
  const tok = signin.json.idToken;
  await authPost('accounts:sendOobCode', { requestType: 'VERIFY_EMAIL', email, idToken: tok });
  const list = await (await fetch(`${EMU_BASE}/oobCodes`)).json();
  const entry = (list.oobCodes || []).filter((c) => c.email === email && c.requestType === 'VERIFY_EMAIL').pop();
  if (!entry) throw new Error(`no verification oob code found for ${email}`);
  const applied = await authPost('accounts:applyOobCode', { oobCode: entry.oobCode });
  if (applied.status !== 200) throw new Error(`applyOobCode failed: ${applied.status}`);
  const fresh = await authPost('accounts:signInWithPassword', { email, password: PROBE_PASS, returnSecureToken: true });
  return fresh.json;
}

const PROBE_PASS = 'Probe1234!';
const STAFF_EMAIL = 'staff@dhk.test';
const STAFF_PASS = 'Staff1234!';
const CUSTOMER_EMAIL = 'asha@dhk.test';

// Firestore REST field helpers (Part C probes)
const sv = (v) => ({ stringValue: v });
const iv = (v) => ({ integerValue: String(v) });
const tv = (v) => ({ timestampValue: v });
const mv = (fields) => ({ mapValue: { fields } });
const lv = (values) => ({ listValue: { values } });
const nowIso = () => new Date().toISOString();

function orderFields(uid, orderId, status = 'awaiting_payment') {
  return {
    uid: sv(uid),
    orderId: sv(orderId),
    status: sv(status),
    createdAt: tv(nowIso()),
    updatedAt: tv(nowIso()),
    customer: mv({
      name: sv('Probe Customer'), phone: sv('9876543210'), location: sv('Malegaon, Maharashtra'),
      pincode: sv('423105'), address: sv('Camp Road, above SKY Bakery House'), landmark: sv('Near Bank'),
    }),
    items: lv([mv({ itemId: sv('abc-juice'), name: sv('ABC Juice'), price: iv(150), qty: iv(1) })]),
    couponCode: { nullValue: null },
    pricing: mv({ itemTotal: iv(150), discount: iv(0), gstPercent: iv(5), gst: iv(7), packaging: iv(15), delivery: iv(0), total: iv(172) }),
    payment: mv({ method: sv('upi'), upiVpa: sv('YOUR_UPI_ID@bank'), payeeName: sv('Daily Healthy Kitchen'), utr: { nullValue: null } }),
    statusHistory: lv([mv({ status: sv(status), at: tv(nowIso()), by: sv('customer'), note: { nullValue: null } })]),
    adminNote: { nullValue: null },
    rejectReason: { nullValue: null },
  };
}
const docPath = (p) => `projects/${PROJECT}/databases/(default)/documents/${p}`;

async function main() {
  const browser = await chromium.launch();
  try {
    await ensureOwner();

    // ------------------------------------------- ADMIN FIRST: seed the default menu
    const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const apage = await adminCtx.newPage();
    watch(apage, 'admin');

    await apage.goto(`${BASE}/admin/login`, { waitUntil: 'networkidle' });
    await apage.fill('#a-email', OWNER_EMAIL);
    await apage.fill('#a-pass', OWNER_PASS);
    await apage.click('button[type=submit]');
    await apage.waitForURL('**/admin/dashboard', { timeout: 15000 });
    step('admin login → dashboard', true);

    await apage.goto(`${BASE}/admin/menu`);
    await apage.waitForSelector('h1:has-text("Menu")', { timeout: 15000 });
    const loadBtn = apage.getByRole('button', { name: 'Load default menu' });
    try {
      await loadBtn.waitFor({ state: 'visible', timeout: 8000 });
      await loadBtn.click();
      step('Load default menu pressed', true);
    } catch {
      step('menu already seeded', true);
    }
    await apage.waitForSelector('text=/21 categories · 109 items/', { timeout: 15000 });
    step('menu header shows 21 categories · 109 items', true);

    // ------------------------------------------- TEAM (Part A4): add staff via UI
    const staffSignup = await authPost('accounts:signUp', { email: STAFF_EMAIL, password: STAFF_PASS, returnSecureToken: true });
    let staffUid = staffSignup.json.localId;
    if (!staffUid) {
      const si = await authPost('accounts:signInWithPassword', { email: STAFF_EMAIL, password: STAFF_PASS, returnSecureToken: true });
      staffUid = si.json.localId;
    }
    step('staff auth user exists for Team test', Boolean(staffUid));

    await apage.goto(`${BASE}/admin/team`);
    await apage.waitForSelector('h1:has-text("Team")', { timeout: 15000 });
    await apage.fill('#t-uid', staffUid);
    await apage.fill('#t-email', STAFF_EMAIL);
    await apage.fill('#t-name', 'Staff Member');
    await apage.locator('#t-role').selectOption('staff');
    await apage.getByRole('button', { name: 'Add member' }).click();
    await apage.waitForSelector(`text=${staffUid}`, { timeout: 15000 });
    step('owner adds staff via Team page (setDoc create)', true);

    // Owner cannot remove themselves: own Remove button must be disabled.
    const ownerRow = apage.locator('li', { hasText: ownerUid });
    const ownerRemove = ownerRow.getByRole('button', { name: 'Remove' });
    step('owner Remove button disabled for self', await ownerRemove.isDisabled());

    // Staff: can open Orders, cannot open Settings/Menu/Team.
    const staffCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const spage = await staffCtx.newPage();
    watch(spage, 'staff');
    await spage.goto(`${BASE}/admin/login`, { waitUntil: 'networkidle' });
    await spage.fill('#a-email', STAFF_EMAIL);
    await spage.fill('#a-pass', STAFF_PASS);
    await spage.click('button[type=submit]');
    await spage.waitForURL('**/admin/dashboard', { timeout: 15000 });
    step('staff login → dashboard', true);
    await spage.goto(`${BASE}/admin/orders`);
    await spage.waitForSelector('h1:has-text("Orders")', { timeout: 15000 });
    step('staff can open Orders', true);
    for (const p of ['settings', 'menu', 'team']) {
      await spage.goto(`${BASE}/admin/${p}`);
      await spage.waitForURL('**/admin/dashboard', { timeout: 15000 });
      step(`staff is redirected away from /admin/${p}`, true);
    }

    // Owner removes staff; removed staff is denied by the rules immediately.
    await apage.goto(`${BASE}/admin/team`);
    await apage.waitForSelector(`text=${staffUid}`, { timeout: 15000 });
    const staffRow = apage.locator('li', { hasText: staffUid });
    await staffRow.getByRole('button', { name: 'Remove' }).click();
    await apage.waitForTimeout(800);
    const staffRoleVal = await apage.locator('li', { hasText: staffUid }).locator('select').inputValue();
    step('owner removes staff (role=removed)', staffRoleVal === 'removed', `got ${staffRoleVal}`);

    const staffSignin = await authPost('accounts:signInWithPassword', { email: STAFF_EMAIL, password: STAFF_PASS, returnSecureToken: true });
    const staffToken = staffSignin.json.idToken;
    const removedRead = await fetch(`${FS_BASE}/orders?pageSize=5`, { headers: { Authorization: `Bearer ${staffToken}` } });
    step('removed staff read orders DENIED by rules (403)', removedRead.status === 403, `got ${removedRead.status}`);

    // Rules: owner cannot demote themselves via REST either.
    const selfDemote = await fetch(`${FS_BASE}/admins/${ownerUid}?updateMask=role`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${ownerToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { role: sv('staff') } }),
    });
    step('owner cannot demote themselves (403)', selfDemote.status === 403, `got ${selfDemote.status}`);

    // ---------------------------------------------------------------- CUSTOMER (guest browse)
    const custCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await custCtx.newPage();
    watch(page, 'customer');

    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=100% PURE VEG', { timeout: 15000 });
    step('guest opens Home without login', true);
    step('header shows Login pill for guest', (await page.getByRole('button', { name: 'Login' }).count()) > 0);

    // Guest tapping ORDERS in the bottom nav lands on /login.
    await page.getByRole('link', { name: /ORDERS/i }).click();
    await page.waitForURL('**/login', { timeout: 15000 });
    step('guest ORDERS tab → /login', true);
    await page.getByRole('link', { name: 'Continue browsing the menu' }).click();
    await page.waitForURL(`${BASE}/`, { timeout: 15000 });
    step('guest can continue browsing the menu', true);

    const sectionCount = await page.locator('section[aria-label][id^="cat-"]').count();
    step('21 category sections', sectionCount === 21, `got ${sectionCount}`);
    const addButtons = await page.getByRole('button', { name: /^add now$/i }).count();
    step('109 menu items', addButtons === 109, `got ${addButtons}`);
    const bestSellers = await page.getByText('★ BESTSELLER').count();
    step('5 best sellers', bestSellers === 5, `got ${bestSellers}`);
    await page.screenshot({ path: 'e2e-1-home.png', fullPage: false });

    // Search + add ABC Juice ×6 as a guest
    await page.fill('#menu-search', 'ABC Juice');
    await page.waitForTimeout(300);
    const addNow = page.getByRole('button', { name: /^add now$/i }).first();
    step('search finds ABC Juice', (await addNow.count()) > 0);
    await addNow.click();
    for (let i = 0; i < 5; i++) {
      await page.getByRole('button', { name: 'Increase quantity' }).first().click();
      await page.waitForTimeout(80);
    }
    const barText = await page.locator('button[aria-label*="View cart"]').innerText();
    step('sticky cart bar shows 6 items / ₹900', barText.includes('6 ITEMS') && barText.includes('₹900'), barText.replace(/\n/g, ' '));

    // Guest presses PROCEED TO PAY → /login (cart survives in localStorage)
    await page.getByRole('button', { name: /view cart/i }).click();
    await page.waitForURL('**/cart');
    await page.waitForSelector('text=Order summary');
    await page.getByRole('button', { name: /PROCEED TO PAY/i }).click();
    await page.waitForURL('**/login', { timeout: 15000 });
    step('guest PROCEED TO PAY → /login', true);

    // Sign up (Create account tab), then verify via the Auth emulator.
    await page.getByRole('tab', { name: 'Create account' }).click();
    await page.fill('#signup-name', 'Asha Patil');
    await page.fill('#signup-email', CUSTOMER_EMAIL);
    await page.fill('#signup-password', 'Customer123!');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForSelector('text=Verify your email', { timeout: 20000 });
    step('verify-email screen after sign-up', true);

    const list = await (await fetch(`${EMU_BASE}/oobCodes`)).json();
    const entry = (list.oobCodes || []).filter((c) => c.email === CUSTOMER_EMAIL && c.requestType === 'VERIFY_EMAIL').pop();
    step('verification oob code issued by emulator', Boolean(entry));
    const applied = await authPost('accounts:applyOobCode', { oobCode: entry.oobCode });
    step('verification link applied', applied.status === 200, `got ${applied.status}`);

    await page.getByRole('button', { name: 'I have verified' }).click();
    await page.waitForURL('**/cart', { timeout: 20000 });
    step('after verification → back to cart (state.from)', true);
    const cartAfter = await page.locator('body').innerText();
    step('cart still contains ABC Juice ×6 after login', cartAfter.includes('ABC JUICE') && cartAfter.includes('₹900'));
    step('cart TO PAY ₹960', cartAfter.includes('₹960'), '900 + GST 45 + packaging 15');

    // Coupon DHK10 (10% above ₹300) → −₹90, then remove
    await page.fill('#coupon-code', 'DHK10');
    await page.getByRole('button', { name: 'APPLY' }).click();
    try {
      await page.waitForSelector('text=Discount (DHK10)', { timeout: 10000 });
    } catch {
      const err = await page.locator('[role="alert"]').allInnerTexts().catch(() => []);
      console.log('DEBUG coupon alerts:', JSON.stringify(err));
    }
    const afterCoupon = await page.locator('body').innerText();
    step('coupon applies −₹90', afterCoupon.includes('−₹90'));
    step('TO PAY with coupon ₹866', afterCoupon.includes('₹866'));
    await page.getByRole('button', { name: 'Remove' }).click();
    await page.waitForTimeout(400);
    step('coupon removal restores ₹960', (await page.locator('body').innerText()).includes('₹960'));

    // Customer details
    await page.fill('#c-phone', '9876543210');
    await page.fill('#c-pincode', '423105');
    await page.fill('#c-address', 'Camp Road, above SKY Bakery House, Vardhaman Nagar');
    await page.fill('#c-landmark', 'Near Bank of Baroda');

    const upiOption = page.getByRole('button', { name: 'Pay online (UPI)' });
    step('payment selector visible when both modes on', (await upiOption.count()) > 0);

    await page.getByRole('button', { name: /PROCEED TO PAY/i }).click();
    try {
      await page.waitForURL('**/pay/**', { timeout: 20000 });
    } catch {
      await page.waitForTimeout(2500);
      console.log('DEBUG url after proceed:', page.url());
      console.log('DEBUG alerts:', JSON.stringify(await page.locator('[role="alert"], [role="status"]').allInnerTexts().catch(() => [])));
      console.log('DEBUG errors so far:', JSON.stringify(allErrors.slice(-6)));
      throw new Error('proceed failed');
    }
    const payUrl = page.url();
    const orderId = payUrl.match(/pay\/(DHK-[A-Z0-9]{6})/)?.[1];
    step('order created with DHK- id', Boolean(orderId), orderId || payUrl);

    try {
      await page.waitForSelector('text=Pay securely', { timeout: 15000 });
    } catch {
      console.log('DEBUG pay url:', page.url());
      console.log('DEBUG pay body:', (await page.locator('body').innerText()).slice(0, 800));
      console.log('DEBUG pay errors:', JSON.stringify(allErrors.slice(-5)));
      throw new Error('pay page failed');
    }
    const payBody = await page.locator('body').innerText();
    step('pay page shows ₹960', payBody.includes('₹960'));
    step('UPI placeholder handled (demo VPA)', payBody.includes('YOUR_UPI_ID@bank') || payBody.includes('demo'));

    // Pay page must NOT auto-navigate away before the customer confirms.
    await page.waitForTimeout(3000);
    step('pay page does not auto-navigate', page.url().includes(`/pay/${orderId}`));

    await page.getByRole('button', { name: /I HAVE PAID/i }).click();
    await page.getByRole('button', { name: /^SKIP$/i }).click();
    await page.waitForURL('**/done', { timeout: 15000 });
    await page.waitForSelector('text=PAYMENT SUBMITTED', { timeout: 15000 });
    const doneBody = await page.locator('body').innerText();
    step('Order Done screen (prepaid)', doneBody.includes('PAYMENT SUBMITTED'));
    step('Order Done total ₹960', doneBody.includes('Total: ₹960'));
    step('Order ID shown', doneBody.includes(orderId));
    await page.screenshot({ path: 'e2e-4-order-done.png' });

    await page.getByRole('button', { name: /track order/i }).click();
    await page.waitForURL(`**/orders/${orderId}`);
    await page.waitForSelector('text=Payment Submitted', { timeout: 10000 });
    step('timeline shows Payment Submitted', true);
    step('timeline description', (await page.getByText('We are processing your order.').count()) > 0);
    await page.screenshot({ path: 'e2e-5-track.png' });

    // The signed-in customer's uid (for cross-customer probes)
    const custSignin = await authPost('accounts:signInWithPassword', { email: CUSTOMER_EMAIL, password: 'Customer123!', returnSecureToken: true });
    const custUid = custSignin.json.localId;
    const custToken = custSignin.json.idToken;

    // ------------------------------------------------------------------ ADMIN flow
    await apage.goto(`${BASE}/admin/orders`);
    await apage.waitForSelector(`text=${orderId}`, { timeout: 15000 });
    step('new order appears in Needs action', true);
    await apage.locator(`button:has-text("${orderId}")`).first().click();
    await apage.waitForURL(`**/admin/orders/${orderId}`);
    await apage.waitForSelector('text=Item Total', { timeout: 15000 });
    const detailBody = await apage.locator('body').innerText();
    step('NO amount-mismatch banner (prices intact)', !detailBody.includes('Amount mismatch'));
    step('shows ₹960 total', detailBody.includes('₹960'));
    step('shows UPI method', detailBody.includes('UPI'));

    await apage.getByRole('button', { name: /Payment received/i }).click();
    await apage.waitForSelector('[role="dialog"]');
    await apage.locator('[role="dialog"]').getByRole('button', { name: 'Confirm', exact: true }).click();
    await apage.waitForSelector('text=Order Confirmed', { timeout: 15000 });
    step('admin confirms payment → Order Confirmed', true);
    await apage.screenshot({ path: 'e2e-6-admin-order.png' });

    await page.reload({ waitUntil: 'domcontentloaded' });
    try {
      await page.waitForSelector('text=Order Confirmed', { timeout: 15000 });
    } catch {
      console.log('DEBUG customer url:', page.url());
      console.log('DEBUG customer body:', (await page.locator('body').innerText()).slice(0, 900));
      console.log('DEBUG customer errors:', JSON.stringify(allErrors.slice(-4)));
      throw new Error('live status update failed');
    }
    step('customer sees Order Confirmed live', true);

    for (const btn of ['Start preparing', 'Out for delivery', 'Mark delivered']) {
      await apage.getByRole('button', { name: btn, exact: true }).click();
      await apage.waitForSelector('[role="dialog"]');
      await apage.locator('[role="dialog"]').getByRole('button', { name: 'Confirm', exact: true }).click();
      await apage.waitForSelector('[role="dialog"]', { state: 'detached', timeout: 15000 });
    }
    step('admin drives confirmed → preparing → out for delivery → delivered', true);
    await apage.waitForSelector('text=This order is', { timeout: 10000 });
    step('delivered is terminal (no actions left)', true);
    await page.waitForSelector('text=Delivered', { timeout: 15000 });
    step('customer sees Delivered live', true);

    await apage.goto(`${BASE}/admin/dashboard`);
    await apage.waitForSelector('text=Orders today', { timeout: 15000 });
    const dash = await apage.locator('body').innerText();
    const m = dash.match(/orders today\s*(\d+)/i);
    step('dashboard renders (orders today ≥ 1)', Boolean(m) && Number(m[1]) >= 1, m ? m[1] : 'label/value not found');

    await apage.goto(`${BASE}/admin/settings`);
    await apage.waitForSelector('text=Opening hours', { timeout: 15000 });
    step('settings page loads (owner)', true);

    // ------------------------------------------------- RULES PROBES (Part C7)
    async function expectStatus(name, expected, fn) {
      const status = await fn();
      step(name, status === expected, `got ${status}, want ${expected}`);
    }
    const hdr = (t) => ({ Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' });

    // Signed-out: public storefront reads allowed, everything else denied.
    await expectStatus('signed-out CAN read menu/current (200, public)', 200, async () => (await fetch(`${FS_BASE}/menu/current`)).status);
    await expectStatus('signed-out CAN read settings/store (200, public)', 200, async () => (await fetch(`${FS_BASE}/settings/store`)).status);
    await expectStatus('signed-out cannot read orders (403)', 403, async () => (await fetch(`${FS_BASE}/orders/${orderId}`)).status);
    await expectStatus('signed-out cannot read users (403)', 403, async () => (await fetch(`${FS_BASE}/users/${custUid}`)).status);
    await expectStatus('signed-out cannot read coupons (403)', 403, async () => (await fetch(`${FS_BASE}/coupons/DHK10`)).status);

    // Anonymous emulator user: denied profile + order creation.
    const anon = await authPost('accounts:signUp', { returnSecureToken: true });
    const anonToken = anon.json.idToken;
    const anonUid = anon.json.localId;
    await expectStatus('anonymous cannot create users/{uid} (403)', 403, async () =>
      (await fetch(`${FS_BASE}/users?documentId=${anonUid}`, {
        method: 'POST', headers: hdr(anonToken),
        body: JSON.stringify({ fields: { name: sv('Anon'), phone: sv(''), email: sv(''), preferences: mv({ jain: { booleanValue: false } }), createdAt: tv(nowIso()) } }),
      })).status);
    await expectStatus('anonymous cannot create an order (403)', 403, async () =>
      (await fetch(`${FS_BASE}/orders?documentId=DHK-ABC234`, {
        method: 'POST', headers: hdr(anonToken),
        body: JSON.stringify({ fields: orderFields(anonUid, 'DHK-ABC234') }),
      })).status);

    // Probe customer: unverified denied → verified allowed (same order body).
    const probeSignup = await authPost('accounts:signUp', { email: 'probe@dhk.test', password: PROBE_PASS, returnSecureToken: true });
    let probeUid = probeSignup.json.localId;
    let probeToken = probeSignup.json.idToken;
    if (!probeUid) {
      const si = await authPost('accounts:signInWithPassword', { email: 'probe@dhk.test', password: PROBE_PASS, returnSecureToken: true });
      probeUid = si.json.localId; probeToken = si.json.idToken;
    }
    const probeOrderId = 'DHK-PQRST2'; // DHK- + 6 safe chars
    await expectStatus('unverified email user cannot create an order (403)', 403, async () =>
      (await fetch(`${FS_BASE}/orders?documentId=${probeOrderId}`, {
        method: 'POST', headers: hdr(probeToken),
        body: JSON.stringify({ fields: orderFields(probeUid, probeOrderId) }),
      })).status);

    const verified = await verifyViaEmulator('probe@dhk.test');
    probeToken = verified.idToken;
    step('probe email verified via emulator oob code', Boolean(probeToken));

    // Verified customer creates own profile with own email (batch + server time)…
    const profileCommit = await fetch(FS_COMMIT, {
      method: 'POST', headers: hdr(probeToken),
      body: JSON.stringify({
        writes: [{
          update: {
            name: docPath(`users/${probeUid}`),
            fields: {
              name: sv('Probe Customer'), phone: sv(''), email: sv('probe@dhk.test'),
              preferences: mv({ jain: { booleanValue: false } }), createdAt: tv(nowIso()),
            },
          },
          transform: { document: docPath(`users/${probeUid}`), fieldTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }] },
          currentDocument: { exists: false },
        }],
      }),
    });
    step('verified customer CAN create profile with own email (200)', profileCommit.status === 200, `got ${profileCommit.status}`);

    // …but cannot store a different email.
    await expectStatus('customer cannot change profile email to a different email (403)', 403, async () =>
      (await fetch(`${FS_BASE}/users/${probeUid}?updateMask=email`, {
        method: 'PATCH', headers: hdr(probeToken),
        body: JSON.stringify({ fields: { email: sv('other@example.com') } }),
      })).status);

    // The same order is now ALLOWED (batch: order + lastOrderAt handshake).
    const orderCommit = await fetch(FS_COMMIT, {
      method: 'POST', headers: hdr(probeToken),
      body: JSON.stringify({
        writes: [
          {
            update: { name: docPath(`orders/${probeOrderId}`), fields: orderFields(probeUid, probeOrderId) },
            transform: {
              document: docPath(`orders/${probeOrderId}`),
              fieldTransforms: [
                { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
                { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
              ],
            },
            currentDocument: { exists: false },
          },
          {
            update: { name: docPath(`users/${probeUid}`), fields: {} },
            transform: { document: docPath(`users/${probeUid}`), fieldTransforms: [{ fieldPath: 'lastOrderAt', setToServerValue: 'REQUEST_TIME' }] },
          },
        ],
      }),
    });
    step('verified customer CAN create the same order (200)', orderCommit.status === 200, `got ${orderCommit.status}`);

    // Bad UTR (not 12 digits) on awaiting_payment → payment_submitted is denied (403)
    const badUtrConfirm = await fetch(FS_COMMIT, {
      method: 'POST', headers: hdr(probeToken),
      body: JSON.stringify({
        writes: [{
          update: {
            name: docPath(`orders/${probeOrderId}`),
            fields: {
              ...orderFields(probeUid, probeOrderId, 'payment_submitted'),
              payment: mv({ method: sv('upi'), upiVpa: sv('YOUR_UPI_ID@bank'), payeeName: sv('Daily Healthy Kitchen'), utr: sv('12345') }),
              statusHistory: lv([
                mv({ status: sv('awaiting_payment'), at: tv(nowIso()), by: sv('customer'), note: { nullValue: null } }),
                mv({ status: sv('payment_submitted'), at: tv(nowIso()), by: sv('customer'), note: { nullValue: null } }),
              ]),
            },
          },
          updateMask: { fieldPaths: ['status', 'payment', 'statusHistory', 'updatedAt'] },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        }],
      }),
    });
    step('bad UTR on confirm payment denied (403)', badUtrConfirm.status === 403, `got ${badUtrConfirm.status}`);

    // Customer cannot jump straight to confirmed or delivered (403)
    for (const badStatus of ['confirmed', 'delivered']) {
      const jumpRes = await fetch(FS_COMMIT, {
        method: 'POST', headers: hdr(probeToken),
        body: JSON.stringify({
          writes: [{
            update: {
              name: docPath(`orders/${probeOrderId}`),
              fields: {
                ...orderFields(probeUid, probeOrderId, badStatus),
                statusHistory: lv([
                  mv({ status: sv('awaiting_payment'), at: tv(nowIso()), by: sv('customer'), note: { nullValue: null } }),
                  mv({ status: sv(badStatus), at: tv(nowIso()), by: sv('customer'), note: { nullValue: null } }),
                ]),
              },
            },
            updateMask: { fieldPaths: ['status', 'statusHistory', 'updatedAt'] },
            updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
          }],
        }),
      });
      step(`customer cannot jump to ${badStatus} (403)`, jumpRes.status === 403, `got ${jumpRes.status}`);
    }

    // Customer confirms awaiting_payment → payment_submitted (200)
    const confirmRes = await fetch(FS_COMMIT, {
      method: 'POST', headers: hdr(probeToken),
      body: JSON.stringify({
        writes: [{
          update: {
            name: docPath(`orders/${probeOrderId}`),
            fields: {
              ...orderFields(probeUid, probeOrderId, 'payment_submitted'),
              payment: mv({ method: sv('upi'), upiVpa: sv('YOUR_UPI_ID@bank'), payeeName: sv('Daily Healthy Kitchen'), utr: sv('415212345678') }),
              statusHistory: lv([
                mv({ status: sv('awaiting_payment'), at: tv(nowIso()), by: sv('customer'), note: { nullValue: null } }),
                mv({ status: sv('payment_submitted'), at: tv(nowIso()), by: sv('customer'), note: { nullValue: null } }),
              ]),
            },
          },
          updateMask: { fieldPaths: ['status', 'payment', 'statusHistory', 'updatedAt'] },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        }],
      }),
    });
    step('customer confirms awaiting_payment → payment_submitted (200)', confirmRes.status === 200, `got ${confirmRes.status}`);

    // Cancelling a payment_submitted order by customer is denied (403)
    const cancelSubmittedRes = await fetch(FS_COMMIT, {
      method: 'POST', headers: hdr(probeToken),
      body: JSON.stringify({
        writes: [{
          update: {
            name: docPath(`orders/${probeOrderId}`),
            fields: {
              ...orderFields(probeUid, probeOrderId, 'cancelled'),
              statusHistory: lv([
                mv({ status: sv('awaiting_payment'), at: tv(nowIso()), by: sv('customer'), note: { nullValue: null } }),
                mv({ status: sv('payment_submitted'), at: tv(nowIso()), by: sv('customer'), note: { nullValue: null } }),
                mv({ status: sv('cancelled'), at: tv(nowIso()), by: sv('customer'), note: { nullValue: null } }),
              ]),
            },
          },
          updateMask: { fieldPaths: ['status', 'statusHistory', 'updatedAt'] },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        }],
      }),
    });
    step('customer cannot cancel payment_submitted order (403)', cancelSubmittedRes.status === 403, `got ${cancelSubmittedRes.status}`);

    // Cross-customer isolation.
    await expectStatus('customer A (probe) cannot read customer B order (403)', 403, async () =>
      (await fetch(`${FS_BASE}/orders/${orderId}`, { headers: hdr(probeToken) })).status);
    await expectStatus('customer A cannot read customer B profile (403)', 403, async () =>
      (await fetch(`${FS_BASE}/users/${custUid}`, { headers: hdr(probeToken) })).status);
    await expectStatus('customer CAN read own profile (200)', 200, async () =>
      (await fetch(`${FS_BASE}/users/${custUid}`, { headers: hdr(custToken) })).status);
    await expectStatus('customer cannot overwrite menu/current (403)', 403, async () =>
      (await fetch(`${FS_BASE}/menu/current?updateMask=version`, {
        method: 'PATCH', headers: hdr(probeToken),
        body: JSON.stringify({ fields: { version: iv(999) } }),
      })).status);
    await expectStatus('owner still reads orders (200)', 200, async () =>
      (await fetch(`${FS_BASE}/orders/${orderId}`, { headers: hdr(ownerToken) })).status);

    await staffCtx.close();
    await custCtx.close();
    await adminCtx.close();
  } finally {
    await browser.close().catch(() => {});
    await restoreRules();
  }
}

let mainError = null;
try {
  await main();
} catch (err) {
  mainError = err;
  console.error('E2E crashed:', err?.message || err);
} finally {
  await restoreRules();
}

console.log('\n--- console/page errors ---');
if (allErrors.length === 0) console.log('none');
else allErrors.forEach((e) => console.log(' -', e.slice(0, 300)));
console.log(`\nRESULT: ${failed === 0 && !mainError && allErrors.length === 0 ? 'ALL PASS' : `${failed} step failures, ${allErrors.length} errors${mainError ? ', crashed: ' + mainError.message : ''}`}`);
process.exit(failed === 0 && !mainError && allErrors.length === 0 ? 0 : 1);
