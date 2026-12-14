import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Sidebar from "./Sidebar";
import { ThemeProvider } from "../lib/ThemeContext";
import { AuthProvider } from "../lib/AuthContext";
import { SettingsProvider } from "../lib/SettingsContext";
import { LicenseProvider } from "../lib/LicenseContext";

// The menu, after the complaint that it had never actually been redesigned.
//
// It was eight identical rounded pills in one column, a 70px logo card on
// top, and three stacked blocks at the bottom: More, a full-width black
// Upgrade slab, and the user in a bordered card. Nothing in it said which
// of the eight a shop would reach for, and the loudest thing on the desk,
// all day, was an advert -- shown to shops that had already paid.

const src = readFileSync(join(process.cwd(), "src/components/Sidebar.jsx"), "utf8");

function mount(at = "/") {
  return render(
    <MemoryRouter initialEntries={[at]}>
      <ThemeProvider><SettingsProvider><LicenseProvider><AuthProvider>
        <Sidebar onOpenActivation={() => {}} />
      </AuthProvider></LicenseProvider></SettingsProvider></ThemeProvider>
    </MemoryRouter>
  );
}

describe("the desktop menu", () => {
  it("splits the pages the way the work does", () => {
    mount();
    // The three a counter touches all day, then the four you open to look
    // something up. Settings is neither, so it is not under either heading.
    expect(screen.getByText("Counter")).toBeInTheDocument();
    expect(screen.getByText("Records")).toBeInTheDocument();
    const order = (s) => src.indexOf(s);
    expect(order('label: "Counter"')).toBeLessThan(order('label: "Records"'));
    expect(order('to: "/sales"')).toBeLessThan(order('label: "Records"'));
    expect(order('to: "/inventory"')).toBeGreaterThan(order('label: "Records"'));
    expect(order("SETTINGS_ITEM")).toBeGreaterThan(order('label: "Records"'));
  });

  it("marks the page you are on without filling it in", () => {
    mount("/");
    const row = screen.getByText("Dashboard").closest("a");
    expect(row.className).not.toMatch(/bg-blue-50|bg-neutral-800/);
    // A bar at the left edge, which is the only thing wearing the accent.
    expect(row.querySelector(".bg-blue-600")).toBeTruthy();
  });

  it("states the plan in a line instead of shouting it in a slab", () => {
    mount();
    // Free, in this test's default -- so it is still the offer, just quiet.
    expect(screen.getByText("Free plan")).toBeInTheDocument();
    expect(screen.getByText("Upgrade")).toBeInTheDocument();
    expect(src).not.toMatch(/bg-neutral-900 text-white/);
  });

  it("keeps the shop, the user and the narrow control each in one place", () => {
    mount();
    // One shop mark, at the top; the user at the bottom; narrowing last,
    // where it is not mistaken for part of the logo.
    expect(src.match(/<ShopMark/g)).toHaveLength(1);
    expect(src.indexOf("<ShopMark")).toBeLessThan(src.indexOf('data-tour="sidebar-nav"'));
    expect(src.indexOf("Narrow the sidebar")).toBeGreaterThan(src.indexOf("user?.name?.[0]"));
    expect(screen.getByTitle("Narrow the sidebar")).toBeInTheDocument();
  });
});
