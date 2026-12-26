import React from "react";
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ActivityLogsPage from "../pages/ActivityLogsPage";
import ShopMark from "../components/ShopMark";
import { ThemeProvider } from "../lib/ThemeContext";
import { SettingsProvider } from "../lib/SettingsContext";
import { AuthProvider } from "../lib/AuthContext";
import { HelpProvider } from "../lib/HelpContext";
import { PHONE_MAX } from "../lib/useIsPhone";

// Activity, and the shop's own face.
//
// The log was the desktop page at 412px: seven counter tiles above a
// table, and every entry stamped with a full date whether it happened an
// hour ago or in March. And the shop's logo -- the one thing in the app
// that is actually the shop's own -- only ever reached its receipts: the
// phone's header showed the initial of whoever was signed in, and the
// desktop sidebar showed TechDesk's own mark.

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

const hoursAgo = (h) => new Date(Date.now() - h * 3600000).toISOString();

// The clock is frozen at midday, because these fixtures say "2 hours ago"
// and "30 hours ago" but the test below reads them as Today and Yesterday,
// and whether that is true depends on the hour the suite happens to run at.
// 30 hours before 05:41 is two calendar days back, not one, so this file
// failed every night between midnight and 06:00 and passed every morning.
// It went red on an ordinary release with nothing committed against it.
//
// Midday local, not UTC, so the offsets land on the same calendar days in
// every timezone a runner might be set to.
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));
  localStorage.setItem(
    "techdesk_activity",
    JSON.stringify([
      { id: "a1", type: "sale", message: "Sold iPhone 11 screen", actor: "Admin", createdAt: hoursAgo(2) },
      { id: "a2", type: "sale", message: "Sold a charger", actor: "Admin", createdAt: hoursAgo(5) },
      { id: "a3", type: "repair", message: "Logged a Tecno Spark", actor: "Ada", createdAt: hoursAgo(30) },
    ]),
  );
});

afterEach(() => {
  vi.useRealTimers();
  setWidth(false);
  localStorage.clear();
});

const show = () =>
  render(
    <MemoryRouter>
      <ThemeProvider>
        <SettingsProvider>
          <AuthProvider>
            <HelpProvider>
              <ActivityLogsPage />
            </HelpProvider>
          </AuthProvider>
        </SettingsProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );

describe("activity on a phone", () => {
  it("groups the log by day instead of stamping every row with a date", () => {
    setWidth(true);
    show();
    expect(screen.getByText("Today")).toBeTruthy();
    expect(screen.getByText("Yesterday")).toBeTruthy();
    expect(screen.getByText("Sold iPhone 11 screen")).toBeTruthy();
  });

  it("offers only the kinds this shop has actually done", () => {
    setWidth(true);
    show();
    // Two sales and one repair happened; nothing was deleted or restored,
    // so those chips are not there to be scrolled past.
    expect(screen.getByRole("button", { name: /Everything/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Sale/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Repair/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Transfer/ })).toBeNull();
  });

  it("leaves the desktop its counter tiles", () => {
    setWidth(false);
    show();
    expect(screen.getByText("Activity Logs")).toBeTruthy();
    expect(screen.queryByText("What has happened")).toBeNull();
  });
});

describe("the shop's own face", () => {
  const withSettings = (el) =>
    render(
      <ThemeProvider>
        <SettingsProvider>{el}</SettingsProvider>
      </ThemeProvider>,
    );

  it("shows the logo the shop uploaded, wherever the shop is shown", () => {
    localStorage.setItem(
      "techdesk_settings",
      JSON.stringify({ shopName: "Ade Gadgets", logo: "data:image/png;base64,iVBORw0KGgo=" }),
    );
    const { container } = withSettings(<ShopMark size={36} />);
    const img = container.querySelector("img");
    expect(img).toBeTruthy();
    expect(img.getAttribute("src")).toMatch(/^data:image\/png/);
  });

  it("falls back to the shop's initial, not the person signed in", () => {
    localStorage.setItem("techdesk_settings", JSON.stringify({ shopName: "Ade Gadgets" }));
    const { container } = withSettings(<ShopMark size={36} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe("A");
  });

  it("is what the phone header and the menu both draw", () => {
    const { readFileSync } = require("node:fs");
    const { join } = require("node:path");
    const src = (p) => readFileSync(join(process.cwd(), "src", p), "utf8");
    for (const f of ["components/MobileAppBar.jsx", "mobile/MobileMenu.jsx", "components/Sidebar.jsx"]) {
      expect(src(f), f).toMatch(/<ShopMark/);
    }
  });
});
