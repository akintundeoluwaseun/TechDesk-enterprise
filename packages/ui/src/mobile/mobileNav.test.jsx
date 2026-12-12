import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import MobileAppBar from "../components/MobileAppBar";
import { ThemeProvider } from "../lib/ThemeContext";
import { AuthProvider } from "../lib/AuthContext";
import { SettingsProvider } from "../lib/SettingsContext";
import { LicenseProvider } from "../lib/LicenseContext";
import { HelpProvider } from "../lib/HelpContext";

const src = (p) => readFileSync(join(process.cwd(), "src", p), "utf8");

const show = (ui) =>
  render(
    <MemoryRouter>
      <ThemeProvider><SettingsProvider><LicenseProvider><AuthProvider><HelpProvider>
        {ui}
      </HelpProvider></AuthProvider></LicenseProvider></SettingsProvider></ThemeProvider>
    </MemoryRouter>
  );

beforeEach(() => {
  localStorage.clear();
});

// The navigation, not the pages.
//
// Every page got a phone screen and the shell did not: the menu was still
// the desktop sidebar slid in from the left, and notifications were still
// a web tray dropped from the top of the screen off the bell. Both are
// sheets now, both at the thumb, both with the page list that the floating
// bar already carries left out of them.
describe("the phone's menu is a sheet, not a sidebar", () => {
  it("rises from the bottom with a rounded top, not from the left edge", () => {
    const menu = src("mobile/MobileMenu.jsx");
    expect(menu, "not pinned to the bottom").toMatch(/justify-end/);
    expect(menu, "no sheet corners").toMatch(/rounded-t-\[28px\]/);
    // The switch knob slides on x; the sheet itself must not.
    expect(menu, "a left drawer slides in on x").not.toMatch(/-translate-x-full|inset-y-0 left-0/);
  });

  it("leaves out the four pages the floating bar already carries", () => {
    const bar = src("components/MobileAppBar.jsx");
    // The four tabs are marked, and the menu is handed only the rest.
    expect(bar).toMatch(/onBar: true/);
    expect(bar, "menu is handed every page again").toMatch(/places=\{items\.filter\(\(i\) => !i\.onBar\)\}/);
  });

  it("opens on the avatar and shows who you are and what you pay for", () => {
    show(<MobileAppBar />);
    fireEvent.click(screen.getByLabelText("Menu"));
    expect(screen.getByText(/Signed in as/i)).toBeTruthy();
    expect(screen.getByText(/YOUR PLAN/i)).toBeTruthy();
    // The pages it should list, and the ones it should not.
    expect(screen.getByText("Customers")).toBeTruthy();
    expect(screen.getByText("Reports")).toBeTruthy();
    expect(screen.queryByText("Today")).toBeNull();
    expect(screen.queryByText("Stock")).toBeNull();
  });

  it("puts the tools in the same list, not behind a second sheet", () => {
    show(<MobileAppBar />);
    fireEvent.click(screen.getByLabelText("Menu"));
    expect(screen.getByText("Money owed")).toBeTruthy();
    expect(screen.getByText("Morning brief")).toBeTruthy();
    expect(screen.getByText(/How to use TechDesk/i)).toBeTruthy();
    // There is nothing left to open a second sheet with.
    expect(screen.queryByText(/^More$/)).toBeNull();
    expect(src("components/MobileAppBar.jsx"), "still wired to MoreSheet").not.toMatch(/MoreSheet/);
  });

  it("gives every row in it a thumb's worth of height", () => {
    const menu = src("mobile/MobileMenu.jsx");
    expect(menu, "rows are not sized off TAP").toMatch(/minHeight: TAP/);
    expect(menu).toMatch(/from "\.\.\/lib\/icons"/);
  });
});

describe("notifications are a sheet too", () => {
  it("is its own phone screen, not a card hung off the bell", () => {
    const notices = src("mobile/MobileNotices.jsx");
    expect(notices, "not a bottom sheet").toMatch(/justify-end/);
    expect(notices, "no sheet corners").toMatch(/rounded-t-\[28px\]/);
    const bar = src("components/MobileAppBar.jsx");
    expect(bar, "the old top tray is still here").not.toMatch(/td-drop absolute inset-x-0 top-0/);
    expect(bar).toMatch(/<MobileNotices/);
  });

  it("opens on the bell and says in words what is waiting", () => {
    show(<MobileAppBar />);
    fireEvent.click(screen.getByLabelText("Notifications"));
    expect(screen.getByText(/What needs you/i)).toBeTruthy();
    expect(screen.getByText(/Nothing needs you/i)).toBeTruthy();
  });

  it("makes clearing a deliberate button, never a small word by the X", () => {
    const notices = src("mobile/MobileNotices.jsx");
    expect(notices, "clearing is not thumb-sized").toMatch(/Mark them all seen/);
    expect(notices, "controls are not sized off TAP").toMatch(/minHeight: TAP/);
    expect(notices, "text-xs controls are web-sized").not.toMatch(/text-xs font-medium/);
  });
});
