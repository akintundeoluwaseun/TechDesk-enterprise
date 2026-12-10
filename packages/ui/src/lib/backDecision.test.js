import { describe, it, expect } from "vitest";
import { decideBack, isHome } from "./backDecision";

describe("which screen is home", () => {
  it("is the first one, however the hash is written", () => {
    expect(isHome("")).toBe(true);
    expect(isHome("#")).toBe(true);
    expect(isHome("#/")).toBe(true);
    expect(isHome("#/?x=1")).toBe(true);
  });

  it("is not any other page", () => {
    expect(isHome("#/sales")).toBe(false);
    expect(isHome("#/settings")).toBe(false);
    expect(isHome("#/sales?new=1")).toBe(false);
  });
});

describe("pressing back", () => {
  it("closes an open overlay before anything else", () => {
    // A sheet, the assistant, the activation screen. Tapping back to put one
    // away must never move the shop off the page, let alone close the app.
    expect(decideBack({ hasOverlay: true, hash: "#/sales", canGoBack: true })).toBe("overlay");
    expect(decideBack({ hasOverlay: true, hash: "#/", canGoBack: false, armed: true })).toBe("overlay");
  });

  it("goes to the previous screen when there is one", () => {
    expect(decideBack({ canGoBack: true, hash: "#/reports" })).toBe("back");
    expect(decideBack({ canGoBack: true, hash: "#/" })).toBe("back");
  });

  it("goes home rather than offering to close from halfway in", () => {
    // This is the case the old handler got wrong: no history, not on home,
    // and it asked to close the app from the middle of Reports.
    expect(decideBack({ canGoBack: false, hash: "#/reports" })).toBe("home");
    expect(decideBack({ canGoBack: false, hash: "#/settings", armed: true })).toBe("home");
  });

  it("asks before closing, and only on home", () => {
    expect(decideBack({ canGoBack: false, hash: "#/" })).toBe("arm");
    expect(decideBack({ canGoBack: false, hash: "" })).toBe("arm");
  });

  it("closes on the second press", () => {
    expect(decideBack({ canGoBack: false, hash: "#/", armed: true })).toBe("exit");
  });

  it("never closes the app from anywhere but home", () => {
    for (const hash of ["#/sales", "#/repairs", "#/inventory", "#/customers", "#/reports", "#/activity", "#/settings"]) {
      for (const armed of [false, true]) {
        for (const canGoBack of [false, true]) {
          expect(decideBack({ canGoBack, hash, armed })).not.toBe("exit");
        }
      }
    }
  });

  it("does not fall over on nothing at all", () => {
    expect(decideBack()).toBe("arm");
    expect(decideBack({})).toBe("arm");
  });
});
