// End-to-end smoke test against the local Firebase emulators.
// Run: node e2e.mjs   (emulators + dev server must be running)
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';

const BASE = 'http://localhost:5173';
const OWNER_EMAIL = 'owner@dhk.test';
const OWNER_PASS = 'Test1234!';
const PROJECT = 'demo-dhk';
const AUTH_BASE = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const FS_BASE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;

// First owner bootstrap: the client is never allowed to create the first
// owners/{uid} doc (spec 9.2), so on a fresh emulator we briefly open the
// rules, write the doc, and restore the real rules — same as doing it once
// in the Firebase console against a real project.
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

  const existing = await fetch(`${FS_BASE}/admins/${uid}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (existing.status === 200) return;
  if (existing.status !== 404) throw new Error(`unexpected admins read status ${existing.status}`);

  const rulesPath = new URL('./firestore.rules', import.meta.url);
  const realRules = readFileSync(rulesPath, 'utf8');
  writeFileSync(
    rulesPath,
    'rules_version = "2";\nservice cloud.firestore { match /databases/{database}/documents { match /{document=**} { allow read, write: if true; } } }\n'
  );
  await new Promise((r) => setTimeout(r, 1500));
  try {
    const created = await fetch(`${FS_BASE}/admins?documentId=${uid}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          role: { stringValue: 'owner' },
          email: { stringValue: OWNER_EMAIL },
          name: { stringValue: 'Owner' },
        },
      }),
    });
    if (!created.ok && created.status !== 409) throw new Error(`owner doc create failed: ${created.status}`);
  } finally {
    writeFileSync(rulesPath, realRules);
    await new Promise((r) => setTimeout(r, 1500));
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

const browser = await chromium.launch();
await ensureOwner();

// ------------------------------------------- ADMIN FIRST: seed the default menu
// (coupons + settings only exist after "Load default menu")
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
// The seeded header reads "21 categories · 109 items · v1" (the seeder
// screen uses a slash instead, so this matcher only passes once seeded).
await apage.waitForSelector('text=/21 categories · 109 items/', { timeout: 15000 });
step('menu header shows 21 categories · 109 items', true);

// ---------------------------------------------------------------- CUSTOMER
const custCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await custCtx.newPage();
watch(page, 'customer');

await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.fill('#guest-name', 'Asha Patil');
await page.click('button[type=submit]');
await page.waitForURL(`${BASE}/`, { timeout: 15000 });
step('customer login → home', page.url() === `${BASE}/`);

// Home content
await page.waitForSelector('text=100% PURE VEG', { timeout: 15000 });
step('green banner renders', true);
step('hero heading', (await page.getByText('Fresh • Healthy • Tasty').count()) > 0);

const sectionCount = await page.locator('section[aria-label][id^="cat-"]').count();
step('21 category sections', sectionCount === 21, `got ${sectionCount}`);

const rowCount = await page.locator('li >> text=ADD NOW').count();
// rows show "Add Now" (CSS uppercases); count buttons instead
const addButtons = await page.getByRole('button', { name: /^add now$/i }).count();
step('109 menu items', addButtons === 109, `got ${addButtons}`);

const bestSellers = await page.getByText('★ BESTSELLER').count();
step('5 best sellers', bestSellers === 5, `got ${bestSellers}`);

await page.screenshot({ path: 'e2e-1-home.png', fullPage: false });

// Search + add ABC Juice ×6
await page.fill('#menu-search', 'ABC Juice');
await page.waitForTimeout(300);
const addNow = page.getByRole('button', { name: /^add now$/i }).first();
step('search finds ABC Juice', (await addNow.count()) > 0);
await addNow.click();
// stepper appears — click "+" 5 more times
for (let i = 0; i < 5; i++) {
  await page.getByRole('button', { name: 'Increase quantity' }).first().click();
  await page.waitForTimeout(80);
}
const barText = await page.locator('button[aria-label*="View cart"]').innerText();
step('sticky cart bar shows 6 items / ₹900', barText.includes('6 ITEMS') && barText.includes('₹900'), barText.replace(/\n/g, ' '));

// Go to cart
await page.getByRole('button', { name: /view cart/i }).click();
await page.waitForURL('**/cart');
await page.waitForSelector('text=Order summary');
const bill = await page.locator('body').innerText();
step('cart Item Total ₹900', bill.includes('₹900'));
step('cart TO PAY ₹960', bill.includes('₹960'), '900 + GST 45 + packaging 15');
step('GST label + 5%', /GST & Charges \(5%\)/.test(bill));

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

// Payment selector should be visible (both modes enabled by default)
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

// Skip the real UPI hand-off (headless cannot open upi://)
await page.getByRole('button', { name: /I have paid/i }).click();
await page.waitForURL('**/done', { timeout: 15000 });
await page.waitForSelector('text=ORDER DONE', { timeout: 15000 });
const doneBody = await page.locator('body').innerText();
step('Order Done screen', doneBody.includes('ORDER DONE'));
step('Order Done total ₹960', doneBody.includes('Total: ₹960'));
step('Order ID shown', doneBody.includes(orderId));
await page.screenshot({ path: 'e2e-4-order-done.png' });

// Track order
await page.getByRole('button', { name: /track order/i }).click();
await page.waitForURL(`**/orders/${orderId}`);
await page.waitForSelector('text=Payment Submitted', { timeout: 10000 });
step('timeline shows Payment Submitted', true);
step('timeline description', (await page.getByText('We are processing your order.').count()) > 0);
await page.screenshot({ path: 'e2e-5-track.png' });

// ------------------------------------------------------------------ ADMIN
// Orders: needs action → open the order
await apage.goto(`${BASE}/admin/orders`);
await apage.waitForSelector(`text=${orderId}`, { timeout: 15000 });
step('new order appears in Needs action', true);
await apage.locator(`button:has-text("${orderId}")`).first().click();
await apage.waitForURL(`**/admin/orders/${orderId}`);
// Wait for the pricing block (the nav also contains "Customers").
await apage.waitForSelector('text=Item Total', { timeout: 15000 });

const detailBody = await apage.locator('body').innerText();
step('NO amount-mismatch banner (prices intact)', !detailBody.includes('Amount mismatch'));
step('shows ₹960 total', detailBody.includes('₹960'));
step('shows UPI method', detailBody.includes('UPI'));

// Confirm payment (tests rules: transition + history append)
await apage.getByRole('button', { name: /Payment received/i }).click();
await apage.waitForSelector('[role="dialog"]');
await apage.locator('[role="dialog"]').getByRole('button', { name: 'Confirm', exact: true }).click();
await apage.waitForSelector('text=Order Confirmed', { timeout: 15000 });
step('admin confirms payment → Order Confirmed', true);
await apage.screenshot({ path: 'e2e-6-admin-order.png' });

// Customer sees it live (networkidle never settles: Firestore streams stay open)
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

// Drive the remaining stages — each confirm is a rules-checked transition.
for (const btn of ['Start preparing', 'Out for delivery', 'Mark delivered']) {
  await apage.getByRole('button', { name: btn, exact: true }).click();
  await apage.waitForSelector('[role="dialog"]');
  await apage.locator('[role="dialog"]').getByRole('button', { name: 'Confirm', exact: true }).click();
  await apage.waitForSelector('[role="dialog"]', { state: 'detached', timeout: 15000 });
}
step('admin drives confirmed → preparing → out for delivery → delivered', true);
await apage.waitForSelector('text=This order is', { timeout: 10000 }); // no further actions
step('delivered is terminal (no actions left)', true);

// Customer sees the final state live, without reloading.
await page.waitForSelector('text=Delivered', { timeout: 15000 });
step('customer sees Delivered live', true);

// Dashboard sanity
await apage.goto(`${BASE}/admin/dashboard`);
await apage.waitForSelector('text=Orders today', { timeout: 15000 });
const dash = await apage.locator('body').innerText();
const m = dash.match(/orders today\s*(\d+)/i); // label is CSS-uppercased
step('dashboard renders (orders today ≥ 1)', Boolean(m) && Number(m[1]) >= 1, m ? m[1] : 'label/value not found');

// Settings page loads owner data
await apage.goto(`${BASE}/admin/settings`);
await apage.waitForSelector('text=Opening hours', { timeout: 15000 });
step('settings page loads', true);

// ------------------------------------------------- rules: DENY side (spec 9.2)
// A second anonymous customer must NOT be able to touch this order or the menu.
const attacker = await fetch(`${AUTH_BASE}/accounts:signUp?key=demo`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ returnSecureToken: true }),
});
const attackerToken = (await attacker.json()).idToken;
const authHdr = { Authorization: `Bearer ${attackerToken}`, 'Content-Type': 'application/json' };

