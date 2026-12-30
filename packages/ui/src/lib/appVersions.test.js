import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";

// Desktop, web and mobile are one app wearing three coats, and the version
// each is stamped with is what `appVersion()` reports at runtime. The update
// notice compares that number against the newest release on the releases
// page, so an app left on an old number tells its shop "4.18.0 is out" --
// while running the 4.18.0 build. That is exactly what happened: 4.18.0 went
// out with apps/web still reading 4.17.0, because the release bumped the two
// package.json files that CI builds installers from and nothing was watching
// the third.
//
// Monitor is deliberately not here: it is a separate product on its own
// version line (1.6.0), released under its own tag.
const SHIPS_AS_TECHDESK = ["desktop", "web", "mobile"];

const root = (() => {
  let at = process.cwd();
  while (!existsSync(resolve(at, "apps")) && dirname(at) !== at) at = dirname(at);
  return at;
})();

const versionOf = (app) =>
  JSON.parse(readFileSync(resolve(root, "apps", app, "package.json"), "utf8")).version;

describe("the apps that ship as TechDesk", () => {
  it("are all stamped with the same version", () => {
    const stamped = Object.fromEntries(SHIPS_AS_TECHDESK.map((a) => [a, versionOf(a)]));
    const distinct = [...new Set(Object.values(stamped))];
    expect(distinct.length, `versions disagree: ${JSON.stringify(stamped)}`).toBe(1);
  });

  it("use a plain three-part version, so comparing them works", () => {
    for (const app of SHIPS_AS_TECHDESK) {
      expect(versionOf(app), app).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });
});
