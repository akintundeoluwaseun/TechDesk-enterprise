import { describe, it, expect } from "vitest";
import {
  LEGACY_GRACE_DAYS,
  bestTerm,
  daysLeft,
  freshTerm,
  legacyActive,
  legacyDaysLeft,
  normalizeTerm,
  observe,
  termActive,
  termEndsAt,
} from "./planTerm";

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.parse("2026-01-01T00:00:00Z");
const iso = (t) => new Date(t).toISOString();
const monthly = (now = T0) => freshTerm({ tier: "business", period: "monthly", code: "X", now });
const yearly = (now = T0) => freshTerm({ tier: "enterprise", period: "yearly", code: "Y", now });

describe("a term a shop just bought", () => {
  it("runs thirty days for a month", () => {
    const term = monthly();
    expect(term.days).toBe(30);
    expect(daysLeft(term, T0)).toBe(30);
    expect(daysLeft(term, T0 + 10 * DAY)).toBe(20);
    expect(termActive(term, T0 + 29 * DAY)).toBe(true);
  });

  it("runs three hundred and sixty-five for a year", () => {
    expect(yearly().days).toBe(365);
    expect(termEndsAt(yearly())).toBe("2027-01-01T00:00:00.000Z");
  });

  it("stops the day it runs out", () => {
    const term = monthly();
    expect(daysLeft(term, T0 + 30 * DAY)).toBe(0);
    expect(termActive(term, T0 + 30 * DAY)).toBe(false);
    expect(termActive(term, T0 + 400 * DAY)).toBe(false);
  });

  it("is nothing at all for a tier or period we do not sell", () => {
    expect(freshTerm({ tier: "free", period: "monthly" })).toBeNull();
    expect(freshTerm({ tier: "business", period: "weekly" })).toBeNull();
  });
});

describe("the clock guard", () => {
  it("does not give a shop a day back when the date is wound back", () => {
    let term = observe(monthly(), T0 + 10 * DAY);
    expect(term.floorLeft).toBe(20);
    // The whole point: the wall clock now says thirty days are left again.
    expect(daysLeft(term, T0)).toBe(20);
    expect(daysLeft(term, T0 - 400 * DAY)).toBe(20);
  });

  it("does not let looking at it again raise the floor", () => {
    let term = observe(monthly(), T0 + 10 * DAY);
    term = observe(term, T0);
    expect(term.floorLeft).toBe(20);
    term = observe(term, T0 - 100 * DAY);
    expect(term.floorLeft).toBe(20);
  });

  it("keeps counting down when the clock is honest", () => {
    let term = observe(monthly(), T0 + 10 * DAY);
    term = observe(term, T0 + 20 * DAY);
    expect(term.floorLeft).toBe(10);
    term = observe(term, T0 + 30 * DAY);
    expect(term.floorLeft).toBe(0);
    expect(termActive(term, T0 + 30 * DAY)).toBe(false);
  });

  it("cannot be wound back to life once it has run out", () => {
    const term = observe(monthly(), T0 + 31 * DAY);
    expect(termActive(term, T0 + 31 * DAY)).toBe(false);
    expect(termActive(term, T0)).toBe(false);
  });

  it("hands back the same object when nothing moved, so nothing is written", () => {
    const term = observe(monthly(), T0 + 5 * DAY);
    expect(observe(term, T0 + 5 * DAY)).toBe(term);
  });

  it("remembers the furthest it ever got", () => {
    const term = observe(monthly(), T0 + 10 * DAY);
    expect(Date.parse(term.seenAt)).toBe(T0 + 10 * DAY);
    expect(Date.parse(observe(term, T0).seenAt)).toBe(T0 + 10 * DAY);
  });
});

describe("a record read back off the disk", () => {
  it("survives a round trip through JSON", () => {
    const term = observe(monthly(), T0 + 3 * DAY);
    expect(normalizeTerm(JSON.parse(JSON.stringify(term)))).toEqual(term);
  });

  it("treats a record with no floor as a full one, then corrects it", () => {
    const raw = { tier: "business", period: "monthly", startedAt: iso(T0), days: 30 };
    const term = normalizeTerm(raw);
    expect(term.floorLeft).toBe(30);
    // Written before the guard existed, or edited by hand. The next look
    // pulls it down to what the dates actually say.
    expect(daysLeft(term, T0 + 25 * DAY)).toBe(5);
  });

  it("will not let an edited floor exceed the term", () => {
    const term = normalizeTerm({ tier: "business", period: "monthly", startedAt: iso(T0), floorLeft: 9999 });
    expect(term.floorLeft).toBe(30);
  });

  it("throws out anything it cannot read rather than guessing", () => {
    expect(normalizeTerm(null)).toBeNull();
    expect(normalizeTerm({})).toBeNull();
    expect(normalizeTerm({ tier: "business", period: "monthly", startedAt: "not a date" })).toBeNull();
    expect(normalizeTerm({ tier: "wizard", period: "monthly", startedAt: iso(T0) })).toBeNull();
    expect(normalizeTerm({ tier: "business", period: "fortnightly", startedAt: iso(T0) })).toBeNull();
  });
});

describe("a shop holding more than one term", () => {
  it("gets the highest tier still running", () => {
    expect(bestTerm([monthly(), yearly()], T0 + 5 * DAY)?.tier).toBe("enterprise");
  });

  it("ignores one that has run out", () => {
    const stale = monthly(T0 - 60 * DAY);
    expect(bestTerm([stale], T0)).toBeNull();
    expect(bestTerm([stale, monthly()], T0)?.period).toBe("monthly");
  });

  it("keeps the longer one when the tiers are equal", () => {
    const short = freshTerm({ tier: "business", period: "monthly", now: T0 });
    const long = freshTerm({ tier: "business", period: "yearly", now: T0 });
    expect(bestTerm([short, long], T0 + 5 * DAY)?.period).toBe("yearly");
    expect(bestTerm([long, short], T0 + 5 * DAY)?.period).toBe("yearly");
  });

  it("does not fall over on junk in the list", () => {
    expect(bestTerm([null, {}, "nonsense", monthly()], T0)?.tier).toBe("business");
    expect(bestTerm(null, T0)).toBeNull();
    expect(bestTerm([], T0)).toBeNull();
  });
});

describe("the shops that paid for it outright", () => {
  it("keep everything for a month from the day their app learns about plans", () => {
    expect(LEGACY_GRACE_DAYS).toBe(30);
    expect(legacyDaysLeft(iso(T0), T0)).toBe(30);
    expect(legacyDaysLeft(iso(T0), T0 + 10 * DAY)).toBe(20);
    expect(legacyActive(iso(T0), T0 + 29 * DAY)).toBe(true);
    expect(legacyActive(iso(T0), T0 + 30 * DAY)).toBe(false);
  });

  it("lose nothing until that day actually arrives", () => {
    // Every copy in the field before the update is in this state, and a
    // shop that updates six months late starts their month then.
    expect(legacyDaysLeft(null, T0)).toBe(30);
    expect(legacyActive(null, T0 + 999 * DAY)).toBe(true);
    expect(legacyDaysLeft("not a date", T0)).toBe(30);
  });
});
