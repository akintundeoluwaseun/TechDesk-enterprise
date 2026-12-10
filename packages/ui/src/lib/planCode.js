// The shape of a plan code, decided in exactly one place.
//
// This is activationCode.js's sibling, and it exists for the same reason:
// two programs have to agree about it perfectly -- the app, which checks a
// code a shop reads down the phone, and scripts/generate-plan-table.mjs,
// which minted it months earlier. Every detail below is something they could
// silently disagree about, and every disagreement has the same symptom: a
// code that is right on the paper in your hand and wrong on the screen in
// front of the customer.
//
// WHY A SECOND CODE AND NOT A SECOND COLUMN. An activation code buys a tier
// for good. A plan code buys a tier FOR A WHILE, and the while is part of
// what was paid for -- so the period has to be inside the code, not chosen
// afterwards by whoever is typing. Four lists, not two: Business for a
// month, Business for a year, Enterprise for a month, Enterprise for a year.
// A monthly code cannot produce a yearly hash, which means a shop that paid
// for a month cannot be handed a year by a bug in whatever compares them.
import { ALPHABET, HASH_HEX, normalizeCode } from "./activationCode.js";

// Same alphabet, same reasoning -- Crockford base32, no I, L, O or U,
// because these codes travel down a phone line and come back as digits.
export { ALPHABET, HASH_HEX, normalizeCode };

// Every plan code starts with this. It is not a secret and it is not
// checked for secrecy: it is a label, so the app can tell at a glance that
// what was typed is a plan code and not a 12-symbol activation code, and
// route it without having to try both tables. It also dates the series, so
// a second series can be issued one day without ambiguity.
//
// All four characters are in the alphabet above, so normalising a typed code
// never mangles the prefix.
export const PREFIX = "TD26";

// 16 symbols x 5 bits = 80 bits of code, past any chance of a guess, and
// four groups of four to read out. The activation codes are 12; these are
// longer because there are four times as many of them and they are the
// thing that now carries the revenue.
export const BODY_LENGTH = 16;

export const GROUP_SIZE = 4;

/** The two lengths a plan code can be measured at, so nothing counts wrong. */
export const CODE_LENGTH = PREFIX.length + BODY_LENGTH;

// The periods a plan can be bought for, and how long each one runs.
//
// Thirty days, not "a month": a month is 28, 29, 30 or 31 days depending on
// which one a shop happened to pay in, and a shop that paid on the 31st of
// January should not get three days less than one that paid on the 1st of
// March. Three hundred and sixty-five for the same reason -- a plain count,
// the same for everybody, and no leap-year conversation at the counter.
export const PERIOD_DAYS = {
  monthly: 30,
  yearly: 365,
};

export const PERIODS = Object.keys(PERIOD_DAYS);

export function isPeriod(period) {
  return Object.prototype.hasOwnProperty.call(PERIOD_DAYS, period);
}

/** How many days this period runs, or 0 for something we do not recognise. */
export function periodDays(period) {
  return isPeriod(period) ? PERIOD_DAYS[period] : 0;
}

/**
 * What a shop typed, turned back into what was issued.
 *
 * Runs the activation normaliser first -- dashes and spaces out, case up,
 * I and L folded to 1 and O to 0 -- and then takes the prefix off, so what
 * comes back is the 16-symbol body alone. Anything that is not a plan code
 * returns null rather than a half-cleaned string, because the only sensible
 * thing to do with "not one of ours" is to say so.
 */
export function planBody(input) {
  const clean = normalizeCode(input);
  if (!clean.startsWith(PREFIX)) return null;
  const body = clean.slice(PREFIX.length);
  if (body.length !== BODY_LENGTH) return null;
  return body;
}

/** Does this look like one of ours at all? Cheap, and no table needed. */
export function looksLikePlanCode(input) {
  return planBody(input) !== null;
}

/** TD26-XXXX-XXXX-XXXX-XXXX, for printing and for the CSV you sell from. */
export function formatPlanCode(body) {
  const clean = normalizeCode(body).replace(new RegExp(`^${PREFIX}`), "");
  const groups = clean.match(new RegExp(`.{1,${GROUP_SIZE}}`, "g")) || [];
  return [PREFIX, ...groups].join("-");
}

/**
 * Exactly what gets hashed.
 *
 * The PIN, so a code is worthless on any other device. The tier, so a
 * Business code cannot buy Enterprise. And the period, so a monthly code
 * cannot buy a year -- which is the whole reason this file is not just
 * activationCode.js with a longer code in it.
 */
export function planPreimage(pin, tier, period, code) {
  const body = planBody(code) ?? normalizeCode(code);
  return `${pin}:${tier}:${period}:${body}`;
}

/** The column name a tier and period share, in the table and in the CSV. */
export function columnFor(tier, period) {
  return `${tier}_${period}`;
}
