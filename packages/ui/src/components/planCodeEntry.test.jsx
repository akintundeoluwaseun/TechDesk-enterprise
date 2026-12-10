import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ThemeProvider } from "../lib/ThemeContext";
import { SettingsProvider } from "../lib/SettingsContext";

// Buying a plan from the activation screen: the prices, the line to ring,
// and the box taking a twenty-character TD26 code.

const store = vi.hoisted(() => ({ play: false }));
const { verifyCode, prices } = vi.hoisted(() => ({ verifyCode: vi.fn(), prices: vi.fn() }));

vi.mock("../lib/store", () => ({ get PLAY_STORE() { return store.play; }, get CODES_ONLY() { return !!store.codes; }, STORE: "" }));
vi.mock("../lib/LicenseContext", async (importOriginal) => ({
  ...(await importOriginal()),
  useLicense: () => ({
    pin: "482913", tier: "free", boughtTier: "free", unlocks: [], verifyCode,
    licence: { found: false, paymentsLive: false }, refreshLicence: async () => null,
  }),
}));
vi.mock("@techdesk/core", async (importOriginal) => ({
  ...(await importOriginal()),
  checkout: { available: () => true, prices, startOrder: vi.fn(), claimCode: vi.fn(), trialUnlock: vi.fn() },
}));

// eslint-disable-next-line import/first
import ActivationModal from "./ActivationModal";

const open = () => render(<ThemeProvider><SettingsProvider><ActivationModal onClose={() => {}} /></SettingsProvider></ThemeProvider>);
const toCodeBox = () => fireEvent.click(screen.getByRole("button", { name: /I have a code/i }));
const box = () => screen.getByLabelText("Activation code");

const FULL = "TD26-ABCD-3FGH-1KMN-2PQR";

beforeEach(() => {
  store.play = false;
  verifyCode.mockReset();
  prices.mockResolvedValue({ business: { amount: 10000 }, enterprise: { amount: 20000 } });
});

describe("typing a plan code", () => {
  it("keeps all twenty characters", async () => {
    // It used to be cut at fourteen, so a plan code could not be finished:
    // the box just stopped taking characters half way through.
    open();
    toCodeBox();
    fireEvent.change(box(), { target: { value: "td26abcd3fgh1kmn2pqr" } });
    expect(box().value).toBe(FULL);
  });

  it("groups it as the shop reads it out", async () => {
    open();
    toCodeBox();
    fireEvent.change(box(), { target: { value: "TD26ABCD" } });
    expect(box().value).toBe("TD26-ABCD");
    fireEvent.change(box(), { target: { value: "TD26ABCD3FGH" } });
    expect(box().value).toBe("TD26-ABCD-3FGH");
  });

  it("will not take more than the code is long", async () => {
    open();
    toCodeBox();
    fireEvent.change(box(), { target: { value: `${FULL}-ZZZZ` } });
    expect(box().value).toBe(FULL);
  });

  it("leaves Apply off until the whole thing is in", async () => {
    open();
    toCodeBox();
    fireEvent.change(box(), { target: { value: "TD26-ABCD-3FGH-1KMN" } });
    expect(screen.getByText("Apply code").disabled).toBe(true);
    fireEvent.change(box(), { target: { value: FULL } });
    expect(screen.getByText("Apply code").disabled).toBe(false);
  });

  it("still takes the short device codes it always did", async () => {
    open();
    toCodeBox();
    fireEvent.change(box(), { target: { value: "7kq29xhm4tra" } });
    expect(box().value).toBe("7KQ2-9XHM-4TRA");
    expect(screen.getByText("Apply code").disabled).toBe(false);
  });

  it("says how long the plan runs and when it ends", async () => {
    verifyCode.mockResolvedValue({
      ok: true, applied: true, tier: "business", period: "monthly",
      daysLeft: 30, endsAt: "2027-01-31T00:00:00.000Z",
    });
    open();
    toCodeBox();
    fireEvent.change(box(), { target: { value: FULL } });
    fireEvent.click(screen.getByText("Apply code"));
    await waitFor(() => expect(verifyCode).toHaveBeenCalledWith(FULL));
    await waitFor(() => expect(screen.getAllByText(/Business is on for a month until/).length).toBeGreaterThan(0));
  });

  it("says a spent code is spent, and what to do about it", async () => {
    verifyCode.mockResolvedValue({ ok: true, applied: false, spent: true, tier: "business", period: "monthly" });
    open();
    toCodeBox();
    fireEvent.change(box(), { target: { value: FULL } });
    fireEvent.click(screen.getByText("Apply code"));
    await waitFor(() => expect(screen.getByText(/already been used up/)).toBeTruthy());
    expect(screen.getByText(/good for one month/)).toBeTruthy();
  });
});

describe("what a plan costs", () => {
  it("is on the screen, in naira, both periods", async () => {
    open();
    toCodeBox();
    expect(screen.getByText("What a plan costs")).toBeTruthy();
    expect(screen.getByText("₦5,000")).toBeTruthy();
    expect(screen.getByText("₦40,000")).toBeTruthy();
    expect(screen.getByText("₦7,000")).toBeTruthy();
    expect(screen.getByText("₦70,000")).toBeTruthy();
  });

  it("gives the line to ring, with the PIN already in the message", async () => {
    open();
    toCodeBox();
    expect(screen.getByText("0807 691 1614")).toBeTruthy();
    const ask = screen.getByText(/Ask for a month/).closest("a");
    expect(ask.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/2348076911614\?text=/);
    expect(decodeURIComponent(ask.getAttribute("href"))).toContain("my PIN is 482913");
  });

  it("says what a year saves", async () => {
    open();
    toCodeBox();
    expect(screen.getByText(/4 months free on Business/)).toBeTruthy();
  });
});

describe("the Google Play build", () => {
  it("shows no naira price and no line to ring for one", async () => {
    // Google does not allow an Android app to point a customer at a price it
    // can pay anywhere except through Google Play.
    store.play = true;
    open();
    toCodeBox();
    expect(screen.queryByText("What a plan costs")).toBeNull();
    expect(screen.queryByText("₦5,000")).toBeNull();
    expect(screen.queryByText("₦40,000")).toBeNull();
    expect(screen.queryByText("₦7,000")).toBeNull();
    expect(screen.queryByText("₦70,000")).toBeNull();
    expect(screen.queryByText(/Ask for a month/)).toBeNull();
  });

  it("still has the box, so a code bought elsewhere works", async () => {
    store.play = true;
    open();
    toCodeBox();
    fireEvent.change(box(), { target: { value: FULL } });
    expect(box().value).toBe(FULL);
    expect(screen.getByText("Apply code").disabled).toBe(false);
  });
});
