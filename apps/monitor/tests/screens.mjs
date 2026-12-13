// Playwright is installed with the toolchain rather than in this app, so it
// is required the CommonJS way: an ESM import does not look where it lives.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

// Monitor's own eyes. Serve the build on 4180 (npm run preview -- --port 4180)
// and run this: it signs in, walks every screen at phone and desktop width in
// both themes, and says whether anything threw.
const b = await chromium.launch();

const now = new Date();
const mins = (n) => new Date(now.getTime() - n * 60000).toISOString();
const days_ago = (n) => new Date(now.getTime() - n * 86400000).toISOString().slice(0, 10);
const TODAY = days_ago(0);

const SUMMARY = {
  ok: true,
  business: { id: "b1", name: "AS Computers", ownerName: "Joshua Akintunde" },
  stats: { connectedDevices: 3, devicesNeedingAttention: 1, salesToday: 12, openRepairs: 4, lowStock: 2 },
  branches: [
    { id: "br1", name: "Main Office", salesToday: 7,
      devices: [{ id: "d1", role: "manager", edition: "enterprise", lastSeenAt: mins(1), online: true }] },
    { id: "br2", name: "Iyanganku Branch", salesToday: 5,
      devices: [{ id: "d2", role: "manager", edition: "business", lastSeenAt: mins(3), online: true },
                { id: "d3", role: "worker", edition: "business", lastSeenAt: mins(2), online: true }] },
    { id: "br3", name: "Workshop", salesToday: 0,
      devices: [{ id: "d4", role: "worker", edition: "business", lastSeenAt: mins(190), online: false }] },
  ],
  // What the owner has to do something about.
  owed: [
    { id: "o1", customer: "Bola Adeyemi", amount: 18500, since: days_ago(9), branch: "Main Office", number: "INV-00039", phone: "+2348012345678" },
    { id: "o2", customer: "Chidi Okafor", amount: 4000, since: days_ago(2), branch: "Iyanganku Branch", number: "INV-00041", phone: "+2348098765432" },
  ],
  uncollected: [
    { id: "u1", customer: "Ngozi E.", device: "HP Pavilion", since: days_ago(5), branch: "Workshop", number: "RPR-0112", phone: "+2348033344455" },
  ],
  recentSales: [
    { id: "s1", at: mins(6), by: "Tunde", branch: "Main Office", customer: "Bola Adeyemi", total: 45000, paymentStatus: "Paid", firstItem: "Laptop Charger", firstQty: 1, itemCount: 2 },
    { id: "s2", at: mins(64), by: "Amaka", branch: "Iyanganku Branch", customer: "Walk-in", total: 12500, paymentStatus: "Part paid", firstItem: "Keyboard", firstQty: 2, itemCount: 2 },
    { id: "s3", at: mins(180), by: "Tunde", branch: "Main Office", total: 8000, paymentStatus: "Paid", firstItem: "Mouse", firstQty: 1, itemCount: 1 },
  ],
  activity: [
    { id: "a1", at: mins(6),  branch: "Main Office",       message: "Sale recorded — ₦45,000", type: "sale" },
    { id: "a2", at: mins(33), branch: "Iyanganku Branch",  message: "Low stock: Laptop Charger", type: "inventory" },
    { id: "a3", at: mins(58), branch: "Main Office",       message: "Repair marked ready",      type: "repair" },
    { id: "a4", at: mins(95), branch: "Workshop",          message: "Device went offline",      type: "alert" },
    { id: "a5", at: mins(140),branch: "Iyanganku Branch",  message: "New customer added",       type: "customer" },
  ],
};

// The figures every screen now reads: a fortnight of days, per branch.
const DAYS = [];
for (let i = 0; i < 14; i += 1) {
  const day = days_ago(i);
  const wave = [1, 0.7, 1.3, 0.9, 1.6, 1.1, 0.4][i % 7];
  DAYS.push({ day, branch: "br1", revenue: Math.round(62000 * wave), profit: Math.round(17000 * wave), sales: 4, repairs: 1, salesRevenue: Math.round(55000 * wave), repairRevenue: Math.round(7000 * wave) });
  DAYS.push({ day, branch: "br2", revenue: Math.round(41000 * wave), profit: Math.round(9500 * wave), sales: 3, repairs: 0, salesRevenue: Math.round(41000 * wave), repairRevenue: 0 });
  DAYS.push({ day, branch: "br3", revenue: Math.round(9000 * wave), profit: Math.round(2200 * wave), sales: 1, repairs: 2, salesRevenue: Math.round(4000 * wave), repairRevenue: Math.round(5000 * wave) });
}
const INSIGHTS = {
  ok: true,
  today: TODAY,
  days: DAYS,
  branches: [{ id: "br1", name: "Main Office" }, { id: "br2", name: "Iyanganku Branch" }, { id: "br3", name: "Workshop" }],
  owed: [
    { customer: "Bola Adeyemi", amount: 18500, since: days_ago(9), branch: "br1", kind: "sale", number: "INV-00039" },
    { customer: "Chidi Okafor", amount: 4000, since: days_ago(2), branch: "br2", kind: "sale", number: "INV-00041" },
  ],
  repairs: [
    { branch: "br1", open: 3, ready: 1, today: 1 },
    { branch: "br3", open: 1, ready: 0, today: 0 },
  ],
  lowStock: [
    { name: "Laptop Charger", stock: 2, branch: "br2" },
    { name: "HDMI Cable", stock: 0, branch: "br1" },
  ],
  top: [
    { name: "Laptop Charger", qty: 34, revenue: 238000 },
    { name: "Keyboard", qty: 21, revenue: 157500 },
    { name: "Mouse", qty: 18, revenue: 72000 },
  ],
};

