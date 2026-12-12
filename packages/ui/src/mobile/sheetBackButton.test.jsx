import React, { useState } from "react";
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ThemeProvider } from "../lib/ThemeContext";
import { Sheet, SheetAction } from "./kit";

// Android's back button, on the screens the redesign added.
//
// A sheet is useState, not a page, so opening one touches no history and a
// back press falls through to the WebView's default: go back, or close the
// app. apps/mobile/src/backButton.js reads window.history.state to tell
// whether an overlay is open, and only lib/useCloseOnBack puts that mark
// there -- so an overlay that does not use the hook is invisible to it.
//
// This bit once: a shop tapped back to put something away and the whole app
// closed, mid-sale. The kit's Sheet is what a phone opens when you tap a
// sale, a repair, a product or a customer, so it is the most-opened overlay
// in the app and it shipped without the mark.

function Harness() {
  const [open, setOpen] = useState(true);
  return (
    <ThemeProvider>
      {open ? (
        <Sheet title="Ada Obi" sub="INV-1" onClose={() => setOpen(false)}>
          <SheetAction onClick={() => {}}>Edit</SheetAction>
        </Sheet>
      ) : (
        <p>sheet is closed</p>
      )}
    </ThemeProvider>
  );
}

const back = () =>
  act(() => {
    window.history.back();
  });

describe("the phone's action sheet answers the back button", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "#/sales");
  });

  it("marks itself in history so the Android shell can see it is open", () => {
    render(<Harness />);
    // This exact flag is what apps/mobile/src/backButton.js reads to decide
    // a back press belongs to an overlay rather than to the app.
    expect(window.history.state?.techdeskOverlay).toBe(true);
  });

  it("closes on a back press instead of letting the app navigate away", async () => {
    render(<Harness />);
    expect(screen.getByRole("dialog", { name: "Ada Obi" })).toBeInTheDocument();
    back();
    await screen.findByText("sheet is closed");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("gives its history entry back when it is closed any other way", async () => {
    render(<Harness />);
    // The X, not the back button. If the entry were left behind, the next
    // back press would land on a dead one and appear to do nothing.
    fireEvent.click(screen.getAllByLabelText("Close")[1]);
    await screen.findByText("sheet is closed");
    expect(window.history.state?.techdeskOverlay).toBeUndefined();
    expect(window.location.hash).toBe("#/sales");
  });
});

describe("no phone overlay ships without the back button answered", () => {
  const read = (f) => readFileSync(join(process.cwd(), "src", f), "utf8");

  // An overlay that forgets the hook is invisible to the Android shell, and
  // the symptom -- the app leaving the screen instead of closing a sheet --
  // only shows up on a real phone, which is the one place this project
  // cannot check. So it is checked here instead.
  //
  // Some overlays are opened by a parent that already holds the entry on
  // their behalf. Those are listed with the parent named, and the parent is
  // verified below rather than taken on trust.
  const COVERED_BY = {
    "MobileGuide.jsx": "components/TutorialModal.jsx",
    "MobileMenu.jsx": "components/MobileAppBar.jsx",
    "MobileNotices.jsx": "components/MobileAppBar.jsx",
    "MobilePlans.jsx": "components/ActivationModal.jsx",
  };

  const overlays = readdirSync(join(process.cwd(), "src", "mobile"))
    .filter((f) => /\.jsx$/.test(f) && !/\.test\./.test(f))
    .filter((f) => /fixed inset-0/.test(read(`mobile/${f}`)));

  it("finds the phone's overlays to check", () => {
    // If this drops to nothing the rest of the describe passes vacuously.
    expect(overlays.length).toBeGreaterThan(3);
  });

  it("every one of them holds a history entry, itself or through its parent", () => {
    for (const f of overlays) {
      const own = /useCloseOnBack/.test(read(`mobile/${f}`));
      const parent = COVERED_BY[f];
      expect(own || Boolean(parent), `${f} opens over the app and never marks history`).toBe(true);
      if (!own) {
        expect(/useCloseOnBack/.test(read(parent)), `${f} says ${parent} covers it; it does not`).toBe(true);
      }
    }
  });
});
