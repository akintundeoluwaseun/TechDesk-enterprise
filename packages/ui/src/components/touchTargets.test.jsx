import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { Bell } from "lucide-react";
import IconButton from "./IconButton";
import { ICON, TAP } from "../lib/icons";

// The phone was a shrunk laptop, and these are the two rules that stop it
// drifting back: one icon scale, and a floor under anything a thumb hits.

describe("the icon scale", () => {
  it("has three steps and nothing else", () => {
    expect(Object.keys(ICON)).toEqual(["sm", "md", "lg"]);
    expect(Object.values(ICON)).toEqual([18, 22, 26]);
  });

  it("puts the tap floor at the 44px both platforms publish", () => {
    expect(TAP).toBe(44);
  });
});

describe("a button built from an icon", () => {
  it("claims 44x44 however small the glyph is", () => {
    render(<IconButton icon={Bell} label="Notifications" size="sm" />);
    const btn = screen.getByLabelText("Notifications");
    expect(btn.style.minWidth).toBe("44px");
    expect(btn.style.minHeight).toBe("44px");
  });

  it("draws the glyph at its step, not at the target size", () => {
    const { container } = render(<IconButton icon={Bell} label="Alerts" size="md" />);
    const svg = container.querySelector("svg");
    expect(svg.style.width).toBe("22px");
  });

  it("always carries a name, because it has no text to read", () => {
    render(<IconButton icon={Bell} label="Alerts" />);
    expect(screen.getByLabelText("Alerts")).toBeTruthy();
  });
});

describe("the root type size", () => {
  // This one line used to scale the entire app to 87.5% on a phone -- every
  // rem of text, padding, gap and button height. It is the single reason the
  // app read as "too small", so it gets a test rather than a comment.
  const css = readFileSync("src/index.css", "utf8");

  it("is the browser's own 16px", () => {
    expect(css).toMatch(/html\s*\{[^}]*font-size:\s*16px/);
  });

  it("is not shrunk again on small screens", () => {
    expect(css).not.toMatch(/@media[^{]*max-width:\s*480px[^{]*\{\s*html\s*\{\s*font-size/);
  });
});
