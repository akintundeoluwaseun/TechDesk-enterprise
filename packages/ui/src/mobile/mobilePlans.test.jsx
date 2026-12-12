import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ThemeProvider } from "../lib/ThemeContext";
import { SettingsProvider } from "../lib/SettingsContext";
import { PHONE_MAX } from "../lib/useIsPhone";

// Paying for TechDesk, on a phone.
//
// What was here was the desktop dialogue at phone width: a paragraph, two
// square tiles, and behind one of them a flat list -- "Activate Business $5
// a month", "Activate Enterprise $10 a month", "Upgrade Business ->
// Enterprise" -- with no sense of what any of them opened and no way to ask
// for a year. These pin the flow that replaced it, and that the desktop
// screen is untouched.

const { verifyCode, startOrder, claimCode } = vi.hoisted(() => ({
  verifyCode: vi.fn(),
  startOrder: vi.fn(),
  claimCode: vi.fn(),
}));

vi.mock("../lib/LicenseContext", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useLicense: () => ({ pin: "482913", tier: "free", boughtTier: "free", unlocks: [], verifyCode }),
  };
});

vi.mock("@techdesk/core", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, checkout: { available: () => true, startOrder, claimCode } };
});

vi.mock("../lib/store", () => ({ PLAY_STORE: false, CODES_ONLY: false, STORE: "" }));

// eslint-disable-next-line import/first
import ActivationModal from "../components/ActivationModal";

const src = (p) => readFileSync(join(process.cwd(), "src", p), "utf8");

function setWidth(phone) {
  if (!phone) {
    delete window.matchMedia;
    return;
  }
  window.matchMedia = (query) => ({
    matches: query === `(max-width: ${PHONE_MAX}px)`,
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
  });
}

const open = () =>
  render(
    <ThemeProvider>
      <SettingsProvider>
        <ActivationModal onClose={() => {}} />
      </SettingsProvider>
    </ThemeProvider>,
  );

afterEach(() => setWidth(false));

describe("subscribing on a phone is a flow, not a list", () => {
  beforeEach(() => setWidth(true));

  it("opens on the plans themselves, with no tiles in between", () => {
    open();
    expect(screen.getByText(/TechDesk, free forever/i)).toBeTruthy();
    // Both plans, priced, side by side -- not one row each saying "Activate".
    expect(screen.getByText("₦5,000")).toBeTruthy();
    expect(screen.getByText("₦7,000")).toBeTruthy();
    expect(screen.queryByText(/Activate Business/i)).toBeNull();
    expect(screen.queryByText(/^Pay online$/i)).toBeNull();
    expect(screen.queryByText(/Unlock more of TechDesk/i)).toBeNull();
  });

  it("says what each plan opens before a price is paid for it", () => {
    open();
    expect(screen.getByText("Save receipts as PDF")).toBeTruthy();
    expect(screen.getByText("Report to head office")).toBeTruthy();
  });

  it("asks for a month or a year, and says what a year saves", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "Yearly" }));
    expect(screen.getByText("₦40,000")).toBeTruthy();
    expect(screen.getByText("₦70,000")).toBeTruthy();
    expect(screen.getByText(/4 months free/i)).toBeTruthy();
    // A year is not something the in-app checkout can charge, and the
    // screen says so rather than quietly taking a month's money.
    expect(screen.getByText(/A year is paid by transfer/i)).toBeTruthy();
  });

  it("gives the plan you tap its own page, with the other one gone", () => {
    open();
    fireEvent.click(screen.getByText("Business"));
    expect(screen.getByRole("heading", { name: /TechDesk Business/i })).toBeTruthy();
    expect(screen.getByText(/What it opens/i)).toBeTruthy();
    expect(screen.getByText("Lock the app with a PIN")).toBeTruthy();
    expect(screen.queryByText("Report to head office")).toBeNull();
    expect(screen.queryByText("₦7,000")).toBeNull();
  });

  it("then asks how to pay, and only then for the receipt", () => {
    open();
    fireEvent.click(screen.getByText("Business"));
    fireEvent.click(screen.getByRole("button", { name: /Choose how to pay/i }));
    expect(screen.getByText(/Card, bank transfer or USSD/i)).toBeTruthy();
    expect(screen.getByText(/ask on WhatsApp/i)).toBeTruthy();
    // Nothing has asked for an email yet: that is the step after this one.
    expect(screen.queryByLabelText(/Where should the receipt go/i)).toBeNull();

    fireEvent.click(screen.getByText(/Card, bank transfer or USSD/i));
    expect(screen.getByLabelText(/Where should the receipt go/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Continue to payment/i })).toBeTruthy();
  });

  it("walks back out one step at a time", () => {
    open();
    fireEvent.click(screen.getByText("Business"));
    fireEvent.click(screen.getByRole("button", { name: /Choose how to pay/i }));
    fireEvent.click(screen.getByLabelText("Back"));
    // Back on the plan's own page, not thrown out to the picker.
    expect(screen.getByRole("heading", { name: /TechDesk Business/i })).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Back"));
    expect(screen.getByText("₦7,000")).toBeTruthy();
  });

  it("keeps the code route as a step of its own", () => {
    open();
    fireEvent.click(screen.getByText(/I have a code/i));
    expect(screen.getByRole("heading", { name: /Enter your code/i })).toBeTruthy();
    expect(screen.getByText("482913")).toBeTruthy();
    expect(screen.getByLabelText(/Activation code/i)).toBeTruthy();
  });

  it("every control in it is a thumb's worth", () => {
    const plans = src("mobile/MobilePlans.jsx");
    expect(plans).toMatch(/minHeight: TAP/);
    expect(plans).toMatch(/from "\.\.\/lib\/icons"/);
    expect(src("components/ActivationModal.jsx"), "phone fields are desktop-sized").toMatch(/minHeight: TAP \+ 6/);
  });
});

describe("the desktop licence screen is untouched", () => {
  it("still opens on the two tiles it always did", () => {
    setWidth(false);
    open();
    expect(screen.getByText(/Unlock more of TechDesk/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Pay online/i })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Yearly" })).toBeNull();
  });
});
