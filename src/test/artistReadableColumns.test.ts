import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ARTIST_READABLE_COLUMNS } from "@/lib/artistColumns";

/**
 * Members may read artist profiles, but never an artist's mobile number or
 * payout account. Asking for every column is refused by the database, which
 * once made search, profiles, dashboards and booking lists come back empty.
 */
const columns = ARTIST_READABLE_COLUMNS.split(",").map((c) => c.trim());

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

describe("artist details the app reads", () => {
  it("never include the private mobile number or payout account", () => {
    expect(columns).not.toContain("mobile");
    expect(columns).not.toContain("stripe_account_id");
  });

  it("are exactly the columns signed-in members are granted", () => {
    const dir = join(process.cwd(), "supabase", "migrations");
    const sql = readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .map((f) => readFileSync(join(dir, f), "utf8"))
      .join("\n");
    const grants = [
      ...sql.matchAll(/GRANT\s+SELECT\s*\(([^)]+)\)\s+ON\s+public\.artists\s+TO\s+[^;]*authenticated[^;]*;/gi),
    ];
    // Later database changes add columns to that grant rather than replacing it.
    const laterDir = join(process.cwd(), "drizzle", "migrations");
    const laterSql = readdirSync(laterDir)
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .map((f) => readFileSync(join(laterDir, f), "utf8"))
      .join("\n");
    const added = [
      ...laterSql.matchAll(/GRANT\s+SELECT\s*\(([^)]+)\)\s+ON\s+public\.artists\s+TO\s+[^;]*authenticated[^;]*;/gi),
    ].flatMap((m) => m[1].split(","));
    const granted = [...grants[grants.length - 1][1].split(","), ...added].map((c) => c.trim());
    expect([...columns].sort()).toEqual([...granted].sort());
  });

  it("are never requested as every column from the artists table", () => {
    const offenders = walk(join(process.cwd(), "src"))
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.|integrations\/supabase\/types/.test(f))
      .filter((f) => {
        const src = readFileSync(f, "utf8");
        return (
          /from\(['"]artists['"]\)\s*\.select\(\s*(['"]\*|\))/.test(src) ||
          /artists(!\w+)?\s*\(\s*\*/.test(src)
        );
      });
    expect(offenders).toEqual([]);
  });
});
