import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import SalesPage from "../pages/SalesPage";
import CustomersPage from "../pages/CustomersPage";
import ReportsPage from "../pages/ReportsPage";
import { ThemeProvider } from "../lib/ThemeContext";
import { AuthProvider } from "../lib/AuthContext";
import { SettingsProvider } from "../lib/SettingsContext";
import { LicenseProvider } from "../lib/LicenseContext";
import { HelpProvider } from "../lib/HelpContext";
import { PHONE_MAX } from "../lib/useIsPhone";
import { TAP } from "../lib/icons";

// recharts asks the browser for one of these the moment the desktop
// Reports page mounts; jsdom has none.
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// The second pass: ringing up a sale on a phone, and the two pages that
// were still the desktop grid collapsed into a column.
//
// The thing that must not break here is the sale itself. A phone and a
// desktop now both write one, and if they ever stop going through the
// same saveSale() the two will differ about stock, about cost price and
// about whether a sale counts as paid -- silently, and months later.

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

const show = (ui) =>
  render(
    <MemoryRouter>
      <ThemeProvider><SettingsProvider><LicenseProvider><AuthProvider><HelpProvider>
        {ui}
      </HelpProvider></AuthProvider></LicenseProvider></SettingsProvider></ThemeProvider>
    </MemoryRouter>
  );

const STOCK = [
  { id: "p1", name: "Oraimo 20W charger", stock: 8, price: 6000, costPrice: 4100, category: "Accessories" },
  { id: "p2", name: "Samsung A14 screen", stock: 3, price: 16500, costPrice: 12000, category: "Parts" },
];

const CUSTOMERS = [
  { id: "c1", name: "Grace Peter", phone: "08145569021", email: "", address: "" },
  { id: "c2", name: "Chidi Okafor", phone: "08031234567", email: "", address: "" },
];

const OWED_SALE = {
  id: "s1", invoice: "INV-9", customerId: "c1", customerName: "Grace Peter",
  items: [{ name: "Screen guard", qty: 4, price: 4500, costPrice: 1500 }],
  total: 18000, amountPaid: 0, paymentMethod: "Cash", paymentStatus: "Pending",
  createdAt: new Date().toISOString(),
};

