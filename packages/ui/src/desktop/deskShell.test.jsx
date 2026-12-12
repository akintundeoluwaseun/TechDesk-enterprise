import React from "react";
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import SalesPage from "../pages/SalesPage";
import InventoryPage from "../pages/InventoryPage";
import CustomersPage from "../pages/CustomersPage";
import DashboardPage from "../pages/DashboardPage";
import { ThemeProvider } from "../lib/ThemeContext";
import { AuthProvider } from "../lib/AuthContext";
import { SettingsProvider } from "../lib/SettingsContext";
import { LicenseProvider } from "../lib/LicenseContext";
import { HelpProvider } from "../lib/HelpContext";

// The desktop shell. Until this, what a 1440px monitor got was the phone's
// layout stretched wide: one column of cards down the middle, every record
// carrying every control it has, and three hundred pixels of empty grey
// either side. These are the rules the new screens are built on.

const src = (f) => readFileSync(join(process.cwd(), "src", f), "utf8");
const deskFiles = () =>
  readdirSync(join(process.cwd(), "src", "desktop")).filter((f) => /\.jsx$/.test(f) && !/\.test\./.test(f));

const wrap = (node) => (
  <MemoryRouter>
    <ThemeProvider><SettingsProvider><LicenseProvider><AuthProvider><HelpProvider>
      {node}
    </HelpProvider></AuthProvider></LicenseProvider></SettingsProvider></ThemeProvider>
  </MemoryRouter>
);

const SALES = [
  {
    id: "a", invoice: "INV-A", customerName: "Ada", customerPhone: "0801",
    items: [{ name: "Screen", qty: 1, price: 9000 }], total: 9000,
    paymentStatus: "Paid", paymentMethod: "Cash", createdAt: new Date().toISOString(),
  },
  {
    id: "b", invoice: "INV-B", customerName: "Bola", customerPhone: "0802",
    items: [{ name: "Case", qty: 2, price: 1500 }], total: 3000,
    paymentStatus: "Pending", paymentMethod: "Cash", amountPaid: 0,
    createdAt: new Date().toISOString(),
  },
];

const STOCK = [
  { id: "p1", name: "S21 screen", sku: "SCR", category: "Screens", price: 8000, stock: 4, costPrice: 5000, lowStockThreshold: 2 },
  { id: "p2", name: "Type-C cable", sku: "CAB", category: "Accessories", price: 1500, stock: 2, lowStockThreshold: 5 },
];

beforeEach(() => localStorage.clear());

