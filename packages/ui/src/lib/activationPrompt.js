// Opening the activation screen from anywhere.
//
// The same shape as chaser.js and restock.js, and here for the same reason:
// the upgrade panel and the lock screen are rendered deep inside the router,
// where the modal's own state is not in scope. A locked shop pressing
// Activate must reach it from wherever they are standing.
const listeners = new Set();

/**
 * Ring it. `view` says where to land: "code" goes straight to the box you
 * type a code into, anything else opens the plans. A shop pressing "I
 * already have a code" has told you what it wants; making it then find the
 * same words again on the next screen is one more chance to give up.
 */
export function openActivation(view) {
  for (const fn of listeners) {
    try {
      fn(view);
    } catch {
      // One listener throwing must not stop the rest.
    }
  }
}

export function onOpenActivation(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
