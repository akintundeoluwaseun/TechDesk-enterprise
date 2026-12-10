import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "../../lib/ThemeContext";

// A shop must be able to look up what TechDesk costs without first being
// stopped by something. Before this tab the prices lived only on the upgrade
// panel, the lock screen and inside the activation modal -- so the shop in
// the middle of its trial, the one actually deciding whether to pay, was the
// only shop that never saw them.

const store = vi.hoisted(() => ({ play: false }));
const lic = vi.hoisted(() => ({ value: {} }));

vi.mock("../../lib/store", () => ({ get PLAY_STORE() { return store.play; }, CODES_ONLY: false, STORE: "" }));
vi.mock("../../lib/LicenseContext", () => ({ useLicense: () => lic.value }));

// eslint-disable-next-line import/first
import PlanTab from "./PlanTab";

const base = {
  pin: "482913",
  tier: "free",
  trialDays: 7,
  trialDaysLeft: 4,
  trialExpired: false,
  plansLive: true,
  mode: "full",
  plan: null,
  planDaysLeft: 0,
  planEndsAt: null,
  onLegacyGrace: false,
  legacyDaysLeft: 30,
};

const show = (over = {}) => {
  lic.value = { ...base, ...over };
  return render(<ThemeProvider><PlanTab /></ThemeProvider>);
};

beforeEach(() => {
  store.play = false;
});

describe("the Plan tab", () => {
  it("prices both tiers and both periods, with nothing in the way", () => {
    show();
    expect(screen.getByText("₦5,000")).toBeTruthy();
    expect(screen.getByText("₦40,000")).toBeTruthy();
    expect(screen.getByText("₦7,000")).toBeTruthy();
    expect(screen.getByText("₦70,000")).toBeTruthy();
  });

  it("gives the number to ask on and the PIN to read out", () => {
    show();
    expect(screen.getByText("0807 691 1614")).toBeTruthy();
    expect(screen.getByText("482913")).toBeTruthy();
  });

  it("says how long a trial has left", () => {
    show({ trialDaysLeft: 1 });
    expect(screen.getByText(/1 day left of your 7 days/)).toBeTruthy();
  });

  it("says how long a paid plan has left, and when it runs out", () => {
    show({
      plan: { tier: "business", period: "monthly" },
      planDaysLeft: 12,
      planEndsAt: "2027-01-20T00:00:00.000Z",
    });
    expect(screen.getByText(/Business.*a month/)).toBeTruthy();
    expect(screen.getByText(/12 days left/)).toBeTruthy();
  });

  it("tells a free web shop what it still gets, and what a plan adds", () => {
    show({ mode: "limited" });
    expect(screen.getByText(/two receipts a month/)).toBeTruthy();
  });

  it("counts down a shop that bought TechDesk outright", () => {
    show({ onLegacyGrace: true, legacyDaysLeft: 9 });
    expect(screen.getByText(/keep everything for 9 days more/)).toBeTruthy();
  });

  it("claims nothing is counting down before any codes exist", () => {
    show({ plansLive: false });
    expect(screen.getByText(/nothing is counting down/)).toBeTruthy();
  });

  it("prints no naira on Play, and points at Play instead", () => {
    store.play = true;
    show();
    expect(screen.queryByText("₦5,000")).toBeNull();
    expect(screen.queryByText("₦70,000")).toBeNull();
    expect(screen.getByText(/handled by Google Play/)).toBeTruthy();
  });
});
