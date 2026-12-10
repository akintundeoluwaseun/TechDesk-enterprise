// What a shop that has not paid can hand a customer each month.
//
// TWO RECEIPTS, ONE COUNTER. Printing one and saving one as a PDF are the
// same act as far as a shop is concerned -- a customer walks away with a
// receipt -- so they draw on the same two. An earlier version had ten prints
// and three saves counted separately, which read as thirteen receipts to
// anybody who found both numbers, and made "how many have I got left?"
// a question with two different answers.
//
// It resets on the first of the month, on this device's calendar. A shop on
// a plan never touches any of this.
//
// Not a lock that stands up to someone determined -- it lives in
// localStorage like the licence flag (see tier.js) -- it is what an unpaid
// shop experiences, and what makes the plan worth buying.
import { useEffect, useState } from "react";
import { can } from "./tier";

/** Receipts a month, free, printed or saved. */
export const FREE_RECEIPTS_PER_MONTH = 2;

// The old names, because saveFile.js, PrintButton and PdfSaveButton all ask
// by them and there is no reader served by renaming every call site. They
// are the same two receipts, not two allowances of two.
export const FREE_PRINTS_PER_MONTH = FREE_RECEIPTS_PER_MONTH;
export const FREE_PDFS_PER_MONTH = FREE_RECEIPTS_PER_MONTH;

const KEY = "techdesk_free_outputs";
const listeners = new Set();

export function monthKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function clamp(n) {
  const v = Number(n);
  return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

/**
 * This month's count. A new month reads as zero without anything written.
 *
 * `prints` and `pdfs` are both reported, equal to the one real figure, so
 * the call sites that still ask by the old names get a true answer rather
 * than half of one.
 */
export function usage(now = new Date()) {
  const month = monthKey(now);
  let receipts = 0;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "null");
    if (raw && raw.month === month) {
      // A record written before the two counters became one. Take the larger
      // of them rather than the sum: a shop part way through a month should
      // not have the update charge them twice for the same receipt.
      receipts = raw.receipts === undefined ? Math.max(clamp(raw.prints), clamp(raw.pdfs)) : clamp(raw.receipts);
    }
  } catch {
    // Unreadable: start the month fresh rather than locking a shop out.
  }
  return { month, receipts, prints: receipts, pdfs: receipts };
}

function save(next) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ month: next.month, receipts: next.receipts }));
  } catch {
    // Blocked storage: the count just doesn't stick, which only ever helps the shop.
  }
  for (const fn of listeners) {
    try { fn(next); } catch { /* keep notifying the rest */ }
  }
}

/** How many of this month's free receipts are left. */
export function receiptsLeft(now) {
  return Math.max(0, FREE_RECEIPTS_PER_MONTH - usage(now).receipts);
}

// Same question, old names.
export const printsLeft = receiptsLeft;
export const pdfsLeft = receiptsLeft;

/** One receipt has left the counter, printed or saved. */
export function recordReceipt(now) {
  const u = usage(now);
  const receipts = u.receipts + 1;
  save({ month: u.month, receipts, prints: receipts, pdfs: receipts });
}

export const recordPrint = recordReceipt;
export const recordPdf = recordReceipt;

/** Does this shop's printing carry the watermark and the monthly cap? */
export function isFreePrinting() {
  // receiptPdf is the first paid capability; any tier that has it prints clean.
  return !can("receiptPdf");
}

export function onUsageChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Re-renders when a receipt is used, or the month turns over. */
export function useOutputAllowance() {
  const [, setTick] = useState(0);
  useEffect(() => {
    const off = onUsageChange(() => setTick((n) => n + 1));
    const month = setInterval(() => setTick((n) => n + 1), 60 * 60 * 1000);
    return () => {
      off();
      clearInterval(month);
    };
  }, []);
  return { receiptsLeft: receiptsLeft(), printsLeft: receiptsLeft(), pdfsLeft: receiptsLeft() };
}
