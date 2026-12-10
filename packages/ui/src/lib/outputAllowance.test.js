import { describe, it, expect, beforeEach, vi } from "vitest";
import { jsPDF } from "jspdf";
import { setCurrentTier, FREE_TIER } from "./tier";
import { onOpenUpgrade } from "./upgradeModal";
import { receiptsLeft, printsLeft, pdfsLeft, recordReceipt, usage, FREE_RECEIPTS_PER_MONTH } from "./outputAllowance";
import { freePrintGate } from "./saveFile";

vi.mock("@techdesk/platform", () => ({ platform: () => ({ openFile: async () => ({ ok: true }) }) }));

beforeEach(() => {
  localStorage.clear();
  setCurrentTier(FREE_TIER);
});

function pageText(doc) {
  return doc.output();
}

describe("the free plan's monthly allowance", () => {
  it("starts each month with two receipts, printed or saved", () => {
    expect(FREE_RECEIPTS_PER_MONTH).toBe(2);
    expect(receiptsLeft()).toBe(2);
    recordReceipt();
    expect(receiptsLeft()).toBe(1);
  });

  it("counts a print and a save against the same two", () => {
    // Printing one and saving one is two receipts out the door, not one of
    // each from two separate allowances.
    expect(printsLeft()).toBe(2);
    recordReceipt();
    expect(printsLeft()).toBe(1);
    expect(pdfsLeft()).toBe(1);
    recordReceipt();
    expect(printsLeft()).toBe(0);
    expect(pdfsLeft()).toBe(0);
  });

  it("does not charge a shop twice when the two old counters become one", () => {
    // A record written mid-month by the previous version: one print and one
    // save. That was one receipt each, so it reads as one used, not two.
    const month = usage().month;
    localStorage.setItem("techdesk_free_outputs", JSON.stringify({ month, prints: 1, pdfs: 1 }));
    expect(receiptsLeft()).toBe(1);
  });

  it("stamps every free print with TechDesk and counts it", () => {
    const doc = new jsPDF();
    expect(freePrintGate(doc)).toBe(true);
    expect(pageText(doc)).toContain("TechDesk");
    expect(usage().prints).toBe(1);
  });

  it("stops at two and opens the upgrade screen instead", () => {
    let opened = 0;
    const stop = onOpenUpgrade(() => { opened += 1; });
    for (let i = 0; i < FREE_RECEIPTS_PER_MONTH; i++) expect(freePrintGate(new jsPDF())).toBe(true);
    expect(freePrintGate(new jsPDF())).toBe(false);
    stop();
    expect(opened).toBe(1);
    expect(printsLeft()).toBe(0);
  });

  it("leaves a paid shop's prints clean and uncounted", () => {
    setCurrentTier("business");
    const doc = new jsPDF();
    expect(freePrintGate(doc)).toBe(true);
    expect(pageText(doc)).not.toContain("Made with TechDesk Free");
    expect(usage().prints).toBe(0);
  });
});
