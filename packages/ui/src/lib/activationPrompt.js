// Opening the activation screen from anywhere.
//
// The same shape as chaser.js and restock.js, and here for the same reason:
// the upgrade panel and the lock screen are rendered deep inside the router,
// where the modal's own state is not in scope. A locked shop pressing
// Activate must reach it from wherever they are standing.
const listeners = new Set();

export function openActivation() {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // One listener throwing must not stop the rest.
    }
  }
}

export function onOpenActivation(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
