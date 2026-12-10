// What the Android back button should do, as a decision rather than a side
// effect, so it can be tested without a phone.
//
// apps/mobile/src/backButton.js is the shell that reads the real state and
// carries the answer out. Everything that could be got wrong is here.
//
// Four things can be true at once -- an overlay is open, there is history
// behind this screen, we are on the first screen, the shop has already
// pressed back once -- and the old handler only looked at one of them. That
// left the worst case: history exhausted on a page that is NOT home (an app
// restored onto a deep route, or history spent unwinding overlays) and back
// would offer to close the app from the middle of Reports.

/** Home is the only screen you can leave the app from. */
export function isHome(hash) {
  const path = String(hash || "").replace(/^#/, "").split("?")[0];
  return path === "" || path === "/";
}

/**
 * The answer, as one of:
 *
 *   "overlay"  an overlay is open: hand the press to the WebView so whatever
 *              pushed that history entry decides what it means
 *   "back"     go to the previous screen
 *   "home"     nothing behind us and this is not home: go to the first screen
 *              rather than offering to close the app from halfway in
 *   "arm"      on home, nothing behind us, first press: ask
 *   "exit"     on home, asked already, pressed again: go
 */
export function decideBack({ canGoBack = false, hash = "", hasOverlay = false, armed = false } = {}) {
  if (hasOverlay) return "overlay";
  if (canGoBack) return "back";
  if (!isHome(hash)) return "home";
  return armed ? "exit" : "arm";
}
