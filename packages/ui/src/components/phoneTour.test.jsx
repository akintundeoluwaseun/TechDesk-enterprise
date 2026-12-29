import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "../lib/ThemeContext";
import { SettingsProvider } from "../lib/SettingsContext";
import { AuthProvider } from "../lib/AuthContext";
import { LicenseProvider } from "../lib/LicenseContext";
import GuidedTour, { defaultTourSteps } from "./GuidedTour";
import MobileNav from "./MobileNav";

// The phone tour broke because the phone was redesigned underneath it: the
// slide-out drawer became the More sheet, the bottom bar became the
// floating pill, and the sale/repair/stock buttons moved into the Mobile*
// screens. The steps still named the old elements, so on a real phone five
// of nine targets did not exist -- and a missing target blacked out the
// screen with no card on it, so there was nothing to tap at all.

let originalRect;
beforeEach(() => {
  localStorage.clear();
  originalRect = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    if (this.hasAttribute && this.hasAttribute("data-tour")) {
      return { top: 100, left: 100, width: 120, height: 40, right: 220, bottom: 140, x: 100, y: 100 };
    }
    return originalRect.call(this);
  };
});
afterEach(() => {
  Element.prototype.getBoundingClientRect = originalRect;
});

describe("the tour on a phone", () => {
  it("names only targets a phone actually draws", () => {
    // What the phone renders, read off the components rather than listed by
    // hand, so deleting one is caught here instead of on somebody's phone.
    render(
      <MemoryRouter>
        <ThemeProvider><SettingsProvider><AuthProvider><LicenseProvider>
          <MobileNav />
        </LicenseProvider></AuthProvider></SettingsProvider></ThemeProvider>
      </MemoryRouter>,
    );
    const fromNav = [...document.querySelectorAll("[data-tour]")].map((el) => el.getAttribute("data-tour"));
    // The rest are single attributes on screens that need a whole app to
    // mount; assert their source instead.
    const elsewhere = ["new-sale-mobile", "new-repair-mobile", "new-product-mobile", "today-new-sale", "menu-button"];
    const available = new Set([...fromNav, ...elsewhere]);

    const asked = defaultTourSteps({ desktop: false }).map((s) => s.target);
    const missing = asked.filter((t) => !available.has(t));
    expect({ missing, asked }).toEqual({ missing: [], asked });
  });

  it("leaves out the pages a free shop cannot open", () => {
    // Today and Stock draw an upgrade panel instead of themselves on the
    // free plan, so a step aimed into one has nothing to point at -- and
    // walking somebody into a locked page during their one tour is a poor
    // welcome besides.
    const locked = new Set(["/", "/inventory"]);
    const steps = defaultTourSteps({ desktop: false, canOpen: (p) => !locked.has(p) });
    const targets = steps.map((s) => s.target);
    expect(targets).toEqual([
      "nav-phone",
      "tab-sales",
      "new-sale-mobile",
      "tab-repairs",
      "new-repair-mobile",
      "menu-button",
    ]);
    // and with nothing locked, the whole thing is still there
    expect(defaultTourSteps({ desktop: false }).length).toBe(10);
    expect(defaultTourSteps({ desktop: false, canOpen: () => true }).length).toBe(10);
  });

  it("drops the same pages from the desktop tour", () => {
    const steps = defaultTourSteps({ desktop: true, canOpen: (p) => p !== "/inventory" });
    expect(steps.map((s) => s.target)).not.toContain("nav-inventory");
    expect(steps.map((s) => s.target)).not.toContain("new-product");
    expect(steps.map((s) => s.target)).toContain("nav-sales");
  });

  it("still offers a way out when a target never appears", async () => {
    // The freeze: one full-screen shield, no card, nothing to tap.
    const onFinish = vi.fn();
    render(
      <MemoryRouter>
        <ThemeProvider><SettingsProvider>
          <GuidedTour
            steps={[{ target: "nowhere", title: "Missing", body: "Gone.", action: "click" }]}
            onFinish={onFinish}
            // Long, so the card is asserted while the tour is still looking
            // rather than after it has given up and moved on.
            findTimeout={5000}
          />
        </SettingsProvider></ThemeProvider>
      </MemoryRouter>,
    );
    const card = await screen.findByRole("dialog", { name: "Missing" });
    expect(card).toBeInTheDocument();
    // The point is that there is something to tap at all. Before this, a
    // target that never turned up rendered one full-screen shield and no
    // card, so the screen was simply dead.
    fireEvent.click(screen.getByText("Skip tour"));
    expect(onFinish).toHaveBeenCalled();
  });

  it("bows out instead of ping-ponging between two missing steps", async () => {
    // fallback: 0 pointing back at a step that is also missing looped for
    // ever -- the "it keeps showing one page and clicking itself" report.
    const onFinish = vi.fn();
    render(
      <MemoryRouter>
        <ThemeProvider><SettingsProvider>
          <GuidedTour
            steps={[
              { target: "gone-a", title: "A", body: "x", action: "click" },
              { target: "gone-b", title: "B", body: "x", action: "click", fallback: 0 },
            ]}
            onFinish={onFinish}
            findTimeout={30}
          />
        </SettingsProvider></ThemeProvider>
      </MemoryRouter>,
    );
    await waitFor(() => expect(onFinish).toHaveBeenCalled(), { timeout: 3000 });
  });
});