beforeEach(() => {
  // A shop that has not put its name on its receipts gets the setup tour
  // instead of the sale, which is the right behaviour and not what is
  // under test here.
  localStorage.setItem("techdesk_tour_sale_setup_done", "1");
  localStorage.setItem("techdesk_inventory", JSON.stringify(STOCK));
  localStorage.setItem("techdesk_customers", JSON.stringify(CUSTOMERS));
  localStorage.setItem("techdesk_sales", JSON.stringify([OWED_SALE]));
});
afterEach(() => {
  delete window.matchMedia;
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("ringing up a sale on a phone", () => {
  beforeEach(() => setWidth(true));

  function openRingUp() {
    show(<SalesPage />);
    fireEvent.click(screen.getByRole("button", { name: /New sale/i }));
    return screen.getByRole("heading", { name: /Ring up a sale/i });
  }

  it("opens the phone's own screen, not the desktop dialogue", () => {
    openRingUp();
    // The desk's two tabs are the tell: a phone never sees them.
    expect(screen.queryByRole("button", { name: /^Inventory$/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Add item/i })).toBeInTheDocument();
  });

  it("will not save a sale with nothing on it", () => {
    openRingUp();
    expect(screen.getByRole("button", { name: /Save it, nothing paid yet/i })).toBeDisabled();
  });

  it("takes the money through the number pad and writes the sale once", () => {
    openRingUp();
    fireEvent.click(screen.getByRole("button", { name: /Add item/i }));
    fireEvent.click(screen.getByText("Oraimo 20W charger"));

    // Paid in full is the default, and the button says the figure.
    expect(screen.getByRole("button", { name: /Take .*6,000/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Part paid" }));
    ["4", "0", "0", "0"].forEach((k) => fireEvent.click(screen.getByRole("button", { name: k })));
    fireEvent.click(screen.getByRole("button", { name: /Take .*4,000 now/ }));

    const sales = JSON.parse(localStorage.getItem("techdesk_sales"));
    const saved = sales.find((s) => s.id !== "s1");
    expect(sales).toHaveLength(2);
    expect(saved.total).toBe(6000);
    expect(saved.amountPaid).toBe(4000);
    expect(saved.paymentStatus).toBe("Partial");
    // The cost on the day, carried onto the sale: without it every profit
    // figure silently follows whatever the product costs today.
    expect(saved.items[0].costPrice).toBe(4100);
    // And the shelf moved.
    expect(JSON.parse(localStorage.getItem("techdesk_inventory"))[0].stock).toBe(7);
  });

  it("will not sell more of a thing than is on the shelf", () => {
    openRingUp();
    fireEvent.click(screen.getByRole("button", { name: /Add item/i }));
    fireEvent.click(screen.getByText("Samsung A14 screen"));
    for (let i = 0; i < 6; i++) fireEvent.click(screen.getByRole("button", { name: "One more" }));
    expect(screen.getByRole("button", { name: /Take .*49,500/ })).toBeInTheDocument(); // 3 x 16,500
  });

  it("keeps every control it draws at the tap floor", () => {
    openRingUp();
    const sized = [...document.querySelectorAll("button[style*='min-height'], button[style*='min-width']")];
    expect(sized.length).toBeGreaterThan(4);
    for (const el of sized) {
      const h = Number.parseInt(el.style.minHeight || "99", 10);
      const w = Number.parseInt(el.style.minWidth || "99", 10);
      expect(Math.min(h, w)).toBeGreaterThanOrEqual(TAP);
    }
  });
});

describe("the phone's Customers screen", () => {
  beforeEach(() => setWidth(true));

  it("puts whoever owes at the top of the list", () => {
    show(<CustomersPage />);
    const names = [...document.querySelectorAll("span.font-semibold")]
      .map((n) => n.textContent)
      .filter((n) => n === "Grace Peter" || n === "Chidi Okafor");
    expect(names[0]).toBe("Grace Peter");
  });

  it("keeps the money off a worker's phone", () => {
    // No owner is signed in here, so isAdmin is false -- which is exactly
    // the case the guard exists for. A worker must not be handed the
    // shop's takings or its debts on a screen they can open in a shop.
    show(<CustomersPage />);
    expect(screen.queryByText(/18,000 owed/)).toBeNull();
    expect(screen.queryByText(/Owing/)).toBeNull();
  });

  it("draws the phone screen and not the desktop table", () => {
    show(<CustomersPage />);
    expect(screen.getByPlaceholderText(/A name or a phone number/i)).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/Search name, phone, email or address/i)).toBeNull();
  });
});

describe("the phone's Reports screen", () => {
  beforeEach(() => setWidth(true));

  it("writes each breakdown as a label and a number, never a collapsed table", () => {
    show(<ReportsPage />);
    expect(screen.getByRole("heading", { name: /^Reports$/ })).toBeInTheDocument();
    expect(screen.getByText(/Money in,/)).toBeInTheDocument();
    expect(screen.getByText("Sales made")).toBeInTheDocument();
    // The desktop screen's own tables must not be here: those are the
    // ones that turn into unlabelled stacked numbers at 390px.
    expect(screen.queryByText("What came in, day by day")).toBeNull();
    expect(screen.getByText("What sold best")).toBeInTheDocument();
  });

  it("draws the desktop screen on a desktop", () => {
    setWidth(false);
    show(<ReportsPage />);
    expect(screen.getByText("What came in, day by day")).toBeInTheDocument();
    expect(screen.getByText("Who did the work")).toBeInTheDocument();
    expect(screen.queryByText("What sold best")).toBeNull();
  });
});

describe("what the source has to keep doing", () => {
  const read = (f) => readFileSync(join(process.cwd(), "src", f), "utf8");

  it("writes every sale through the one saveSale, from both screens", () => {
    for (const f of ["components/NewSaleModal.jsx", "mobile/MobileNewSale.jsx"]) {
      const src = read(f);
      expect(src).toMatch(/saveSale\(/);
      // Neither screen may build its own payload: that is how the two drift.
      expect(src).not.toMatch(/db\.createSale\(/);
      expect(src).not.toMatch(/db\.updateSale\(/);
    }
  });

  it("does not auto-fire the page tours on a phone", () => {
    const src = read("App.jsx");
    expect(src).toMatch(/if \(phone\) return undefined;/);
  });

  it("offers one call to action on an empty screen, not two", () => {
    for (const f of ["mobile/MobileSales.jsx", "mobile/MobileRepairs.jsx", "mobile/MobileStock.jsx", "mobile/MobileCustomers.jsx"]) {
      expect(read(f)).toMatch(/\.length > 0 && \(\s*<BottomAction/);
    }
  });

  it("keeps Customers and Reports on one tree, not two", () => {
    for (const f of ["pages/CustomersPage.jsx", "pages/ReportsPage.jsx"]) {
      const src = read(f);
      expect(src).toMatch(/\{phone && \(?\s*</);
      expect(src).toMatch(/\{!phone && \(/);
    }
  });
});
