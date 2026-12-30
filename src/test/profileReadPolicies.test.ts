import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Artist and venue profiles must never be readable by signed-out visitors,
 * and no read rule on them may let every row through.
 */
const DIR = join(process.cwd(), "drizzle", "migrations");
const sql = readdirSync(DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(DIR, f), "utf8"))
  .join("\n")
  .split("\n")
  .map((l) => l.replace(/--.*$/, ""))
  .join("\n");

describe.each(["artists", "venues"])("%s profile read rule", (table) => {
  const policies = [
    ...sql.matchAll(
      new RegExp(`CREATE POLICY[^;]*ON public\\.${table}\\s+FOR SELECT\\s+TO\\s+([a-z_, ]+?)\\s+USING\\s*\\(([^;]*)\\);`, "gi"),
    ),
  ];
  const last = policies[policies.length - 1];

  it("is limited to signed-in members", () => {
    expect(last).toBeDefined();
    expect(last[1].trim().toLowerCase()).toBe("authenticated");
  });

  it("only exposes complete profiles, the owner's own row, or admin access", () => {
    const using = last[2].replace(/\s+/g, " ");
    expect(using.trim()).not.toBe("true");
    expect(using).toContain("is_profile_complete = true");
    expect(using).toContain("user_id = (select auth.uid())");
    expect(using).toContain("has_role");
  });

  it("drops the old open rule and removes signed-out read access", () => {
    expect(sql).toMatch(new RegExp(`DROP POLICY IF EXISTS "Anyone can view ${table.slice(0, -1)} profiles" ON public\\.${table}`));
    expect(sql).toMatch(new RegExp(`REVOKE SELECT ON public\\.${table} FROM anon`));
  });
});