const BRANCH = {
  ok: true,
  records: [
    { id: "s1", at: mins(6),  payload: { invoice: "INV-00042", customerName: "Bola A.", total: 45000 } },
    { id: "s2", at: mins(64), payload: { invoice: "INV-00041", customerName: "Walk-in", total: 12500 } },
    { id: "s3", at: mins(180),payload: { invoice: "INV-00040", customerName: "Chidi O.", total: 8000 } },
  ],
};

function wire(p) {
  return p.route("**/functions/v1/hq-data", (r) => {
    const body = JSON.parse(r.request().postData() || "{}");
    const data =
      body.action === "branch" ? BRANCH
      : body.action === "insights" ? INSIGHTS
      : body.action === "logout" ? { ok: true }
      : SUMMARY;
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(data) });
  });
}

async function page({ token = "tok", wide = false, dark = false, tour = true } = {}) {
  const p = await b.newPage({
    viewport: wide ? { width: 1440, height: 1000 } : { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  // Capacitor's web Preferences prefixes its keys, so seed both: the app
  // reads through Preferences, the plain key is the fallback path.
  await p.addInitScript(([t, isDark, skipTour]) => {
    try {
      localStorage.setItem("CapacitorStorage.techdesk_monitor_session", t);
      localStorage.setItem("techdesk_monitor_session", t);
      localStorage.setItem("techdesk_monitor_theme", isDark ? "dark" : "light");
      // The tour and the daily summary each cover the screen; the shots that
      // want the screen itself turn them off.
      if (skipTour) {
        localStorage.setItem("techdesk_monitor_tour_done", "1");
        localStorage.setItem("techdesk_monitor_brief_off", "1");
      }
    } catch {}
  }, [token, dark, tour]);
  await wire(p);
  await p.route("**/functions/v1/hq-login-start", (r) => r.fulfill({ status: 200,
    contentType: "application/json", body: JSON.stringify({ ok: true, phone: "+234 801 *** 5678" }) }));
  await p.route("**/functions/v1/hq-login-verify", (r) => r.fulfill({ status: 200,
    contentType: "application/json", body: JSON.stringify({ ok: true, token: "tok" }) }));
  await p.goto("http://127.0.0.1:4180/");
  await p.waitForTimeout(1400);
  return p;
}

const errs = [];
const note = (m) => errs.push(m);

// Anything wider than the window is a bug on a phone.
async function noOverflow(p, where) {
  const over = await p.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out = [];
    document.querySelectorAll("*").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && (r.right > vw + 1 || r.left < -1)) {
        out.push(`${el.tagName}.${String(el.className).slice(0, 40)} ${Math.round(r.left)}..${Math.round(r.right)}`);
      }
    });
    return { vw, scrollW: document.documentElement.scrollWidth, out: out.slice(0, 6) };
  });
  if (over.scrollW > over.vw + 1) note(`${where}: page scrolls sideways (${over.scrollW} > ${over.vw}) ${JSON.stringify(over.out)}`);
}

