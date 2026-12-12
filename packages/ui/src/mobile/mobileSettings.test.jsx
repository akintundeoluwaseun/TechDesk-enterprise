import React from "react";
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import SettingsPage from "../pages/SettingsPage";
import { ThemeProvider } from "../lib/ThemeContext";
import { AuthProvider } from "../lib/AuthContext";
import { SettingsProvider } from "../lib/SettingsContext";
import { LicenseProvider } from "../lib/LicenseContext";
import { HelpProvider } from "../lib/HelpContext";
import { PHONE_MAX } from "../lib/useIsPhone";

const src = (p) => readFileSync(join(process.cwd(), "src", p), "utf8");

// Settings, on a phone.
//
// It was the desktop page at 412px: five one-word tabs -- Shop, Users,
// Device, Plan, Account -- in one strip across the top, which asks you to
// guess which of five drawers a thing is in before you can look in any of
// them. On a phone it is a list that says what is behind each row, and
// each row opens on its own screen.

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

const show = (route = "/settings") =>
  render(
    <MemoryRouter initialEntries={[route]}>
      <ThemeProvider><SettingsProvider><LicenseProvider><AuthProvider><HelpProvider>
        <SettingsPage />
      </HelpProvider></AuthProvider></LicenseProvider></SettingsProvider></ThemeProvider>
    </MemoryRouter>,
  );

afterEach(() => setWidth(false));

describe("Settings on a phone is a list you tap into", () => {
  it("opens on the sections, each saying what is behind it", () => {
    setWidth(true);
    show();
    expect(screen.getByRole("heading", { name: "Settings" })).toBeTruthy();
    expect(screen.getByText("Your shop")).toBeTruthy();
    expect(screen.getByText("This device")).toBeTruthy();
    expect(screen.getByText("Your plan")).toBeTruthy();
    expect(screen.getByText(/Name, logo, what you do/i)).toBeTruthy();
    // No tab strip, and nothing is open until a row is tapped.
    expect(screen.queryByRole("button", { name: "Shop" })).toBeNull();
    expect(screen.queryByLabelText(/Shop name/i)).toBeNull();
  });

  it("opens one section on its own screen, with a way back", () => {
    setWidth(true);
    show();
    fireEvent.click(screen.getByText("Your shop"));
    expect(screen.getByRole("heading", { name: "Your shop" })).toBeTruthy();
    expect(screen.getByLabelText("Back")).toBeTruthy();
    // The other sections are gone, not scrolled past.
    expect(screen.queryByText(/Your cloud records/i)).toBeNull();

    fireEvent.click(screen.getByLabelText("Back"));
    expect(screen.getByRole("heading", { name: "Settings" })).toBeTruthy();
    expect(screen.getByText("Account")).toBeTruthy();
  });

  it("still lands where a link or a search result points", () => {
    setWidth(true);
    show("/settings?tab=plan");
    expect(screen.getByRole("heading", { name: "Your plan" })).toBeTruthy();
  });

  it("leaves the controls inside a section a thumb tall", () => {
    // The sections are the same components on both shells -- rewriting
    // them twice is how two shells drift apart -- so the floor is raised
    // in CSS, scoped to the phone screen that renders them.
    expect(src("mobile/MobileSettings.jsx")).toMatch(/td-touch/);
    const css = src("index.css");
    expect(css).toMatch(/\.td-touch[^{]*\{[^}]*min-height: 44px/s);
    expect(css, "the rule is not scoped to phones").toMatch(/@media \(max-width: 767px\)/);
  });

  it("keeps the assistant bubble off the page's own controls", () => {
    // It sat 168px up, in the middle of a form. The floating bar's top
    // edge is around 116px with the safe area, so it belongs just above
    // that, not halfway up the screen.
    expect(src("components/VoiceOrder.jsx")).toMatch(/bottom-\[8rem\] md:bottom-6/);
    expect(src("components/VoiceOrder.jsx")).not.toMatch(/bottom-\[10\.5rem\]/);
  });
});

describe("the desktop Settings page is untouched", () => {
  it("still has its tab strip", () => {
    setWidth(false);
    show();
    expect(screen.getByRole("button", { name: "Shop" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Device" })).toBeTruthy();
    expect(screen.queryByText(/Everything about this shop, and this phone/i)).toBeNull();
  });
});