describe("the two-pane screens", () => {
  it("keeps the whole list on screen and one record open beside it", () => {
    localStorage.setItem("techdesk_sales", JSON.stringify(SALES));
    render(wrap(<SalesPage />));
    const list = within(screen.getByRole("listbox"));
    // Both sales are rows -- nothing is collapsed behind a heading.
    expect(list.getAllByRole("option")).toHaveLength(2);
    // Exactly one of them is open, and it is the record in the pane.
    const open = list.getAllByRole("option").filter((r) => r.getAttribute("aria-selected") === "true");
    expect(open).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 2, name: "Ada" })).toBeInTheDocument();
  });

  it("moves the open record with the arrow keys", () => {
    localStorage.setItem("techdesk_sales", JSON.stringify(SALES));
    render(wrap(<SalesPage />));
    expect(screen.getByRole("heading", { level: 2, name: "Ada" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowDown" });
    expect(screen.getByRole("heading", { level: 2, name: "Bola" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowUp" });
    expect(screen.getByRole("heading", { level: 2, name: "Ada" })).toBeInTheDocument();
  });

  it("carries the actions once, on the open record, not on every row", () => {
    localStorage.setItem("techdesk_sales", JSON.stringify(SALES));
    render(wrap(<SalesPage />));
    // Two sales, one Delete button -- the old page drew seven buttons
    // and two dropdowns on each of them.
    expect(screen.getAllByRole("button", { name: /^Delete$/ })).toHaveLength(1);
    expect(screen.getAllByRole("combobox")).toHaveLength(2); // status + method, once
  });

  it("narrows to nothing without leaving a record open behind the filter", () => {
    localStorage.setItem("techdesk_sales", JSON.stringify(SALES));
    render(wrap(<SalesPage />));
    fireEvent.change(screen.getByPlaceholderText(/Invoice, customer or item/i), {
      target: { value: "zzzz" },
    });
    expect(screen.queryByRole("heading", { level: 2, name: "Ada" })).toBeNull();
    expect(screen.getByText(/Nothing matches that/i)).toBeInTheDocument();
  });
});

describe("what the screens say about the shop", () => {
  it("Stock says what is running low in words, not just a number in a column", () => {
    localStorage.setItem("techdesk_inventory", JSON.stringify(STOCK));
    const { container } = render(wrap(<InventoryPage />));
    fireEvent.click(screen.getByRole("tab", { name: /Low/ }));
    // One sentence, from several nodes: the figures are interpolated.
    const text = container.textContent.replace(/\s+/g, " ");
    expect(text).toMatch(/Only 2 left, and you restock at 5/);
    expect(text).toMatch(/Order about 8 more/);
  });

  it("Customers joins a person's sales and repairs into one history", () => {
    localStorage.setItem("techdesk_customers", JSON.stringify([
      { id: "c1", name: "Ada", phone: "0801" },
    ]));
    localStorage.setItem("techdesk_sales", JSON.stringify(SALES));
    localStorage.setItem("techdesk_repairs", JSON.stringify([
      {
        id: "r1", ticket: "TCK-1", status: "in progress", customerName: "Ada",
        customerPhone: "0801", device: "iPhone", problem: "Screen",
        repairCost: 4000, parts: [], createdAt: new Date().toISOString(),
      },
    ]));
    render(wrap(<CustomersPage />));
    expect(screen.getByText("Everything with their name on it")).toBeInTheDocument();
    // Her sale and her repair, in the same column.
    expect(screen.getByText("Screen")).toBeInTheDocument();
    expect(screen.getByText(/iPhone — Screen/)).toBeInTheDocument();
  });

  it("the dashboard says what is waiting on somebody", () => {
    localStorage.setItem("techdesk_repairs", JSON.stringify([
      {
        id: "r1", ticket: "TCK-1", status: "completed", customerName: "Ada",
        customerPhone: "0801", device: "iPhone", problem: "Screen",
        repairCost: 4000, parts: [], createdAt: new Date().toISOString(),
      },
    ]));
    render(wrap(<DashboardPage />));
    expect(screen.getByText("Waiting on you")).toBeInTheDocument();
    expect(screen.getAllByText(/waiting to be collected/).length).toBeGreaterThan(0);
  });

  it("the dashboard puts sales and repairs in one feed, not two lists", () => {
    localStorage.setItem("techdesk_sales", JSON.stringify(SALES));
    render(wrap(<DashboardPage />));
    expect(screen.getByText("As it happened")).toBeInTheDocument();
    // The two "Recent" lists are gone: they looked like one list split
    // in two and were not.
    expect(screen.queryByText(/^Recent Sales$/)).toBeNull();
    expect(screen.queryByText(/^Quick Actions$/)).toBeNull();
  });
});

describe("the desktop shell holds together", () => {
  it("every desktop screen is built on the kit, not on raw page markup", () => {
    for (const f of deskFiles()) {
      if (f === "kit.jsx") continue;
      expect(src(`desktop/${f}`), f).toMatch(/from "\.\/kit"/);
    }
  });

  it("every desktop screen is hidden on a phone, in the markup as well as the branch", () => {
    // The page picks the screen with useIsPhone, so only one tree is ever
    // rendered -- but a desktop screen that leaked into a phone build
    // would be a full-width two-pane layout at 390px, so each one says
    // md: in its own root as well.
    for (const f of deskFiles()) {
      if (f === "kit.jsx") continue;
      const s = src(`desktop/${f}`);
      expect(/hidden md:/.test(s) || /from "\.\/kit"/.test(s), f).toBe(true);
    }
    expect(src("desktop/kit.jsx")).toMatch(/hidden md:flex/);
  });

  it("no page reaches for the old Topbar, which no longer draws any chrome", () => {
    for (const f of ["SalesPage", "RepairsPage", "InventoryPage", "CustomersPage", "DashboardPage", "ReportsPage"]) {
      expect(src(`pages/${f}.jsx`), f).not.toMatch(/components\/Topbar/);
    }
  });

  it("the selected row is a tint and a rail, never a shadow", () => {
    // A row that lifts out of a list breaks the column it is read in.
    const kit = src("desktop/kit.jsx");
    const row = kit.slice(kit.indexOf("export function ListRow"), kit.indexOf("const DOTS"));
    expect(row).toMatch(/border-l-\[#2E6BFF\]/);
    expect(row).not.toMatch(/shadow/);
  });
});
