import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "../lib/ThemeContext";

// The two sales screens and the banner: what a shop sees where a page it has
// not paid for used to be, what the desktop shows when its trial is spent,
// and the line along the top when a clock is running.

const store = vi.hoisted(() => ({ play: false }));
const lic = vi.hoisted(() => ({ value: {} }));

vi.mock("../lib/store", () => ({ get PLAY_STORE() { return store.play; }, CODES_ONLY: false, STORE: "" }));
vi.mock("../lib/LicenseContext", () => ({ useLicense: () => lic.value }));

// eslint-disable-next-line import/first
import { LockScreen, UpgradePanel } from "./PlanGate";
// eslint-disable-next-line import/first
import PlanBanner from "./PlanBanner";

const base = {
  pin: "482913",
  tier: "free",
  trialDays: 7,
  plansLive: true,
  mode: "limited",
  onLegacyGrace: false,
  legacyDaysLeft: 30,
  plan: null,
  planDaysLeft: 0,
  trialDaysLeft: 7,
  trialExpired: false,
};

const show = (node, over = {}) => {
  lic.value = { ...base, ...over };
  return render(<ThemeProvider>{node}</ThemeProvider>);
};

beforeEach(() => {
  store.play = false;
});

describe("the upgrade panel", () => {
  it("says what the page is worth, in the shop's own terms", () => {
    show(<UpgradePanel path="/reports" />);
    expect(screen.getByText(/What the month actually made/)).toBeTruthy();
  });

  it("prices both tiers and both periods", () => {
    show(<UpgradePanel path="/reports" />);
    expect(screen.getByText("₦5,000")).toBeTruthy();
    expect(screen.getByText("₦40,000")).toBeTruthy();
    expect(screen.getByText("₦7,000")).toBeTruthy();
    expect(screen.getByText("₦70,000")).toBeTruthy();
    expect(screen.getByText("0807 691 1614")).toBeTruthy();
  });

  it("says plainly that nothing has been taken away", () => {
    // A shop that thinks its records are hostage does not pay, it panics.
    show(<UpgradePanel path="/inventory" />);
    expect(screen.getByText(/Nothing has been taken away/)).toBeTruthy();
    expect(screen.getByText(/two receipts a month/)).toBeTruthy();
    expect(screen.getByText(/records stay exactly where they are/)).toBeTruthy();
  });

  it("shows no naira price in the Play build", () => {
    store.play = true;
    show(<UpgradePanel path="/reports" />);
    expect(screen.queryByText("₦5,000")).toBeNull();
    expect(screen.queryByText("0807 691 1614")).toBeNull();
    // The pitch is still there; only the price and the number go.
    expect(screen.getByText(/What the month actually made/)).toBeTruthy();
  });
});

describe("the lock screen", () => {
  it("says the trial is finished and the records are safe", () => {
    show(<LockScreen />);
    expect(screen.getByText("Your 7 days are up")).toBeTruthy();
    expect(screen.getByText(/nothing has been deleted/)).toBeTruthy();
  });

  it("shows the PIN, and says Settings is still open", () => {
    show(<LockScreen />);
    expect(screen.getByText("482913")).toBeTruthy();
    expect(screen.getByText(/Settings\s+is still open/)).toBeTruthy();
    expect(screen.getByText(/backup/)).toBeTruthy();
  });
});

describe("the banner", () => {
  it("tells an outright customer how long they keep everything", () => {
    show(<PlanBanner />, { onLegacyGrace: true, legacyDaysLeft: 12, mode: "full", tier: "enterprise" });
    expect(screen.getByText("You bought TechDesk outright, so you keep everything for 12 days more.")).toBeTruthy();
  });

  it("gets the day right when there is one left", () => {
    show(<PlanBanner />, { onLegacyGrace: true, legacyDaysLeft: 1, mode: "full", tier: "business" });
    expect(screen.getByText(/1 day more/)).toBeTruthy();
  });

  it("warns a week before a plan runs out", () => {
    show(<PlanBanner />, { mode: "full", plan: { tier: "business", period: "monthly" }, planDaysLeft: 5 });
    expect(screen.getByText("Your plan ends in 5 days.")).toBeTruthy();
  });

  it("says nothing while a plan has plenty left", () => {
    const { container } = show(<PlanBanner />, { mode: "full", plan: { tier: "business", period: "yearly" }, planDaysLeft: 300 });
    expect(container.textContent).toBe("");
  });

  it("nudges in the last days of the trial", () => {
    show(<PlanBanner />, { mode: "full", trialDaysLeft: 2 });
    expect(screen.getByText("2 days left of your trial.")).toBeTruthy();
  });

  it("stays quiet early in the trial", () => {
    const { container } = show(<PlanBanner />, { mode: "full", trialDaysLeft: 6 });
    expect(container.textContent).toBe("");
  });

  it("stays quiet before the codes have been minted", () => {
    const { container } = show(<PlanBanner />, { plansLive: false, onLegacyGrace: true, legacyDaysLeft: 3 });
    expect(container.textContent).toBe("");
  });

  it("stays out of the way of the lock screen, which says it all already", () => {
    const { container } = show(<PlanBanner />, { mode: "locked", trialDaysLeft: 0, trialExpired: true });
    expect(container.textContent).toBe("");
  });
});
