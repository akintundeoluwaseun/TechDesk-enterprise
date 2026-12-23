// Sending the receipt itself, not a description of it.
//
// What a shop asked for: tap once, WhatsApp opens on that customer's chat
// with the receipt attached, press send. What the code has to guarantee
// underneath is narrower and more important -- a tap must never end in
// nothing, and a shop that could send a receipt before the change must
// still be able to send one after it. These tests pin the chain, not the
// happy path.
import { describe, it, expect, vi, beforeEach } from "vitest";

const shell = {};
vi.mock("@techdesk/platform", () => ({ platform: () => shell }));

// eslint-disable-next-line import/first
import { sendReceiptOnWhatsApp } from "./share";

// jsPDF's real output is irrelevant here; what matters is that whatever the
// gate stamped is what gets turned into bytes and handed over.
const fakeDoc = () => ({ output: () => new Blob(["%PDF-1.4"], { type: "application/pdf" }) });

beforeEach(() => {
  for (const key of Object.keys(shell)) delete shell[key];
  shell.openExternal = vi.fn();
});

describe("the receipt on WhatsApp", () => {
  it("goes to the customer's own chat when the phone can do it", async () => {
    shell.shareToWhatsApp = vi.fn(async () => ({ ok: true, via: "whatsapp" }));

    const out = await sendReceiptOnWhatsApp(fakeDoc(), "INV-7.pdf", {
      phone: "08012345678",
      message: "Thank you",
    });

    expect(out).toEqual({ ok: true, via: "whatsapp" });
    // International form, because that is the only thing WhatsApp answers to.
    expect(shell.shareToWhatsApp.mock.calls[0][2]).toEqual({
      phone: "2348012345678",
      message: "Thank you",
    });
    // And no second, contradictory thing opens behind it.
    expect(shell.openExternal).not.toHaveBeenCalled();
  });

  it("falls back to the text message when the shell has no WhatsApp at all", async () => {
    // A browser tab, the desktop app, or a phone without WhatsApp installed.
    const out = await sendReceiptOnWhatsApp(fakeDoc(), "INV-7.pdf", {
      phone: "08012345678",
      message: "Thank you",
    });

    expect(out.via).toBe("text");
    expect(shell.openExternal).toHaveBeenCalledTimes(1);
    expect(shell.openExternal.mock.calls[0][0]).toContain("wa.me/2348012345678");
  });

  it("falls back when the handover fails rather than leaving the tap silent", async () => {
    shell.shareToWhatsApp = vi.fn(async () => {
      throw new Error("bridge not available");
    });

    const out = await sendReceiptOnWhatsApp(fakeDoc(), "INV-7.pdf", { phone: "08012345678", message: "Hi" });

    expect(out.ok).toBe(true);
    expect(shell.openExternal).toHaveBeenCalledTimes(1);
  });

  it("stops when the free plan's print allowance says so, and sends nothing", async () => {
    // The gate is the same one printing uses. If it refuses, nothing may
    // leave -- not the document, and not the text message that would
    // otherwise be the consolation prize.
    shell.shareToWhatsApp = vi.fn(async () => ({ ok: true, via: "whatsapp" }));

    const out = await sendReceiptOnWhatsApp(fakeDoc(), "INV-7.pdf", {
      phone: "08012345678",
      message: "Hi",
      gate: () => false,
    });

    expect(out).toEqual({ ok: false, via: "blocked" });
    expect(shell.shareToWhatsApp).not.toHaveBeenCalled();
    expect(shell.openExternal).not.toHaveBeenCalled();
  });

  it("hands the gate the document before it is turned into bytes", async () => {
    // The free plan's stamp is drawn onto the jsPDF document. Turning the
    // document into a blob first would send an unstamped receipt.
    const order = [];
    const doc = { output: () => { order.push("output"); return new Blob(["x"]); } };
    shell.shareToWhatsApp = vi.fn(async () => ({ ok: true, via: "whatsapp" }));

    await sendReceiptOnWhatsApp(doc, "INV-7.pdf", {
      phone: "08012345678",
      gate: (d) => { order.push("gate"); expect(d).toBe(doc); return true; },
    });

    expect(order).toEqual(["gate", "output"]);
  });

  it("opens the contact picker rather than nothing when there is no number on file", async () => {
    // A walk-in. WhatsApp cannot be told which chat, but the receipt can
    // still be attached and the shop can pick the person.
    shell.shareToWhatsApp = vi.fn(async () => ({ ok: true, via: "whatsapp-picker" }));

    const out = await sendReceiptOnWhatsApp(fakeDoc(), "INV-7.pdf", { phone: "", message: "Hi" });

    expect(out.via).toBe("whatsapp-picker");
    expect(shell.shareToWhatsApp.mock.calls[0][2].phone).toBe("");
  });
});
