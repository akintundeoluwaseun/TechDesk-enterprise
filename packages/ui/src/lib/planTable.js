// Reading the plan table.
//
// Built the same way as activationTable.js, for the same reasons: a tiny
// meta file that loads with the app, and the table itself -- twenty thousand
// rows and a couple of megabytes -- loaded on demand, because every shop
// that never buys a plan would otherwise pay for it every morning on a phone
// that is not fast.
//
// The rows are positional: a header naming the four columns, then one array
// per PIN with the hashes in that order. Repeating "business_monthly" twenty
// thousand times costs a megabyte of install for no reader's benefit. That
// trade is fine only as long as the positional part stays in this file --
// nothing else should know that column 2 is business_yearly. It asks for the
// plans on a row and gets them labelled.
//
// THE ROWS LINE UP WITH THE ACTIVATION TABLE. Row 1,234 here is the same
// shop as row 1,234 there, because the generator reads its PINs straight out
// of that table. A device carries one row number and uses it for both.
import meta from "../data/planMeta.json";
import { TABLE_SIZE } from "./activationTable";

/** The four columns, in column order: tier and period, labelled. */
export const PLAN_COLUMNS = (meta.columns || []).map((name) => {
  const cut = name.lastIndexOf("_");
  return { name, tier: name.slice(0, cut), period: name.slice(cut + 1) };
});

/** The periods a plan can be bought for, from the table that was minted. */
export const PLAN_PERIODS = meta.periods || [];

/** How many rows the plan table has. Zero until the codes have been minted. */
export const PLAN_SIZE = meta.size || 0;

/**
 * Has the owner minted the plan codes yet?
 *
 * This is not a nicety. Until `npm run plans:generate` has been run there is
 * no code anybody could possibly type, so a build that shipped with an empty
 * table and still counted plan days down would lock every shop in the field
 * out of software they had paid for, with no way back in. So the whole plan
 * system asks this first and, when the answer is no, does nothing at all:
 * no countdown, no expiry, no lock. An un-minted table is a quiet no-op
 * rather than a catastrophe.
 */
export const PLANS_LIVE = PLAN_SIZE > 0;

/**
 * Does the plan table cover the same rows as the activation table?
 *
 * They are minted from the same PIN list, so they should. If they ever
 * disagree -- one regenerated without the other -- rows past the end of the
 * shorter one have no plan codes, and this is how the app knows to say so
 * instead of silently refusing a code the owner can see on their list.
 */
export const PLAN_COVERS_TABLE = PLANS_LIVE && PLAN_SIZE === TABLE_SIZE;

/** Is this a plan row that exists? Answerable without loading the table. */
export function hasPlansAt(index) {
  return PLANS_LIVE && Number.isInteger(index) && index >= 0 && index < PLAN_SIZE;
}

let pending = null;

/** The table, fetched once and kept. */
export function loadPlanTable() {
  if (!pending) {
    pending = import("../data/planHashes.json")
      .then((mod) => mod.default || mod)
      .catch((err) => {
        // Let the next caller try again rather than caching the failure --
        // a chunk that failed to load once is a shop that cannot buy a
        // month until they restart, for a file on their own disk.
        pending = null;
        throw err;
      });
  }
  return pending;
}

/**
 * Every plan this PIN can be sold, as {tier, period, hash}.
 *
 * A list rather than four named fields, because the shape of redeeming one
 * is "try them all and take the one that matches", which reads the same
 * whether there are four of them or eight.
 */
export async function planHashesAt(index) {
  if (!hasPlansAt(index)) return [];
  const table = await loadPlanTable();
  const row = table.entries[index];
  if (!row) return [];
  return PLAN_COLUMNS.map((col, column) => ({ tier: col.tier, period: col.period, hash: row[column + 1] }));
}

/** The PIN the plan table has on this row, for checking it agrees. */
export async function planPinAt(index) {
  if (!hasPlansAt(index)) return null;
  const table = await loadPlanTable();
  return table.entries[index]?.[0] ?? null;
}
