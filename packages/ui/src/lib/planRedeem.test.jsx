import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, act, waitFor } from "@testing-library/react";
import { createHash } from "node:crypto";

// Redeeming a plan code, with the plan table LIVE.
//
// Everything else in the suite runs against the table as it actually ships
// -- empty, because the codes have not been minted -- which means the whole
// plan system is correctly dormant and therefore completely unexercised.
// This file mints a three-row table of its own, with real hashes against the
// real PINs, and drives the context through it.

import { HASH_HEX } from "./activationCode";
import { planPreimage, formatPlanCode } from "./planCode";
import { loadTable } from "./activationTable";

// Hoisted, because the vi.mock factories below are lifted to the top of the
// file and would otherwise reach these before they exist.
const { COLUMNS, BODIES } = vi.hoisted(() => ({
  COLUMNS: [
    { name: "business_monthly", tier: "business", period: "monthly" },
    { name: "business_yearly", tier: "business", period: "yearly" },
    { name: "enterprise_monthly", tier: "enterprise", period: "monthly" },
    { name: "enterprise_yearly", tier: "enterprise", period: "yearly" },
  ],
  // One distinct 16-symbol body per column, so a test can name the one it means.
  BODIES: {
    business_monthly: "BBBB1111CCCC2222",
    business_yearly: "BBBB3333CCCC4444",
    enterprise_monthly: "EEEE1111FFFF2222",
    enterprise_yearly: "EEEE3333FFFF4444",
  },
}));

const digest = (pin, tier, period, body) =>
  createHash("sha256").update(planPreimage(pin, tier, period, body)).digest("hex").slice(0, HASH_HEX);

const shell = vi.hoisted(() => ({ value: "electron" }));

vi.mock("./platform", () => ({
  currentShell: () => shell.value,
  IS_ANDROID_APP: false,
  IS_DESKTOP_APP: true,
}));

// Offline throughout: the point of a plan code is that no server is involved.
vi.mock("@techdesk/core", async (importOriginal) => ({
  ...(await importOriginal()),
  checkout: {
    available: () => false,
    licenceStatus: async () => ({ ok: false }),
    redeemPinCode: async () => ({ ok: false, error: "offline" }),
    redeemPlanCode: async (...args) => net.plan(...args),
    redeemOneTimeCode: async () => ({ ok: false, error: "offline" }),
  },
}));

const table = vi.hoisted(() => ({ rows: new Map(), live: true, size: 20000 }));

// What the server says when it is asked about a plan code. Offline by
// default, because most of this file is about the device's own table.
const OFFLINE = { ok: false, error: "offline", message: "Connect to the internet to use this code." };
const net = vi.hoisted(() => ({ plan: null }));

vi.mock("./planTable", () => ({
  get PLANS_LIVE() { return table.live; },
  get PLAN_SIZE() { return table.size; },
  PLAN_COLUMNS: COLUMNS,
  PLAN_PERIODS: ["monthly", "yearly"],
  PLAN_COVERS_TABLE: true,
  hasPlansAt: (i) => table.live && table.rows.has(i),
  loadPlanTable: async () => ({ version: 1, columns: COLUMNS.map((c) => c.name), entries: [] }),
  planPinAt: async (i) => table.rows.get(i)?.pin ?? null,
  planHashesAt: async (i) => (table.live ? table.rows.get(i)?.hashes ?? [] : []),
}));

// eslint-disable-next-line import/first
import { LicenseProvider, useLicense } from "./LicenseContext";

let ctx = null;
function Probe() {
  ctx = useLicense();
  return null;
}

const code = (column) => formatPlanCode(BODIES[column]);

async function mount() {
  const out = render(
    <LicenseProvider>
      <Probe />
    </LicenseProvider>
  );
  // The PIN arrives a tick later: the table is loaded on demand.
  await waitFor(() => expect(ctx.pin).toBeTruthy());
  return out;
}

let PIN = null;

beforeEach(async () => {
  shell.value = "electron";
  table.live = true;
  net.plan = async () => OFFLINE;
  ctx = null;
  const real = await loadTable();
  PIN = real.entries[0][0];
  table.rows = new Map([
    [
      0,
      {
        pin: PIN,
        hashes: COLUMNS.map((c) => ({ tier: c.tier, period: c.period, hash: digest(PIN, c.tier, c.period, BODIES[c.name]) })),
      },
    ],
  ]);
  // Pin the device to row 0, whose codes this file knows.
  localStorage.setItem("techdesk_license_index", "0");
});

afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
});

