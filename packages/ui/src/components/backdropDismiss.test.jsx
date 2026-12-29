import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Tapping the dark area outside a sheet should close it. Most already did
// and some quietly did not, so the same-looking dim behaved two ways
// depending on which sheet you had open -- and with one sheet over
// another, the only way down was to find the X or Back inside the front
// panel. That is the "I have to click on the layer in front" report.
//
// Two patterns both count as closing, and both are in use here:
//   onClick={(e) => e.target === e.currentTarget && onClose()}  on the root
//   onClick={onClose} on the root + onClick={stopPropagation} on the panel
//
// TYPED holds the sheets that deliberately do NOT close on an outside tap.
// Each is something you type a record into or a question with no safe
// default, where a stray tap would throw away work or silently decide:
const TYPED = new Set([
  "ProductModal.jsx",      // a product you are typing
  "CustomerModal.jsx",     // a customer you are typing
  "NewRepairModal.jsx",    // a repair ticket, nine fields
  "NewSaleModal.jsx",      // a sale in progress
  "MoneyChaser.jsx",       // a chase message being composed
  "RestockPlanner.jsx",    // a restock order being built
  "VoiceOrder.jsx",        // a spoken order mid-capture
  "SignaturePad.jsx",      // a signature already drawn
  "ForgotPinModal.jsx",    // a reset part-way through
  "DataMergeModal.jsx",    // merge or keep separate -- no safe default
  "SamePhoneModal.jsx",    // same customer or a new one -- no safe default
]);

// The opening tag of the element carrying the overlay class, so an
// attribute is found whether it sits before or after className. An earlier
// version of this test only looked backwards and reported two sheets as
// broken that were already fine.
function overlayOpeningTag(src) {
  const i = src.indexOf("td-overlay fixed inset-0");
  if (i === -1) return null;
  const start = src.lastIndexOf("<", i);
  let depth = 0;
  for (let j = start; j < src.length; j++) {
    const c = src[j];
    if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0) return src.slice(start, j + 1);
  }
  return src.slice(start);
}

const dir = import.meta.dirname;
const files = readdirSync(dir).filter((f) => f.endsWith(".jsx") && !f.includes("test"));

function closesOnOutsideTap(tag) {
  return /e\.target === e\.currentTarget/.test(tag) || /onClick=\{(onClose|close)\b/.test(tag);
}

describe("sheets you can tap out of", () => {
  it("every overlay closes on an outside tap, bar the ones you type into", () => {
    const offenders = [];
    for (const f of files) {
      if (TYPED.has(f)) continue;
      const tag = overlayOpeningTag(readFileSync(join(dir, f), "utf8"));
      if (tag && !closesOnOutsideTap(tag)) offenders.push(f);
    }
    expect(offenders).toEqual([]);
  });

  it("the ones you type into still need a deliberate Cancel", () => {
    // So that adding a dismissal to one of these is a decision taken on
    // purpose -- the list above has to change with it.
    const slipped = [];
    for (const f of TYPED) {
      const tag = overlayOpeningTag(readFileSync(join(dir, f), "utf8"));
      if (tag && closesOnOutsideTap(tag)) slipped.push(f);
    }
    expect(slipped).toEqual([]);
  });

  it("covers every overlay in the folder, so none is simply unlisted", () => {
    const withOverlay = files.filter((f) => overlayOpeningTag(readFileSync(join(dir, f), "utf8")));
    expect(withOverlay.length).toBeGreaterThanOrEqual(13);
  });
});
