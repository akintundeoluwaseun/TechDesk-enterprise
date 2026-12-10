#!/usr/bin/env node
//
// Mints the plan table: the codes that sell a month or a year of TechDesk.
//
// It writes three things, and the difference between them is the whole
// system:
//
//   packages/ui/src/data/planHashes.json  ships inside every copy of the
//     app. PINs and HASHES, never a code. Somebody who unzips the installer
//     learns nothing they can type in.
//
//   packages/ui/src/data/planMeta.json  tiny, read at startup: how many
//     rows and which four columns they have.
//
//   secrets/plan-codes.csv  never leaves your machine. It is the list you
//     sell from: a shop reads you their PIN, you find the row, you read back
//     the code for the tier AND the period they paid for.
//
// THE PINS ARE NOT NEW. They are read straight out of the activation table,
// in the same order, so row 1,234 of this table is the same shop as row
// 1,234 of that one. A device already carries its row number; if this file
// minted its own PINs, every device in the field would point at the wrong
// row and no code would ever match.
//
// THERE IS NO SERVER IN THIS. A code proves which device paid, for what, and
// for how long, and the app counts the days down on its own. A shop in a
// compound with no data buys a month in the same ten seconds as one on
// fibre. The cost of that is the CSV: lose it and you cannot issue another
// code for any PIN in it, ever. Back it up somewhere that is not this
// laptop, today.
//
// Run:  npm run plans:generate
//
import { randomBytes, createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  ALPHABET,
  BODY_LENGTH,
  HASH_HEX,
  PERIODS,
  columnFor,
  formatPlanCode,
  planPreimage,
} from "../packages/ui/src/lib/planCode.js";
import { TIERS } from "../packages/editions/src/capabilities.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ACTIVATION_TABLE = resolve(ROOT, "packages/ui/src/data/activationHashes.json");
const TABLE_PATH = resolve(ROOT, "packages/ui/src/data/planHashes.json");
const META_PATH = resolve(ROOT, "packages/ui/src/data/planMeta.json");
const CSV_PATH = resolve(ROOT, "secrets/plan-codes.csv");

// Every tier except free. Free is what you get for downloading it, so there
// is nothing to sell. Taken from the capability map rather than written out
// here, so adding a tier there adds two columns here on the next run.
const PAID_TIERS = TIERS.filter((tier) => tier !== "free");

// The four lists, in column order: Business for a month, Business for a
// year, Enterprise for a month, Enterprise for a year.
const COLUMNS = PAID_TIERS.flatMap((tier) => PERIODS.map((period) => ({ tier, period, name: columnFor(tier, period) })));

const force = process.argv.includes("--force");

function mintCode(used) {
  for (;;) {
    // The alphabet is exactly 32 long, so five bits of a random byte index
    // it with no bias at all. Anything that is not a power of two here
    // would quietly weight the early letters.
    const bytes = randomBytes(BODY_LENGTH);
    let body = "";
    for (const b of bytes) body += ALPHABET[b & 31];
    if (!used.has(body)) {
      used.add(body);
      return body;
    }
  }
}

function digest(pin, tier, period, body) {
  return createHash("sha256").update(planPreimage(pin, tier, period, body)).digest("hex").slice(0, HASH_HEX);
}

function main() {
  if (existsSync(CSV_PATH) && !force) {
    console.error(
      [
        "",
        `Refusing to run: ${CSV_PATH} already exists.`,
        "",
        "That file is the only copy of every plan code it holds.",
        "Regenerating replaces all of them, and any code already sold to a",
        "shop stops working the moment they update the app -- in the middle",
        "of a month they have paid for.",
        "",
        "If you are certain -- no codes sold, or you have moved the old file",
        "somewhere safe -- run it again with --force.",
        "",
      ].join("\n")
    );
    process.exitCode = 1;
    return;
  }

  if (!existsSync(ACTIVATION_TABLE)) {
    console.error(`\nCannot run: ${ACTIVATION_TABLE} is missing.\n\nThe PINs come from there. Generate the activation table first.\n`);
    process.exitCode = 1;
    return;
  }

  const activation = JSON.parse(readFileSync(ACTIVATION_TABLE, "utf8"));
  const pins = activation.entries.map((row) => row[0]);
  if (new Set(pins).size !== pins.length) {
    console.error("\nCannot run: the activation table has duplicate PINs.\n");
    process.exitCode = 1;
    return;
  }

  const bodies = new Set();
  const rows = [];
  const entries = [];

  for (const pin of pins) {
    const plain = COLUMNS.map(() => mintCode(bodies));
    entries.push([pin, ...COLUMNS.map((col, i) => digest(pin, col.tier, col.period, plain[i]))]);
    rows.push([pin, ...plain.map(formatPlanCode)].join(","));
  }

  // One entry per line. It is a generated file either way, but a line per
  // row means a diff can be read by a person if it ever needs to be.
  const table =
    "{\n" +
    '"version": 1,\n' +
    `"columns": ${JSON.stringify(COLUMNS.map((c) => c.name))},\n` +
    '"entries": [\n' +
    entries.map((row) => JSON.stringify(row)).join(",\n") +
    "\n]\n}\n";

  // The table is a couple of megabytes and is needed exactly twice in a
  // shop's life -- to show their PIN and to check a code. So it is loaded on
  // demand, and this is what the app reads at startup instead.
  const meta =
    JSON.stringify(
      {
        version: 1,
        columns: COLUMNS.map((c) => c.name),
        tiers: PAID_TIERS,
        periods: PERIODS,
        size: entries.length,
      },
      null,
      2
    ) + "\n";

  mkdirSync(dirname(TABLE_PATH), { recursive: true });
  writeFileSync(TABLE_PATH, table);
  writeFileSync(META_PATH, meta);

  mkdirSync(dirname(CSV_PATH), { recursive: true, mode: 0o700 });
  writeFileSync(CSV_PATH, ["pin," + COLUMNS.map((c) => c.name).join(","), ...rows].join("\n") + "\n", { mode: 0o600 });

  const kb = (n) => `${Math.round(n / 1024)} KB`;
  console.log(`Wrote ${entries.length} PINs x ${COLUMNS.length} plans (${COLUMNS.map((c) => c.name).join(", ")}).`);
  console.log(`  ships with the app : ${TABLE_PATH} (${kb(Buffer.byteLength(table))}, loaded on demand)`);
  console.log(`  keep this private  : ${CSV_PATH}`);
  console.log("");
  console.log("Back the CSV up now. It cannot be regenerated from the app.");
}

main();
