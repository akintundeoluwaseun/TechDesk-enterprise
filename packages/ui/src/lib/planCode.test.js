import { describe, it, expect } from "vitest";
import {
  PREFIX,
  BODY_LENGTH,
  CODE_LENGTH,
  PERIODS,
  columnFor,
  formatPlanCode,
  isPeriod,
  looksLikePlanCode,
  periodDays,
  planBody,
  planPreimage,
} from "./planCode";

const BODY = "ABCD3FGH1KMN2PQR";

describe("what a plan code looks like", () => {
  it("is the prefix and sixteen symbols, in four groups", () => {
    expect(PREFIX).toBe("TD26");
    expect(BODY_LENGTH).toBe(16);
    expect(CODE_LENGTH).toBe(20);
    expect(formatPlanCode(BODY)).toBe("TD26-ABCD-3FGH-1KMN-2PQR");
  });

  it("formats the same whether it already has the prefix and dashes or not", () => {
    expect(formatPlanCode("TD26-ABCD-3FGH-1KMN-2PQR")).toBe("TD26-ABCD-3FGH-1KMN-2PQR");
    expect(formatPlanCode(formatPlanCode(BODY))).toBe("TD26-ABCD-3FGH-1KMN-2PQR");
  });
});

describe("reading one back off a shop", () => {
  it("does not care about dashes, spaces or case", () => {
    expect(planBody("td26-abcd-3fgh-1kmn-2pqr")).toBe(BODY);
    expect(planBody("TD26 ABCD 3FGH 1KMN 2PQR")).toBe(BODY);
    expect(planBody("TD26ABCD3FGH1KMN2PQR")).toBe(BODY);
  });

  it("forgives the letters the alphabet leaves out", () => {
    // I and L are read back as 1, O as 0 -- the three a shop misreads down a
    // phone line, which is how these codes actually travel.
    expect(planBody("TD26-ABCD-3FGH-ILON-2PQR")).toBe("ABCD3FGH110N2PQR");
  });

  it("refuses anything that is not one of ours", () => {
    expect(planBody("ABCD-3FGH-1KMN")).toBeNull(); // an activation code
    expect(planBody("TD26-ABCD")).toBeNull(); // too short
    expect(planBody(`TD26-${BODY}-EXTRA`)).toBeNull(); // too long
    expect(planBody("")).toBeNull();
    expect(planBody(null)).toBeNull();
    expect(looksLikePlanCode("TD26-ABCD-3FGH-1KMN-2PQR")).toBe(true);
    expect(looksLikePlanCode("ABCD-3FGH-1KMN")).toBe(false);
  });
});

describe("how long a period runs", () => {
  it("is thirty days for a month and three hundred and sixty-five for a year", () => {
    expect(periodDays("monthly")).toBe(30);
    expect(periodDays("yearly")).toBe(365);
    expect(PERIODS).toEqual(["monthly", "yearly"]);
  });

  it("gives nothing away for a period it does not know", () => {
    expect(periodDays("weekly")).toBe(0);
    expect(periodDays(undefined)).toBe(0);
    expect(isPeriod("monthly")).toBe(true);
    expect(isPeriod("decade")).toBe(false);
  });
});

describe("what gets hashed", () => {
  it("binds the code to the PIN, the tier and the period", () => {
    expect(planPreimage("123456", "business", "monthly", formatPlanCode(BODY))).toBe(
      `123456:business:monthly:${BODY}`
    );
  });

  it("gives a different preimage for every one of the four lists", () => {
    const seen = new Set();
    for (const tier of ["business", "enterprise"]) {
      for (const period of PERIODS) seen.add(planPreimage("123456", tier, period, BODY));
    }
    expect(seen.size).toBe(4);
  });

  it("cannot be moved to another PIN", () => {
    expect(planPreimage("123456", "business", "monthly", BODY)).not.toBe(
      planPreimage("654321", "business", "monthly", BODY)
    );
  });

  it("names its column the same way the table and the CSV do", () => {
    expect(columnFor("business", "yearly")).toBe("business_yearly");
    expect(columnFor("enterprise", "monthly")).toBe("enterprise_monthly");
  });
});
