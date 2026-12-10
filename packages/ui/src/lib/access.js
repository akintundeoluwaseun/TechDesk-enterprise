// What an unpaid shop may do, and where the door is.
//
// Three answers, and which one you get depends on the shell the app is
// running in -- because the two shells are sold differently and always were.
//
//   "full"     everything. A shop with a plan running, a shop still inside
//              its trial, and an old permanent customer inside their month
//              of grace all get this, and none of them can tell the
//              difference, which is the point.
//
//   "locked"   the desktop app after its trial. A hard stop with one way
//              through it: Activate. This is the build that is sold, and a
//              seven-day trial that never ends is not a trial.
//
//   "limited"  the web app and the phone. They stay useful forever: add a
//              sale, add a repair, two receipts a month. The pages that
//              turn a day's takings into a business -- the dashboard,
//              stock, customers, reports, the log -- show an upgrade panel
//              instead. Every tab stays where it is, with a padlock, so a
//              shop can see what they are not buying rather than wondering
//              where it went.
//
// SETTINGS IS NEVER LOCKED, in any mode. It is where the activation screen
// lives, where a backup is taken, and where somebody who has decided to stop
// using this gets their data out. Locking it would be locking a shop out of
// its own records, which is not a sales tactic, it is a hostage situation.
import { PLANS_LIVE } from "./planTable";

/** The shell that is sold, and therefore the only one that hard-locks. */
export const DESKTOP_SHELL = "electron";

/** The pages an unpaid web or phone shop keeps. */
export const FREE_PAGES = ["/sales", "/repairs", "/settings"];

/** Reachable whatever happens, including behind the desktop hard lock. */
export const ALWAYS_OPEN = ["/settings"];

// How many receipts a month a shop gets before it has paid for any. Owned by
// outputAllowance, which does the counting, and re-exported here because the
// upgrade panel says the number out loud.
export { FREE_RECEIPTS_PER_MONTH } from "./outputAllowance";

/**
 * What this shop may do right now.
 *
 *   shell        whatever currentShell() says: "electron" for the desktop
 *                app, "capacitor" for the phone, "browser" for the web app.
 *                The platform's own words, not a second set of names for
 *                the same three things.
 *   paid         is a plan, a server licence or the legacy grace running?
 *   trialActive  is the desktop trial still going?
 *   plansLive    have the plan codes been minted at all? (planTable)
 *
 * `plansLive` is not a detail. Until the owner has run plans:generate there
 * is no code on earth that would unlock anything, so locking a shop out
 * would be locking them out for good. When it is false, everybody gets
 * "full" -- the old behaviour, exactly -- and none of this comes on until
 * there is a way to pay.
 */
export function accessMode({ shell, paid, trialActive, plansLive = PLANS_LIVE }) {
  if (paid) return "full";
  if (!plansLive) return "full";
  if (shell === DESKTOP_SHELL) return trialActive ? "full" : "locked";
  return "limited";
}

/** Is the whole app behind the one door? */
export function isLocked(mode) {
  return mode === "locked";
}

/** May this shop open this page? */
export function pageAllowed(mode, path) {
  if (mode === "full") return true;
  if (mode === "locked") return ALWAYS_OPEN.includes(path);
  return FREE_PAGES.includes(path);
}

/**
 * Should this page show an upgrade panel in place of itself?
 *
 * Not the same question as pageAllowed: a locked desktop shows one screen
 * for the whole app, while a limited shop keeps its tabs and gets the panel
 * on the pages it has not bought.
 */
export function pageNeedsUpgrade(mode, path) {
  return mode === "limited" && !pageAllowed(mode, path);
}
