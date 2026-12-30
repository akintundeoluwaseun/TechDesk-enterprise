import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "../../lib/ThemeContext";

// What the YOUR PLAN box says a shop is on.
//
// The box has to agree with the sidebar, which reads the tier directly. It
// did not: a shop holding Enterprise with no running term was shown "Trial.
// 0 days left of your 7 days. Everything is open until then." -- a plan it
// did not have, a countdown already at zero, and a promise in the same
// sentence that nothing had run out.

const lic = vi.hoisted(() => ({ value: {} }));
vi.mock("../../lib/LicenseContext", () => ({ useLicense: () => lic.value }));
vi.mock("../../lib/store", () => ({ PLAY_STORE: false, CODES_ONLY: false, STORE: "" }));
vi.mock("../../lib/activationPrompt", () => ({ openActivation: () => {} }));
vi.mock("../../components/PlanGate", () => ({ Prices: () => null }));

// eslint-disable-next-line import/first
import PlanTab from "./PlanTab";

const base = {
  pin: "106278",
  tier: "free",
  plansLive: true,
  mode: "full",
  plan: null,
  planDaysLeft: 0,
  planEndsAt: null,
  trialDays: 7,
  trialDaysLeft: 7,
  onLegacyGrace: false,
  legacyDaysLeft: 0,
};

const show = (over) => {
  lic.value = { ...base, ...over };
  render(<ThemeProvider><PlanTab /></ThemeProvider>);
};

describe("the YOUR PLAN box", () => {
  it("names the tier a shop holds, rather than calling it a trial", () => {
    show({ tier: "enterprise", trialDaysLeft: 0 });
    expect(screen.queryByText(/Trial/)).toBeNull();
    expect(screen.getByText(/Enterprise/)).toBeTruthy();
  });

  it("never counts a trial down to zero and calls it open", () => {
    show({ tier: "free", trialDaysLeft: 0 });
    expect(screen.queryByText(/0 days left/)).toBeNull();
    expect(screen.queryByText(/Everything is open until then/)).toBeNull();
    expect(screen.getByText(/Trial finished/)).toBeTruthy();
  });

  it("still counts down while the trial is actually running", () => {
    show({ tier: "free", trialDaysLeft: 3 });
    expect(screen.getByText(/3 days left of your 7 days/)).toBeTruthy();
  });

  it("prefers a running term to the bare tier", () => {
    show({ tier: "business", plan: { tier: "business", period: "yearly" }, planDaysLeft: 200 });
    expect(screen.getByText(/200 days left/)).toBeTruthy();
  });
});
