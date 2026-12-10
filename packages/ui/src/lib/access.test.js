import { describe, it, expect } from "vitest";
import { DESKTOP_SHELL, FREE_PAGES, FREE_RECEIPTS_PER_MONTH, accessMode, isLocked, pageAllowed, pageNeedsUpgrade } from "./access";

const mode = (over) => accessMode({ shell: "browser", paid: false, trialActive: false, plansLive: true, ...over });

describe("before the plan codes have been minted", () => {
  it("nothing is locked, on any shell", () => {
    // The table ships empty. Locking a shop out when no code exists to let
    // them back in is the one failure that cannot be apologised for.
    expect(mode({ plansLive: false, shell: "electron" })).toBe("full");
    expect(mode({ plansLive: false, shell: "browser" })).toBe("full");
    expect(mode({ plansLive: false, shell: "capacitor" })).toBe("full");
  });
});

describe("a shop that has paid", () => {
  it("gets everything, whatever it is running", () => {
    for (const shell of ["electron", "browser", "capacitor"]) {
      expect(mode({ paid: true, shell })).toBe("full");
    }
  });
});

describe("the desktop app", () => {
  it("is everything while the trial runs", () => {
    expect(mode({ shell: DESKTOP_SHELL, trialActive: true })).toBe("full");
  });

  it("is a hard stop once it does not", () => {
    expect(mode({ shell: DESKTOP_SHELL, trialActive: false })).toBe("locked");
    expect(isLocked(mode({ shell: DESKTOP_SHELL, trialActive: false }))).toBe(true);
  });

  it("still lets them reach Settings, which is where Activate lives", () => {
    const m = mode({ shell: DESKTOP_SHELL });
    expect(pageAllowed(m, "/settings")).toBe(true);
    expect(pageAllowed(m, "/sales")).toBe(false);
    expect(pageAllowed(m, "/")).toBe(false);
  });
});

describe("the web app and the phone", () => {
  const m = mode({ shell: "browser" });

  it("stay useful forever rather than stopping", () => {
    expect(m).toBe("limited");
    expect(isLocked(m)).toBe(false);
  });

  it("keep a sale, a repair and Settings", () => {
    expect(pageAllowed(m, "/sales")).toBe(true);
    expect(pageAllowed(m, "/repairs")).toBe(true);
    expect(pageAllowed(m, "/settings")).toBe(true);
    expect(FREE_PAGES).toEqual(["/sales", "/repairs", "/settings"]);
  });

  it("show the upgrade panel on the pages that are the business", () => {
    for (const path of ["/", "/inventory", "/customers", "/reports", "/activity"]) {
      expect(pageAllowed(m, path)).toBe(false);
      expect(pageNeedsUpgrade(m, path)).toBe(true);
    }
  });

  it("never show the panel in place of a page they still have", () => {
    for (const path of FREE_PAGES) expect(pageNeedsUpgrade(m, path)).toBe(false);
  });

  it("get two receipts a month", () => {
    expect(FREE_RECEIPTS_PER_MONTH).toBe(2);
  });
});

describe("a shop with everything", () => {
  it("is never offered an upgrade panel", () => {
    const m = mode({ paid: true });
    for (const path of ["/", "/sales", "/reports", "/settings"]) {
      expect(pageAllowed(m, path)).toBe(true);
      expect(pageNeedsUpgrade(m, path)).toBe(false);
    }
  });
});
