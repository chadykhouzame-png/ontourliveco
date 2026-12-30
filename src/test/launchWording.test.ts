import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The holding page must never print a launch date that has already passed.
 * The countdown reads its target from site_settings and hides itself once the
 * date is gone, so any date baked into the page copy can go stale on its own.
 */
const read = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

describe("holding page launch wording", () => {
  it("never bakes a specific launch date into the page copy", () => {
    const source = read("src/pages/FirstLight.tsx");
    expect(source).not.toMatch(/Launching\s+\d{1,2}\s+[A-Z][a-z]+\s+\d{4}/);
    expect(source).not.toMatch(/launch(ing)?\s+(on\s+)?\d{4}/i);
  });

  it("keeps the current wording in the form hint, role switch and confirmation", () => {
    const source = read("src/pages/FirstLight.tsx");
    expect(source.match(/Launching soon · Sydney first/g)).toHaveLength(3);
  });

  it("hides the countdown once the stored launch date has passed", () => {
    const source = read("src/components/LaunchCountdown.tsx");
    expect(source).toMatch(/if \(diff <= 0\) return null/);
  });
});
