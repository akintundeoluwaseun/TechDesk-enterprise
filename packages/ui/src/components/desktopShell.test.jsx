import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import Topbar from "./Topbar";
import { ThemeProvider } from "../lib/ThemeContext";

const src = (p) => readFileSync(join(process.cwd(), "src", p), "utf8");

// The desktop, after the fourth pass.
//
// Search, the light switch, the bell and the account menu are the app's,
// not any page's -- but they were rendered by Topbar, inside the page, in
// the same wrapping row as that page's own buttons. On Inventory, which
// has four, the row wrapped and the search box ended up between the page
// title and "Restock planner". Where the app's own controls sat depended
// on how many buttons the page happened to have.

describe("the page header", () => {
  it("is the title, the line under it, and this page's buttons -- nothing else", () => {
    render(
      <ThemeProvider>
        <Topbar title="Inventory" subtitle="7 products" action={<button>Add Product</button>} />
      </ThemeProvider>,
    );
    expect(screen.getByText("Inventory")).toBeTruthy();
    expect(screen.getByText("7 products")).toBeTruthy();
    expect(screen.getByText("Add Product")).toBeTruthy();
    // The app's controls are not in here any more.
    expect(screen.queryByPlaceholderText("Search anything...")).toBeNull();
    expect(screen.queryByLabelText("Switch light and dark")).toBeNull();
  });

  it("no longer carries the app's own chrome in its source", () => {
    const f = src("components/Topbar.jsx");
    expect(f).not.toMatch(/Search anything/);
    expect(f).not.toMatch(/notificationFeed|searchEverything/);
    // It is small again: it was 353 lines of app chrome around a title.
    expect(f.split("\n").length).toBeLessThan(60);
  });
});

describe("the app bar", () => {
  const f = () => src("components/DeskHeader.jsx");

  it("holds the controls that used to move about", () => {
    expect(f()).toMatch(/Search anything/);
    expect(f()).toMatch(/notificationFeed/);
    expect(f()).toMatch(/Switch user/);
  });

  it("is one bar at the top of the content column, and never on a phone", () => {
    expect(f()).toMatch(/hidden md:flex sticky top-0/);
  });

  it("is rendered once, by the shell, above the routes", () => {
    const app = src("App.jsx");
    expect(app.match(/<DeskHeader \/>/g)).toHaveLength(1);
    expect(app.indexOf("<DeskHeader />")).toBeLessThan(app.indexOf("<Routes>"));
  });

  it("shows the shop, like everywhere else that shows the shop", () => {
    expect(f()).toMatch(/<ShopMark/);
    expect(f()).not.toMatch(/user\?\.name\?\.\[0\]/);
  });
});

describe("what the pages stopped doing", () => {
  it("stops shouting the customer's name on a sale", () => {
    expect(src("pages/SalesPage.jsx")).not.toMatch(/customerName\?\.toUpperCase\(\)/);
  });

  it("gives the reports chart readable axes and a fill", () => {
    const f = src("desktop/DeskReports.jsx");
    expect(f).toMatch(/tickFormatter=\{AXIS_DAY\}/);
    expect(f).toMatch(/tickFormatter=\{axisMoney\(currencySymbol\(settings\)\)\}/);
    expect(f).toMatch(/url\(#tdDeskSalesFill\)/);
  });

  it("draws its own dropdown arrow, except where a page draws one already", () => {
    const css = src("index.css");
    expect(css).toMatch(/select:not\(\[multiple\]\):not\(\[size\]\):not\(\.appearance-none\)/);
    // A screen that hand-draws its own chevron opts out with
    // appearance-none, or the rule gives it a second one. Settings and
    // the activity log still do; the desktop screens take the app's.
    expect(src("pages/ActivityLogsPage.jsx")).toMatch(/appearance-none/);
    expect(src("desktop/DeskStock.jsx")).not.toMatch(/appearance-none/);
  });
});
