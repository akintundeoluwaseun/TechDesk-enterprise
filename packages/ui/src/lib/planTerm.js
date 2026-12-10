// How long a plan runs, and what makes it run out.
//
// A plan code buys a tier for a stretch of days -- thirty for a month, three
// hundred and sixty-five for a year -- and this file is the only thing that
// decides whether that stretch is still going. There is no server in it. The
// device was told what it bought by a code only the owner could have issued,
// and from then on it counts its own days down.
//
// THE CLOCK IS THE CUSTOMER'S. That is the whole difficulty. The machine
// this runs on belongs to the shop, its date can be wrong by years, and
// anybody can change it -- so the two failures to design against pull in
// opposite directions:
//
//   Winding the clock BACK must not buy more time. Otherwise a month is
//   free: set the date back on the 29th and keep going forever.
//
//   A clock that is simply WRONG must not rob a shop that paid. The common
//   version of this is a desktop with a dead CMOS battery that boots in
//   2014, or a fresh Windows install an hour before it syncs.
//
// So the rule is: TIME LEFT ONLY EVER GOES DOWN. Every time the app looks, it
// works out the days left from the wall clock, and then keeps the SMALLEST
// number it has ever seen. Winding back raises the computed figure, which is
// discarded. A clock that is behind leaves the figure where it was. Nothing
// a shop can do to the date gives them a day they did not pay for.
//
// WHAT THAT COSTS, PLAINLY. A machine whose clock is set far FORWARD burns
// the plan, and because the figure never goes back up, fixing the date does
// not give it back. That is a support call, not a silent loss: the shop
// rings, the owner reads them a fresh code, and the new term starts from
// that moment. The alternative -- letting the figure rise again -- hands
// everybody a free product, so this is the trade, made deliberately and
// written down here so the next person does not "fix" it.
import { isPeriod, periodDays } from "./planCode.js";
import { isTier, isUpgrade } from "@techdesk/editions";
import { FREE_TIER } from "./tier.js";

const DAY = 24 * 60 * 60 * 1000;

// What an old permanent unlock is worth once plans arrive.
//
// A shop that bought a code before any of this paid for the software for
// good, and taking it away the morning they happen to update is how you earn
// a bad name in a market that runs on word of mouth. So they keep everything
// for a month from the day their copy first learns about plans -- counted
// from THAT day, not from a date in this file, because a shop may update six
// months late and their month should start when their app changed, not when
// the code was written.
export const LEGACY_GRACE_DAYS = 30;

/**
 * A tier a plan can actually be sold for.
 *
 * "free" is a tier, so isTier says yes to it -- but nobody buys a month of
 * free, and a term of it would be a paid-looking record that grants nothing
 * while still counting down and still showing a shop an expiry date. There
 * is no such product, so there is no such term.
 */
function isSellableTier(tier) {
  return isTier(tier) && tier !== FREE_TIER;
}

/** A number of days, or 0 for anything that is not one. */
function clampDays(n) {
  const num = Number(n);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.floor(num);
}