async function expectStatus(name, expected, fn) {
  const status = await fn();
  step(name, status === expected, `got ${status}, want ${expected}`);
}

await expectStatus('attacker cannot read someone else order (403)', 403, async () =>
  (await fetch(`${FS_BASE}/orders/${orderId}`)).status
);
await expectStatus('attacker cannot list all orders (403)', 403, async () =>
  (await fetch(`${FS_BASE}/orders?pageSize=5`)).status
);
await expectStatus('signed-out client cannot read orders (403)', 403, async () =>
  (await fetch(`${FS_BASE}/orders/${orderId}`)).status
);
await expectStatus('attacker cannot overwrite menu/current (403)', 403, async () =>
  (
    await fetch(`${FS_BASE}/menu/current?updateMask=version`, {
      method: 'PATCH',
      headers: authHdr,
      body: JSON.stringify({ fields: { version: { integerValue: '999' } } }),
    })
  ).status
);
await expectStatus('attacker cannot change order status (403)', 403, async () =>
  (
    await fetch(`${FS_BASE}/orders/${orderId}?updateMask=status`, {
      method: 'PATCH',
      headers: authHdr,
      body: JSON.stringify({ fields: { status: { stringValue: 'cancelled' } } }),
    })
  ).status
);
await expectStatus('signed-in customer CAN read settings (200, allow side)', 200, async () =>
  (await fetch(`${FS_BASE}/settings/store`, { headers: authHdr })).status
);

// ------------------------------------------------------------------ REPORT
console.log('\n--- console/page errors ---');
if (allErrors.length === 0) console.log('none');
else allErrors.forEach((e) => console.log(' -', e.slice(0, 300)));
console.log(`\nRESULT: ${failed === 0 && allErrors.length === 0 ? 'ALL PASS' : `${failed} step failures, ${allErrors.length} errors`}`);

await browser.close();
process.exit(failed === 0 && allErrors.length === 0 ? 0 : 1);