// login
{
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  p.on("pageerror", (e) => note(String(e)));
  await p.route("**/functions/v1/hq-login-start", (r) => r.fulfill({ status: 200,
    contentType: "application/json", body: JSON.stringify({ ok: true, phone: "+234 801 *** 5678" }) }));
  await p.goto("http://127.0.0.1:4180/");
  await p.waitForTimeout(900);
  await p.screenshot({ path: "mon-login.png" });
  await p.fill('#hq-identifier', "08012345678");
  await p.locator('button[type="submit"]').click();
  await p.waitForTimeout(600);
  await p.screenshot({ path: "mon-login-code.png" });
  await p.close();
}
// login by email -- the HQ that signed up with no phone on file at all
// needs a real way back in, not just the field that assumes a phone exists
{
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  p.on("pageerror", (e) => note(String(e)));
  let sentBody = null;
  await p.route("**/functions/v1/hq-login-start", (r) => {
    sentBody = JSON.parse(r.request().postData() || "{}");
    r.fulfill({ status: 200, contentType: "application/json",
      body: JSON.stringify({ ok: true, email: "o***n@example.com" }) });
  });
  await p.goto("http://127.0.0.1:4180/");
  await p.waitForTimeout(900);
  await p.fill('#hq-identifier', "owner@example.com");
  await p.locator('button[type="submit"]').click();
  await p.waitForTimeout(600);
  if (!sentBody || sentBody.identityEmail !== "owner@example.com" || "phone" in sentBody) {
    note(`login-by-email sent the wrong body: ${JSON.stringify(sentBody)}`);
  }
  const sentToText = await p.locator("b.text-ink").textContent().catch(() => null);
  if (sentToText !== "o***n@example.com") {
    note(`login-by-email did not show the masked email back, got: ${sentToText}`);
  }
  await p.close();
}
// every screen, on a phone
{
  const p = await page(); p.on("pageerror", (e) => note(String(e)));
  await p.screenshot({ path: "mon-home.png", fullPage: true });
  await noOverflow(p, "home");
  // The read has to say money, not just a count of sales.
  const read = await p.locator('[data-tour="read"]').textContent();
  if (!/₦|\d{3}/.test(read)) note(`the read says no money: ${read.slice(0, 120)}`);
  if (!/Yesterday you took/.test(read)) note(`the read is missing its sentence: ${read.slice(0, 120)}`);
  // One feed, not a sales list and an activity list.
  const labels = await p.locator("h2").allTextContents();
  if (labels.filter((l) => /happened/i.test(l)).length !== 1) note(`feed label count wrong: ${JSON.stringify(labels)}`);

  await p.locator('[data-tour="nav-phone"] button:has-text("Branches")').click(); await p.waitForTimeout(500);
  await p.screenshot({ path: "mon-devices.png", fullPage: true });
  await noOverflow(p, "branches");
  await p.locator('[data-tour="nav-phone"] button:has-text("Reports")').click(); await p.waitForTimeout(500);
  await p.screenshot({ path: "mon-reports.png", fullPage: true });
  await noOverflow(p, "reports");
  await p.locator('button:has-text("This week")').click(); await p.waitForTimeout(400);
  await p.screenshot({ path: "mon-reports-week.png", fullPage: true });
  await p.locator('[data-tour="nav-phone"] button:has-text("Settings")').click(); await p.waitForTimeout(500);
  await p.screenshot({ path: "mon-settings.png", fullPage: true });
  await noOverflow(p, "settings");
  await p.locator('[data-tour="nav-phone"] button:has-text("Home")').click(); await p.waitForTimeout(500);
  await p.locator('button:has-text("Main Office")').first().click(); await p.waitForTimeout(900);
  await p.screenshot({ path: "mon-branch.png", fullPage: true });
  await noOverflow(p, "branch");
  await p.close();
}
// dark, on a phone
{
  const p = await page({ dark: true }); p.on("pageerror", (e) => note(String(e)));
  await p.screenshot({ path: "mon-home-dark.png", fullPage: true });
  await p.locator('[data-tour="nav-phone"] button:has-text("Reports")').click(); await p.waitForTimeout(500);
  await p.screenshot({ path: "mon-reports-dark.png", fullPage: true });
  await p.close();
}
// a computer
{
  const p = await page({ wide: true }); p.on("pageerror", (e) => note(String(e)));
  await p.screenshot({ path: "mon-home-wide.png", fullPage: true });
  await p.locator('aside button:has-text("Reports")').click(); await p.waitForTimeout(500);
  await p.screenshot({ path: "mon-reports-wide.png", fullPage: true });
  await p.locator('aside button:has-text("Settings")').click(); await p.waitForTimeout(500);
  await p.screenshot({ path: "mon-settings-wide.png", fullPage: true });
  await p.close();
}
// the assistant and the tour, which cover the screen
{
  const p = await page({ tour: false }); p.on("pageerror", (e) => note(String(e)));
  await p.waitForTimeout(1200);
  await p.screenshot({ path: "mon-tour.png" });
  await p.close();
}
{
  const p = await page(); p.on("pageerror", (e) => note(String(e)));
  await p.locator('button[aria-label="Ask TechDesk"]').click(); await p.waitForTimeout(500);
  await p.locator('button:has-text("Who owes us?")').first().click().catch(() => {});
  await p.waitForTimeout(900);
  await p.screenshot({ path: "mon-assistant.png" });
  await p.close();
}
// empty state — a brand new HQ with nothing connected
{
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  p.on("pageerror", (e) => note(String(e)));
  await p.addInitScript(() => {
    try {
      localStorage.setItem("CapacitorStorage.techdesk_monitor_session", "t");
      localStorage.setItem("techdesk_monitor_session", "t");
      localStorage.setItem("techdesk_monitor_tour_done", "1");
    } catch {}
  });
  await p.route("**/functions/v1/hq-data", (r) => {
    const body = JSON.parse(r.request().postData() || "{}");
    r.fulfill({ status: 200, contentType: "application/json",
      body: JSON.stringify(body.action === "insights"
        ? { ok: true, today: TODAY, days: [], branches: [], owed: [], repairs: [], lowStock: [], top: [] }
        : { ok: true, business: { name: "New Shop", ownerName: "Ada" }, stats: {}, branches: [], activity: [] }) });
  });
  await p.goto("http://127.0.0.1:4180/");
  await p.waitForTimeout(1200);
  await p.screenshot({ path: "mon-empty.png", fullPage: true });
  await noOverflow(p, "empty");
  await p.close();
}
await b.close();
console.log("problems:", errs.length ? errs.slice(0, 8) : "none");