describe("a renewal code, which only the server knows", () => {
  // Each plan code is retired as it is used and the PIN is given a fresh
  // one, so the code sold at a renewal was minted long after this build and
  // is in no table it ships with.
  const RENEWAL = "TD26-9999-8888-7777-6666";

  it("works although the device's own table has never heard of it", async () => {
    net.plan = async () => ({ ok: true, kind: "plan", tier: "enterprise", period: "monthly", days: 30, expiresAt: "2027-03-01T00:00:00Z" });
    await mount();
    const res = await act(() => ctx.redeemPlan(RENEWAL));
    expect(res.ok).toBe(true);
    expect(res.applied).toBe(true);
    expect(res.tier).toBe("enterprise");
    expect(res.period).toBe("monthly");
  });

  it("says so when it has already been used, and changes nothing", async () => {
    net.plan = async () => ({ ok: true, already: true, spent: true, kind: "plan", tier: null, period: "monthly", message: "That code has been used already. Ask TechDesk for a new one -- every code works once." });
    await mount();
    const res = await act(() => ctx.redeemPlan(RENEWAL));
    expect(res.applied).toBe(false);
    expect(res.spent).toBe(true);
    expect(res.message).toMatch(/used already/i);
    expect(ctx.tier).toBe("free");
  });

  it("with no internet, says that rather than calling it a wrong code", async () => {
    await mount();
    const res = await act(() => ctx.redeemPlan(RENEWAL));
    expect(res.ok).toBe(false);
    expect(res.message).toMatch(/internet/i);
  });
});

describe("typing a plan code", () => {
  it("starts a month of Business, offline, from the device's own table", async () => {
    await mount();
    const res = await act(() => ctx.redeemPlan(code("business_monthly")));
    expect(res.ok).toBe(true);
    expect(res.applied).toBe(true);
    expect(res.tier).toBe("business");
    expect(res.period).toBe("monthly");
    expect(res.daysLeft).toBe(30);
    await waitFor(() => expect(ctx.tier).toBe("business"));
    expect(ctx.planDaysLeft).toBe(30);
  });

  it("starts a year of Enterprise", async () => {
    await mount();
    const res = await act(() => ctx.redeemPlan(code("enterprise_yearly")));
    expect(res.applied).toBe(true);
    expect(res.tier).toBe("enterprise");
    expect(res.daysLeft).toBe(365);
    await waitFor(() => expect(ctx.tier).toBe("enterprise"));
  });

  it("does not care about dashes, spaces or case", async () => {
    await mount();
    const res = await act(() => ctx.redeemPlan(code("business_monthly").toLowerCase().replace(/-/g, " ")));
    expect(res.applied).toBe(true);
    expect(res.tier).toBe("business");
  });

  it("goes through verifyCode too, so one box takes both kinds of code", async () => {
    await mount();
    const res = await act(() => ctx.verifyCode(code("business_yearly")));
    expect(res.applied).toBe(true);
    expect(res.period).toBe("yearly");
  });

  it("refuses a code that is not on this PIN's row", async () => {
    await mount();
    const res = await act(() => ctx.redeemPlan("TD26-ZZZZ-9999-ZZZZ-9999"));
    expect(res.ok).toBe(false);
    expect(res.applied).toBe(false);
    expect(ctx.tier).toBe("free");
  });

  it("refuses the same code against a different device", async () => {
    // The hash binds the code to the PIN, so a code read off someone else's
    // paper is worth nothing here.
    const other = await loadTable();
    table.rows.set(0, {
      pin: other.entries[1][0],
      hashes: COLUMNS.map((c) => ({ tier: c.tier, period: c.period, hash: digest(other.entries[1][0], c.tier, c.period, BODIES[c.name]) })),
    });
    await mount();
    const res = await act(() => ctx.redeemPlan(code("business_monthly")));
    expect(res.ok).toBe(false);
  });
});

describe("one code is one term", () => {
  it("says so rather than restarting a term that is still running", async () => {
    await mount();
    await act(() => ctx.redeemPlan(code("business_monthly")));
    const again = await act(() => ctx.redeemPlan(code("business_monthly")));
    expect(again.ok).toBe(true);
    expect(again.applied).toBe(false);
    expect(again.spent).toBe(false);
    expect(ctx.terms).toHaveLength(1);
  });

  it("will not restart a term that has already run out", async () => {
    // Otherwise one code is a subscription nobody is paying for.
    await mount();
    await act(() => ctx.redeemPlan(code("business_monthly")));
    const started = Date.parse(ctx.terms[0].startedAt);
    const spy = vi.spyOn(Date, "now").mockReturnValue(started + 40 * 24 * 60 * 60 * 1000);
    try {
      const again = await act(() => ctx.redeemPlan(code("business_monthly")));
      expect(again.applied).toBe(false);
      expect(again.spent).toBe(true);
      expect(ctx.terms).toHaveLength(1);
    } finally {
      spy.mockRestore();
    }
  });
});