function parseTime(value) {
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

/**
 * A fresh term, from the moment a code was accepted.
 *
 * `floorLeft` starts at the full length and is the clock guard: it is the
 * smallest number of days this term has ever had left, and it is the number
 * the app actually shows.
 */
export function freshTerm({ tier, period, code = null, now = Date.now() }) {
  if (!isSellableTier(tier) || !isPeriod(period)) return null;
  const days = periodDays(period);
  return {
    tier,
    period,
    code,
    days,
    startedAt: new Date(now).toISOString(),
    seenAt: new Date(now).toISOString(),
    floorLeft: days,
  };
}

/** Anything we might find in localStorage or license.json, made safe. */
export function normalizeTerm(raw) {
  if (!raw || typeof raw !== "object") return null;
  if (!isSellableTier(raw.tier) || !isPeriod(raw.period)) return null;
  const startedAt = parseTime(raw.startedAt);
  if (startedAt === null) return null;
  const days = clampDays(raw.days) || periodDays(raw.period);
  return {
    tier: raw.tier,
    period: raw.period,
    code: typeof raw.code === "string" ? raw.code : null,
    days,
    startedAt: new Date(startedAt).toISOString(),
    seenAt: new Date(parseTime(raw.seenAt) ?? startedAt).toISOString(),
    // A record with no floor is one written before the guard existed, or one
    // somebody edited. Either way the full length is the safe ceiling: the
    // next look will pull it down to whatever the dates actually say.
    floorLeft: raw.floorLeft === undefined || raw.floorLeft === null ? days : Math.min(clampDays(raw.floorLeft), days),
  };
}

/** What the wall clock alone says is left, before the guard is applied. */
function rawDaysLeft(term, now) {
  const started = parseTime(term.startedAt);
  if (started === null) return 0;
  const used = (now - started) / DAY;
  return Math.max(0, Math.ceil(term.days - used));
}

/**
 * Look at a term and bring its guard up to date.
 *
 * Returns the same object when nothing changed, so a caller can skip a
 * needless write, and a NEW object whenever the floor dropped. This is the
 * only function that moves a term forward; everything else reads.
 */
export function observe(term, now = Date.now()) {
  if (!term) return term;
  const computed = rawDaysLeft(term, now);
  const floorLeft = Math.min(clampDays(term.floorLeft), computed);
  const seen = parseTime(term.seenAt) ?? 0;
  // seenAt only ever moves forward, for the same reason floorLeft only ever
  // moves down: it is evidence of how far this device has got, and a wound-
  // back clock must not erase it.
  const seenAt = now > seen ? new Date(now).toISOString() : term.seenAt;
  if (floorLeft === term.floorLeft && seenAt === term.seenAt) return term;
  return { ...term, floorLeft, seenAt };
}

/** Days left on this term, guarded. Never rises, whatever the date says. */
export function daysLeft(term, now = Date.now()) {
  if (!term) return 0;
  return Math.min(clampDays(term.floorLeft), rawDaysLeft(term, now));
}

/** Is this term still running? */
export function termActive(term, now = Date.now()) {
  return daysLeft(term, now) > 0;
}

/** The date this term runs out, for showing a shop. */
export function termEndsAt(term) {
  if (!term) return null;
  const started = parseTime(term.startedAt);
  if (started === null) return null;
  return new Date(started + term.days * DAY).toISOString();
}

/**
 * The term in force, out of however many a device has collected.
 *
 * A shop can hold more than one: they bought a month of Business in March
 * and a year of Enterprise in June, and both are on the device. The one that
 * counts is the one giving them the most, which is the highest tier still
 * running -- and among equal tiers, the one with the most days left, so
 * buying a year while a month is still going does not throw the year away.
 */
export function bestTerm(terms, now = Date.now()) {
  let best = null;
  for (const raw of terms || []) {
    const term = normalizeTerm(raw);
    if (!term || !termActive(term, now)) continue;
    if (!best) { best = term; continue; }
    if (isUpgrade(best.tier, term.tier)) { best = term; continue; }
    if (best.tier === term.tier && daysLeft(term, now) > daysLeft(best, now)) best = term;
  }
  return best;
}

/**
 * How long an old permanent unlock has left.
 *
 * `plansSince` is the moment this device first ran a build that knew about
 * plans. Null means it never has, which is the state of every copy in the
 * field before the update -- and those lose nothing, because this returns
 * the full grace until the day their app actually changes.
 */
export function legacyDaysLeft(plansSince, now = Date.now()) {
  const since = parseTime(plansSince);
  if (since === null) return LEGACY_GRACE_DAYS;
  const used = (now - since) / DAY;
  return Math.max(0, Math.ceil(LEGACY_GRACE_DAYS - used));
}

/** Is an old permanent unlock still being honoured? */
export function legacyActive(plansSince, now = Date.now()) {
  return legacyDaysLeft(plansSince, now) > 0;
}
