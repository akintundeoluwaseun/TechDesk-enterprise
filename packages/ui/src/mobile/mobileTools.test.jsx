import React from "react";
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import TutorialModal from "../components/TutorialModal";
import { ThemeProvider } from "../lib/ThemeContext";
import { LicenseProvider } from "../lib/LicenseContext";
import { PHONE_MAX } from "../lib/useIsPhone";

const src = (p) => readFileSync(join(process.cwd(), "src", p), "utf8");

// The tools, on a phone.
//
// The morning brief, the restock planner, the money chaser, what's new,
// the guide and the assistant are panels rather than pages, and every one
// of them was drawn for a mouse: a 20px X in a corner, 26px plus and minus
// buttons, a 16px heading that was secretly the control that opened a
// section. They are the last desktop-shaped thing left on the phone.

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

const guide = (props = {}) =>
  render(
    <ThemeProvider>
      <LicenseProvider>
        <TutorialModal onClose={() => {}} {...props} />
      </LicenseProvider>
    </ThemeProvider>,
  );

afterEach(() => {
  setWidth(false);
  vi.restoreAllMocks();
});

describe("the guide on a phone", () => {
  it("names each place before explaining it, instead of one run-on line", () => {
    setWidth(true);
    guide();
    // The name is its own element, so it can be read without the sentence.
    expect(screen.getByText("Dashboard")).toBeTruthy();
    expect(screen.getByText("Repairs")).toBeTruthy();
    expect(
      screen.getByText(/Today's sales and repairs at a glance/),
    ).toBeTruthy();
    // And the desktop's keyboard list is gone: a phone has no keyboard.
    expect(screen.queryByText("Keyboard shortcuts")).toBeNull();
  });

  it("offers the tour and the way out as two thumb-sized buttons", () => {
    setWidth(true);
    const onStartTour = vi.fn();
    guide({ onStartTour });
    fireEvent.click(screen.getByText("Show me around"));
    expect(onStartTour).toHaveBeenCalled();
    expect(screen.getByText("Got it")).toBeTruthy();
  });

  it("keeps the checkbox's answer when it is the X that closes it", () => {
    setWidth(true);
    const onClose = vi.fn();
    guide({ onClose });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByLabelText("Close"));
    expect(onClose).toHaveBeenCalledWith(true);
  });

  it("still reads as one sentence per place on a desktop", () => {
    setWidth(false);
    guide();
    expect(screen.getByText(/Dashboard — today's sales and repairs/)).toBeTruthy();
    expect(screen.getByText("Keyboard shortcuts")).toBeTruthy();
  });
});

describe("the tools' phone chrome", () => {
  const TOOLS = [
    "components/MorningBrief.jsx",
    "components/RestockPlanner.jsx",
    "components/MoneyChaser.jsx",
    "components/WhatsNewModal.jsx",
    "components/VoiceOrder.jsx",
  ];

  it("raises every tool's tap targets to 44px with one rule", () => {
    for (const f of TOOLS) {
      expect(src(f), `${f} is missing td-tool`).toMatch(/td-tool/);
    }
    const css = src("index.css");
    const block = css.slice(css.indexOf(".td-tool button"));
    expect(block).toMatch(/min-height: 44px/);
    expect(block).toMatch(/min-width: 44px/);
    // And only on a phone -- a desktop dialog keeps its quiet little X.
    const at = css.lastIndexOf("@media (max-width: 767px)", css.indexOf(".td-tool button"));
    expect(at).toBeGreaterThan(-1);
    expect(css.slice(at, css.indexOf(".td-tool button"))).not.toMatch(/}\s*$/);
  });

  it("gives the restock planner a stepper a thumb can hit", () => {
    const f = src("components/RestockPlanner.jsx");
    expect(f).toMatch(/aria-label="Fewer"[\s\S]{0,220}w-11 h-11/);
    expect(f).toMatch(/aria-label="More"[\s\S]{0,220}w-11 h-11/);
    // p-1.5 survives for the desktop only.
    expect(f).not.toMatch(/aria-label="Fewer".{0,120}className="p-1\.5"/);
  });

  it("raises each tool from the bottom of the phone, not the middle", () => {
    for (const f of ["components/MorningBrief.jsx", "components/WhatsNewModal.jsx"]) {
      expect(src(f), f).toMatch(/items-end sm:items-center/);
      expect(src(f), f).toMatch(/rounded-t-\[28px\] sm:rounded-3xl/);
    }
  });

  it("lets a short list end where it ends", () => {
    // Both of these were pinned to 94% of the screen, so a shop with
    // nobody to chase got a field of empty grey under the answer.
    for (const f of ["components/MoneyChaser.jsx", "components/RestockPlanner.jsx"]) {
      expect(src(f), f).toMatch(/max-h-\[94vh\] sm:h-\[88vh\]/);
      expect(src(f), f).not.toMatch(/ h-\[94vh\]/);
    }
  });
});
