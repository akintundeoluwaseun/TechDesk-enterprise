import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, renderHook } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import SalesPage from "../pages/SalesPage";
import MobileNav from "../components/MobileNav";
import { ThemeProvider } from "../lib/ThemeContext";
import { AuthProvider } from "../lib/AuthContext";
import { SettingsProvider } from "../lib/SettingsContext";
import { LicenseProvider } from "../lib/LicenseContext";
import { HelpProvider, useHelp } from "../lib/HelpContext";
import { useIsPhone, PHONE_MAX } from "../lib/useIsPhone";
import { TAP } from "../lib/icons";

// The phone shell: a separate set of screens, chosen in JavaScript.
//
// Two things here are easy to break and silent when broken. The first is
// rendering both shells at once -- CSS would hide one of them, so nothing
// looks wrong, while every input id exists twice and a screen reader reads
// the page twice over. The second is a control slipping back under the tap
// floor, which is what made the old phone app feel like a web page.

const SALES = [
  {
    id: "s1", invoice: "INV-1", customerName: "Amaka Udo",
    items: [{ name: "Charger", qty: 1, price: 6000 }], total: 6000,
    amountPaid: 6000, paymentMethod: "Cash", createdAt: new Date().toISOString(),
  },
  {
    id: "s2", invoice: "INV-2", customerName: "Yusuf Bello",
    items: [{ name: "Spark 10", qty: 1, price: 42000 }], total: 42000,
    amountPaid: 34000, paymentMethod: "Cash", createdAt: new Date().toISOString(),
  },
];

function setWidth(phone) {
  // jsdom has no matchMedia at all, which is itself the desktop case.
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

const show = (ui) =>
  render(
    <MemoryRouter>
      <ThemeProvider><SettingsProvider><LicenseProvider><AuthProvider><HelpProvider>
        {ui}
      </HelpProvider></AuthProvider></LicenseProvider></SettingsProvider></ThemeProvider>
    </MemoryRouter>
  );

beforeEach(() => {
  localStorage.setItem("techdesk_sales", JSON.stringify(SALES));
});
afterEach(() => {
  delete window.matchMedia;
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("which shell a screen gets", () => {
  it("says desktop where matchMedia does not exist, rather than throwing", () => {
    setWidth(false);
    const { result } = renderHook(() => useIsPhone());
    expect(result.current).toBe(false);
  });

  it("says phone below the md breakpoint", () => {
    setWidth(true);
    const { result } = renderHook(() => useIsPhone());
    expect(result.current).toBe(true);
  });

  it("draws the phone screen and NOT the desktop one", () => {
    setWidth(true);
    show(<SalesPage />);
    expect(screen.getByPlaceholderText(/Search a customer or receipt/i)).toBeInTheDocument();
    // The desktop page's own search box must not also be in the document:
    // one tree, not two hidden behind a class.
    expect(screen.queryByPlaceholderText(/Search by invoice or customer/i)).toBeNull();
  });

  it("draws the desktop screen and NOT the phone one", () => {
    setWidth(false);
    show(<SalesPage />);
    expect(screen.getByPlaceholderText(/Search by invoice or customer/i)).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/Search a customer or receipt/i)).toBeNull();
  });
});

describe("the phone's Sales screen", () => {
  beforeEach(() => setWidth(true));

  it("says what is still owed, not just that something is pending", () => {
    show(<SalesPage />);
    expect(screen.getByText(/8,000 left/)).toBeInTheDocument();
    expect(screen.getAllByText(/^Paid$/).length).toBeGreaterThan(0);
  });

  it("puts one primary action at thumb height", () => {
    show(<SalesPage />);
    const action = screen.getByRole("button", { name: /New sale/i });
    expect(Number.parseInt(action.style.minHeight, 10)).toBeGreaterThanOrEqual(TAP);
  });

  it("keeps every control it draws at the tap floor", () => {
    show(<SalesPage />);
    // Only the controls that set their own height are checked here: jsdom
    // has no layout, so a class-driven height is invisible to it. These are
    // exactly the ones that used to be 34 and 38px.
    const sized = Array.from(document.querySelectorAll("button[style*='min-height']"));
    expect(sized.length).toBeGreaterThan(3);
    for (const el of sized) {
      expect(Number.parseInt(el.style.minHeight, 10)).toBeGreaterThanOrEqual(TAP);
    }
  });
});

describe("the floating bar", () => {
  it("carries the four things a shop touches all day, and says which it is on", () => {
    setWidth(true);
    show(<MobileNav />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(nav.className).toMatch(/fixed/);
    // Floating, not welded to the bottom edge: inset on both sides and
    // rounded all the way round. This is the single change that stops the
    // bar reading as a web page's nav.
    expect(nav.className).toMatch(/inset-x-4/);
    expect(nav.className).toMatch(/rounded-\[26px\]/);
    for (const label of ["Today", "Sales", "Repairs", "Stock"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(nav.querySelectorAll("a")).toHaveLength(4);
  });
});

describe("the pages themselves", () => {
  const read = (f) => readFileSync(join(process.cwd(), "src/pages", f), "utf8");

  it("never render both shells at once", () => {
    for (const f of ["DashboardPage.jsx", "SalesPage.jsx", "RepairsPage.jsx", "InventoryPage.jsx"]) {
      const src = read(f);
      expect(src, f).toMatch(/\{phone &&/);
      expect(src, f).toMatch(/\{!phone &&/);
      // The CSS escape hatch is what leaves two trees in the DOM.
      expect(src, f).not.toMatch(/hidden md:block flex-1/);
    }
  });

  it("hand the phone screen only the sales this user may see", () => {
    // visibleSales gives a worker the day and the owner the lot. The
    // phone screen gets its own list, so passing it the raw one would
    // undo that without anything failing.
    const src = read("SalesPage.jsx");
    expect(src).toMatch(/sales=\{visible\}/);
    expect(src).not.toMatch(/sales=\{sales\}/);
  });

  it("keep their modals out of the desktop-only branch", () => {
    // A modal inside `{!phone && ...}` simply never opens on a phone --
    // which is how the upgrade screen went missing from Android once
    // already.
    const src = read("SalesPage.jsx");
    const desktopEnds = src.indexOf("    )}");
    expect(desktopEnds).toBeGreaterThan(0);
    expect(src.indexOf("{showModal && (")).toBeGreaterThan(desktopEnds);
  });
});

describe("what a phone is shown on launch", () => {
  // The tutorial opened on every startup until someone found the tick box
  // inside it. On a desktop it is a panel beside the app; on a phone it is
  // the whole screen in front of a shop that opened the app to sell
  // something.
  function Probe() {
    const { open } = useHelp();
    return <span data-testid="tutorial">{open ? "open" : "shut"}</span>;
  }

  it("does not put the tutorial over the app on a phone", () => {
    setWidth(true);
    render(<HelpProvider><Probe /></HelpProvider>);
    expect(screen.getByTestId("tutorial").textContent).toBe("shut");
  });

  it("still opens it on a desktop, where it has somewhere to sit", () => {
    setWidth(false);
    render(<HelpProvider><Probe /></HelpProvider>);
    expect(screen.getByTestId("tutorial").textContent).toBe("open");
  });
});
