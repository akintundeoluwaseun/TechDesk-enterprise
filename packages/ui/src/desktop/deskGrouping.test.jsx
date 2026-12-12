import React from "react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SalesPage from "../pages/SalesPage";
import RepairsPage from "../pages/RepairsPage";
import { ThemeProvider } from "../lib/ThemeContext";
import { AuthProvider } from "../lib/AuthContext";
import { SettingsProvider } from "../lib/SettingsContext";
import { LicenseProvider } from "../lib/LicenseContext";
import { HelpProvider } from "../lib/HelpContext";

// The desktop screens used to break both pages into Today / This Week /
// This Month / Older, with the older two collapsed. That was a phone's
// answer to a long list on a screen that has room for the list: it hid
// records behind headings and gave a sale and a repair the same shape,
// when the two are not read the same way at all.
//
// A sale is a thing that happened, so Sales is grouped by the day it
// happened on. A repair is a thing in progress, so the bench is grouped
// by where each job has got to.

const NOW = new Date("2026-09-24T14:00:00+01:00");
const at = (iso) => new Date(iso).toISOString();

const SALES = [
  {
    id: "s-today", invoice: "INV-1", customerName: "Today Customer",
    items: [{ name: "Screen", qty: 1, price: 5000 }], total: 5000,
    paymentStatus: "Paid", paymentMethod: "Cash", createdAt: at("2026-09-24T09:00:00+01:00"),
  },
  {
    id: "s-yesterday", invoice: "INV-2", customerName: "Yesterday Customer",
    items: [{ name: "Case", qty: 1, price: 2000 }], total: 2000,
    paymentStatus: "Paid", paymentMethod: "Cash", createdAt: at("2026-09-23T09:00:00+01:00"),
  },
  {
    id: "s-month", invoice: "INV-3", customerName: "Earlier Customer",
    items: [{ name: "Charger", qty: 1, price: 3000 }], total: 3000,
    paymentStatus: "Paid", paymentMethod: "Cash", createdAt: at("2026-09-05T09:00:00+01:00"),
  },
];

const REPAIRS = [
  {
    id: "r-bench", ticket: "TCK-1", status: "in progress", paymentStatus: "Unpaid",
    device: "iPhone 11", problem: "Cracked screen", customerName: "Bench Customer",
    customerPhone: "0800", repairCost: 5000, parts: [], createdAt: at("2026-09-24T09:00:00+01:00"),
  },
  {
    id: "r-parts", ticket: "TCK-2", status: "awaiting parts", paymentStatus: "Unpaid",
    device: "S21", problem: "Battery", customerName: "Parts Customer",
    customerPhone: "0801", repairCost: 3000, parts: [], createdAt: at("2026-09-22T09:00:00+01:00"),
  },
  {
    id: "r-ready", ticket: "TCK-3", status: "completed", paymentStatus: "Unpaid",
    device: "Tecno Spark", problem: "Charging port", customerName: "Ready Customer",
    customerPhone: "0802", repairCost: 2500, parts: [], createdAt: at("2026-09-05T09:00:00+01:00"),
  },
  {
    id: "r-gone", ticket: "TCK-4", status: "delivered", paymentStatus: "Paid",
    device: "Infinix Hot", problem: "Speaker", customerName: "Collected Customer",
    customerPhone: "0803", repairCost: 1500, parts: [], createdAt: at("2026-08-15T09:00:00+01:00"),
  },
];

// A name on this screen is in two places at once -- the row in the list
// and the record open beside it -- which is the point of the layout, so
// the assertions say which pane they mean.
const list = () => within(screen.getByRole("listbox"));
const inList = (text) => list().queryAllByText(text).length;

const wrap = (node) => (
  <MemoryRouter>
    <ThemeProvider><SettingsProvider><LicenseProvider><AuthProvider><HelpProvider>
      {node}
    </HelpProvider></AuthProvider></LicenseProvider></SettingsProvider></ThemeProvider>
  </MemoryRouter>
);

function showSales() {
  localStorage.setItem("techdesk_sales", JSON.stringify(SALES));
  return render(wrap(<SalesPage />));
}

function showRepairs(rows = REPAIRS) {
  localStorage.setItem("techdesk_repairs", JSON.stringify(rows));
  return render(wrap(<RepairsPage />));
}

describe("the desktop groups a day of sales and a bench of repairs", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("Sales opens on today, and says how many the other ranges hold", () => {
    showSales();
    // The range buttons carry their own counts, so narrowing the list
    // never hides a number the shop then has to go looking for.
    expect(screen.getByRole("tab", { name: /Today/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: /All/ })).toBeInTheDocument();
    expect(inList("Today Customer")).toBe(1);
    expect(inList("Yesterday Customer")).toBe(0);
  });

  it("Sales groups by the day it happened on, in words", () => {
    showSales();
    fireEvent.click(screen.getByRole("tab", { name: /All/ }));
    expect(inList("Today")).toBe(1);
    expect(inList("Yesterday")).toBe(1);
    // Nothing is collapsed: every sale in range is on the screen.
    expect(inList("Today Customer")).toBe(1);
    expect(inList("Yesterday Customer")).toBe(1);
    expect(inList("Earlier Customer")).toBe(1);
  });

  it("Sales search finds a sale in any range it is showing", () => {
    showSales();
    fireEvent.click(screen.getByRole("tab", { name: /All/ }));
    fireEvent.change(screen.getByPlaceholderText(/invoice, customer or item/i), {
      target: { value: "INV-3" },
    });
    expect(inList("Earlier Customer")).toBe(1);
    expect(inList("Today Customer")).toBe(0);
  });

  it("the open sale follows the list rather than outliving it", () => {
    showSales();
    fireEvent.click(screen.getByRole("tab", { name: /All/ }));
    fireEvent.change(screen.getByPlaceholderText(/invoice, customer or item/i), {
      target: { value: "INV-3" },
    });
    // The detail pane is showing the one sale that survived the search,
    // not the one that was open before it.
    expect(screen.getByRole("heading", { level: 2, name: "Earlier Customer" })).toBeInTheDocument();
  });

  it("Repairs groups the bench by where each job has got to", () => {
    showRepairs();
    expect(inList("On the bench")).toBe(1);
    expect(inList("Waiting on parts")).toBe(1);
    // The bench view holds the live jobs only -- finished and collected
    // are their own views, because they are not work any more.
    expect(inList("iPhone 11")).toBe(1);
    expect(inList("S21")).toBe(1);
    expect(inList("Tecno Spark")).toBe(0);
  });

  it("Repairs: Ready shows what is waiting to be collected", () => {
    showRepairs();
    fireEvent.click(screen.getByRole("tab", { name: /Ready/ }));
    expect(inList("Tecno Spark")).toBe(1);
    expect(inList("iPhone 11")).toBe(0);
  });

  it("Repairs counts the whole bench in the strip, not just the view", () => {
    showRepairs();
    // One job is finished and waiting; the bench view cannot contain it,
    // and a figure that read 0 here would contradict the app's own
    // "waiting to be collected" prompt.
    const ready = screen.getByText("Ready to collect").parentElement;
    expect(ready.textContent).toMatch(/1/);
  });
});
