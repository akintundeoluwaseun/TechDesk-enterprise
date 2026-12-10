import { describe, it, expect } from "vitest";
import { OWNER_WHATSAPP, OWNER_WHATSAPP_DISPLAY, PLAN_PRICES, buyLink, formatNaira, monthsFree, planPrice } from "./planPrices";

describe("what a plan costs", () => {
  it("is the four prices the owner set", () => {
    expect(PLAN_PRICES.business.monthly).toBe(5000);
    expect(PLAN_PRICES.business.yearly).toBe(40000);
    expect(PLAN_PRICES.enterprise.monthly).toBe(7000);
    expect(PLAN_PRICES.enterprise.yearly).toBe(70000);
  });

  it("gives nothing for something not sold", () => {
    expect(planPrice("free", "monthly")).toBeNull();
    expect(planPrice("business", "weekly")).toBeNull();
    expect(planPrice(undefined, undefined)).toBeNull();
  });

  it("reads as naira, with no kobo", () => {
    expect(formatNaira(5000)).toBe("₦5,000");
    expect(formatNaira(70000)).toBe("₦70,000");
    expect(formatNaira("nonsense")).toBe("");
  });
});

describe("what a year saves", () => {
  it("is four months on Business and two on Enterprise", () => {
    // 12 x 5,000 is 60,000 against 40,000.
    expect(monthsFree("business")).toBe(4);
    // 12 x 7,000 is 84,000 against 70,000.
    expect(monthsFree("enterprise")).toBe(2);
  });

  it("is nothing for a tier we do not sell", () => {
    expect(monthsFree("free")).toBe(0);
  });
});

describe("asking the owner for one", () => {
  it("is the owner's line, with the PIN already in the message", () => {
    expect(OWNER_WHATSAPP).toBe("2348076911614");
    expect(OWNER_WHATSAPP_DISPLAY).toBe("0807 691 1614");
    const link = buyLink("482913", "enterprise", "yearly");
    expect(link).toContain(`wa.me/${OWNER_WHATSAPP}`);
    expect(decodeURIComponent(link)).toContain("my PIN is 482913");
    expect(decodeURIComponent(link)).toContain("Enterprise for a year");
  });

  it("still opens a chat when the PIN has not loaded yet", () => {
    expect(buyLink(null, "business", "monthly")).toContain("wa.me/");
    expect(decodeURIComponent(buyLink(null, "business", "monthly"))).toContain("Business for a month");
  });
});
