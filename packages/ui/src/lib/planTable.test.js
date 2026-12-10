import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import {
  PLANS_LIVE,
  PLAN_COLUMNS,
  PLAN_COVERS_TABLE,
  PLAN_PERIODS,
  PLAN_SIZE,
  hasPlansAt,
  loadPlanTable,
  planHashesAt,
  planPinAt,
} from "./planTable";
import { TABLE_SIZE } from "./activationTable";
import { HASH_HEX } from "./activationCode";
import { planPreimage } from "./planCode";

// The plan table as it actually ships, whatever state that is in.
//
// It ships EMPTY until the owner runs plans:generate, so most of this file is
// about that state being coherent and harmless rather than half-broken. The
// day the table is minted these same tests describe the real thing, and the
// end-to-end block at the bottom starts checking the codes that will be sold.

describe("the shape of the table", () => {
  it("has the four columns, whether or not it has rows", () => {
    expect(PLAN_COLUMNS.map((c) => c.name)).toEqual([
      "business_monthly",
      "business_yearly",
      "enterprise_monthly",
      "enterprise_yearly",
    ]);
  });

  it("labels each column with its tier and its period", () => {
    expect(PLAN_COLUMNS).toEqual([
      { name: "business_monthly", tier: "business", period: "monthly" },
      { name: "business_yearly", tier: "business", period: "yearly" },
      { name: "enterprise_monthly", tier: "enterprise", period: "monthly" },
      { name: "enterprise_yearly", tier: "enterprise", period: "yearly" },
    ]);
    expect(PLAN_PERIODS).toEqual(["monthly", "yearly"]);
  });

  it("agrees with the file it was built from", async () => {
    const table = await loadPlanTable();
    expect(table.columns).toEqual(PLAN_COLUMNS.map((c) => c.name));
    expect(table.entries).toHaveLength(PLAN_SIZE);
  });
});

describe.skipIf(PLANS_LIVE)("before the codes have been minted", () => {
  it("reads as not live, with no rows", () => {
    expect(PLAN_SIZE).toBe(0);
    expect(PLANS_LIVE).toBe(false);
    expect(PLAN_COVERS_TABLE).toBe(false);
  });

  it("has no plans on any row, and says so rather than throwing", async () => {
    expect(hasPlansAt(0)).toBe(false);
    expect(await planHashesAt(0)).toEqual([]);
    expect(await planPinAt(0)).toBeNull();
  });
});

describe.skipIf(!PLANS_LIVE)("once the codes have been minted", () => {
  it("covers exactly the rows the activation table does", () => {
    expect(PLAN_SIZE).toBe(TABLE_SIZE);
    expect(PLAN_COVERS_TABLE).toBe(true);
  });

  it("puts the same PIN on each row as the activation table", async () => {
    // A device carries ONE row number and uses it for both tables. If these
    // ever drift, every code in the field stops matching.
    const { pinAt } = await import("./activationTable");
    for (const i of [0, 1, 7, 999, PLAN_SIZE - 1]) {
      expect(await planPinAt(i)).toBe(await pinAt(i));
    }
  });

  it("gives four labelled hashes on a row", async () => {
    const rows = await planHashesAt(0);
    expect(rows).toHaveLength(4);
    for (const r of rows) expect(r.hash).toMatch(new RegExp(`^[0-9a-f]{${HASH_HEX}}$`));
  });
});

// The end-to-end check, against the codes that will actually be sold. The CSV
// is not in the repository and never will be, so this runs only on the
// machine that minted it.
const CSV = resolve(__dirname, "../../../../secrets/plan-codes.csv");
const present = existsSync(CSV);

describe.skipIf(!present || !PLANS_LIVE)("the plan codes you will actually sell", () => {
  const lines = present ? readFileSync(CSV, "utf8").trim().split("\n") : [];
  const header = present ? lines[0].split(",") : [];
  const rows = lines.slice(1).map((l) => l.split(","));

  it("has a column per plan and a row per PIN", async () => {
    const table = await loadPlanTable();
    expect(header.slice(1)).toEqual(table.columns);
    expect(rows).toHaveLength(table.entries.length);
  });

  it("opens the plan it is printed against", async () => {
    const table = await loadPlanTable();
    // A spread of rows rather than all twenty thousand: enough to catch a
    // format drift, fast enough to run on every commit.
    for (const i of [0, 1, 7, 999, 5000, 12345, table.entries.length - 1]) {
      const [pin, ...codes] = rows[i];
      expect(pin).toBe(table.entries[i][0]);
      PLAN_COLUMNS.forEach((col, c) => {
        const digest = createHash("sha256")
          .update(planPreimage(pin, col.tier, col.period, codes[c]))
          .digest("hex")
          .slice(0, HASH_HEX);
        expect(digest).toBe(table.entries[i][c + 1]);
      });
    }
  });

  it("does not open a longer period than it was sold for", async () => {
    // The period is in the preimage, so a monthly code cannot produce the
    // yearly hash however it is compared.
    const table = await loadPlanTable();
    const [pin, monthlyCode] = rows[0];
    const digest = createHash("sha256")
      .update(planPreimage(pin, "business", "yearly", monthlyCode))
      .digest("hex")
      .slice(0, HASH_HEX);
    expect(digest).not.toBe(table.entries[0][2]);
  });

  it("does not open any other row", async () => {
    const table = await loadPlanTable();
    const [, code] = rows[0];
    const otherPin = table.entries[1][0];
    const digest = createHash("sha256")
      .update(planPreimage(otherPin, "business", "monthly", code))
      .digest("hex")
      .slice(0, HASH_HEX);
    expect(digest).not.toBe(table.entries[1][1]);
  });
});