describe("a term somebody typed into localStorage", () => {
  it("is dropped, because it does not hash against this PIN", async () => {
    localStorage.setItem(
      "techdesk_plan_terms",
      JSON.stringify([
        { tier: "enterprise", period: "yearly", code: "FORGEDFORGED1234", days: 365, startedAt: new Date().toISOString(), floorLeft: 365 },
      ])
    );
    await mount();
    await waitFor(() => expect(ctx.terms).toHaveLength(0));
    expect(ctx.tier).toBe("free");
  });

  it("is dropped when the period has been edited up", async () => {
    // The real code buys a month. Rewriting "monthly" to "yearly" changes
    // the hash it has to match, so it stops verifying.
    localStorage.setItem(
      "techdesk_plan_terms",
      JSON.stringify([
        { tier: "business", period: "yearly", code: BODIES.business_monthly, days: 365, startedAt: new Date().toISOString(), floorLeft: 365 },
      ])
    );
    await mount();
    await waitFor(() => expect(ctx.terms).toHaveLength(0));
    expect(ctx.tier).toBe("free");
  });

  it("is kept when it is the real thing", async () => {
    localStorage.setItem(
      "techdesk_plan_terms",
      JSON.stringify([
        { tier: "business", period: "monthly", code: BODIES.business_monthly, days: 30, startedAt: new Date().toISOString(), floorLeft: 30 },
      ])
    );
    await mount();
    await waitFor(() => expect(ctx.tier).toBe("business"));
    expect(ctx.terms).toHaveLength(1);
  });
});

describe("the door", () => {
  it("locks the desktop app once the trial is spent", async () => {
    localStorage.setItem("techdesk_trial", JSON.stringify({ startedAt: "2026-01-01", daysUsed: 7, lastDay: "2026-01-08" }));
    localStorage.setItem("techdesk_trial_regranted", "1");
    await mount();
    await waitFor(() => expect(ctx.mode).toBe("locked"));
    expect(ctx.restricted).toBe(true);
    expect(ctx.trialDaysLeft).toBe(0);
  });

  it("opens again the moment a plan is typed in", async () => {
    localStorage.setItem("techdesk_trial", JSON.stringify({ startedAt: "2026-01-01", daysUsed: 7, lastDay: "2026-01-08" }));
    localStorage.setItem("techdesk_trial_regranted", "1");
    await mount();
    await waitFor(() => expect(ctx.mode).toBe("locked"));
    await act(() => ctx.redeemPlan(code("business_monthly")));
    await waitFor(() => expect(ctx.mode).toBe("full"));
  });

  it("limits the web app rather than stopping it", async () => {
    shell.value = "browser";
    localStorage.setItem("techdesk_trial", JSON.stringify({ startedAt: "2026-01-01", daysUsed: 7, lastDay: "2026-01-08" }));
    localStorage.setItem("techdesk_trial_regranted", "1");
    await mount();
    await waitFor(() => expect(ctx.mode).toBe("limited"));
    expect(ctx.pageNeedsUpgrade("/sales")).toBe(false);
    expect(ctx.pageNeedsUpgrade("/reports")).toBe(true);
  });

  it("gives a shop one fresh week when its copy first learns about plans", async () => {
    // The install spent its seven days under the old build, when nothing
    // expired and the count meant nothing.
    localStorage.setItem("techdesk_trial", JSON.stringify({ startedAt: "2026-01-01", daysUsed: 7, lastDay: "2026-01-08" }));
    await mount();
    await waitFor(() => expect(ctx.trialDaysLeft).toBe(7));
    expect(ctx.mode).toBe("full");
    expect(localStorage.getItem("techdesk_trial_regranted")).toBe("1");
  });

  it("does not hand out a second fresh week", async () => {
    localStorage.setItem("techdesk_trial", JSON.stringify({ startedAt: "2026-01-01", daysUsed: 7, lastDay: "2026-01-08" }));
    localStorage.setItem("techdesk_trial_regranted", "1");
    await mount();
    await waitFor(() => expect(ctx.mode).toBe("locked"));
    expect(ctx.trialDaysLeft).toBe(0);
  });
});

describe("before the codes have been minted", () => {
  it("nothing locks and nothing counts down", async () => {
    table.live = false;
    localStorage.setItem("techdesk_trial", JSON.stringify({ startedAt: "2026-01-01", daysUsed: 7, lastDay: "2026-01-08" }));
    await mount();
    expect(ctx.mode).toBe("full");
    expect(ctx.restricted).toBe(false);
    expect(ctx.plansLive).toBe(false);
  });
});
