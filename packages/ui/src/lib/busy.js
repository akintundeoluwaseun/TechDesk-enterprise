// "The shop is in the middle of something."
//
// A reminder every five hours about who still owes is right. Three of them
// sliding over the keypad at the moment a customer is handing over money is
// not: on a phone the toasts land exactly on top of the Part paid control
// and the Take button, and the shop either mis-taps or waits.
//
// So a full-screen flow -- ringing up a sale, booking in a repair -- marks
// itself busy, and the reminder check holds off until it is done. Nothing
// is dropped: an alert that was due is still due afterwards, and the check
// runs again as soon as the flow closes.

let depth = 0;
const listeners = new Set();

export function isBusy() {
  return depth > 0;
}

/** Call on open; call the returned function on close. */
export function markBusy() {
  depth += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    depth = Math.max(0, depth - 1);
    if (depth === 0) for (const fn of listeners) { try { fn(); } catch { /* one listener must not stop the rest */ } }
  };
}

/** Told when the shop is free again. */
export function onFree(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
