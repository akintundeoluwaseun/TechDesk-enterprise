// What a plan costs, in naira, decided in one place.
//
// These are the prices for a code bought from the owner -- the WhatsApp,
// pay, read-the-code-back route that works in a shop with no card and no
// data. They are NOT the in-app checkout's prices: that one charges in US
// dollars and takes its figures from the server, which is why it has its own
// list and always prefers the server's answer over anything compiled in.
//
// NOTHING IN HERE IS SHOWN IN THE PLAY STORE BUILD. Google does not allow an
// Android app to point a customer at a price it can pay for anywhere except
// through Google Play, and a naira figure next to a WhatsApp number is
// exactly that. See store.js, and the check at every call site.
export const PLAN_PRICES = {
  business: { monthly: 5000, yearly: 40000 },
  enterprise: { monthly: 7000, yearly: 70000 },
};

// The owner's line. Already used by the activation screen and the Developer
// tab; named here so the plan screens do not each hard-code it again.
export const OWNER_WHATSAPP = "2348076911614";
export const OWNER_WHATSAPP_DISPLAY = "0807 691 1614";

/** The naira price of a tier for a period, or null if we do not sell it. */
export function planPrice(tier, period) {
  return PLAN_PRICES[tier]?.[period] ?? null;
}

/** "₦5,000". Whole naira: there are no kobo in any of these. */
export function formatNaira(amount) {
  const v = Number(amount);
  if (!Number.isFinite(v)) return "";
  return `₦${Math.round(v).toLocaleString("en-NG")}`;
}

/**
 * How much a year saves against paying by the month, as whole months free.
 *
 * Worth saying out loud on the screen: Business is four months free, and a
 * shop deciding between the two should be told that rather than made to do
 * twelve times five thousand in their head at the counter.
 */
export function monthsFree(tier) {
  const p = PLAN_PRICES[tier];
  if (!p) return 0;
  const saving = p.monthly * 12 - p.yearly;
  if (saving <= 0) return 0;
  return Math.round(saving / p.monthly);
}

/** The message a shop sends to buy one, with their PIN already in it. */
export function buyLink(pin, tier, period) {
  const label = tier === "enterprise" ? "Enterprise" : "Business";
  const term = period === "yearly" ? "a year" : "a month";
  const text = `Hello TechDesk, my PIN is ${pin || ""}. I'd like ${label} for ${term}.`;
  return `https://wa.me/${OWNER_WHATSAPP}?text=${encodeURIComponent(text)}`;
}
