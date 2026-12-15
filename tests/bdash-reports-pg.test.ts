/**
 * bdash รายงานเพื่อน against a real Postgres (mumate-home-v3-001 slice 35). BDASH_TEST_DATABASE_URL must name a
 * disposable database: this file creates and fills its own tables there. APP_DATABASE_URL is never used.
 * Proves: counts and the per-person count stay inside the Bangkok range, the repeat count starts at 2, newest first,
 * Bangkok time, "blocked" follows friend_block for that reporter and that member only, and no user id reaches the page.
 */
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

import { clearBdashCache, dbRunner, loadReports } from "@/lib/bdash/live";
import { parseRange } from "@/lib/bdash/range";

const url = process.env.BDASH_TEST_DATABASE_URL;
const required = process.env.BDASH_REQUIRE_DB === "1";
if (required && !url) throw new Error("BDASH_TEST_DATABASE_URL is required for test:bdash-db");

const range = parseRange({ from: "2026-12-11", to: "2026-12-15" }, "2026-12-15");
const run = () => dbRunner({ url, log: () => {} });
const at = (bkk: string) => `${bkk}+07:00`;
const IDS = ["u-reporter-a", "u-reporter-b", "u-reported-x", "u-reported-y", "u-reported-z"];

describe.skipIf(!url)("bdash friend reports on Postgres", () => {
  const db = url ? postgres(url, { ssl: "require", max: 1, onnotice: () => {} }) : null!;

  beforeAll(async () => {
    // the servers run Postgres in UTC: a range that forgot Bangkok would then lose the first 7 hours of its first day
    await db.unsafe(`DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET timezone = %L', current_database(), 'UTC'); END $$;`);
    await db.unsafe(`
      DROP TABLE IF EXISTS friend_report, friend_block, "user";
      CREATE TABLE "user" (user_id varchar(36) PRIMARY KEY, name text, account_name text);
      CREATE TABLE friend_block (user_id varchar(36) NOT NULL, member_id varchar(36) NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (user_id, member_id));
      CREATE TABLE friend_report (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), reporter_id varchar(36) NOT NULL,
        reported_member_id varchar(36) NOT NULL, reason text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());`);
    const [a, b, x, y, z] = IDS;
    await db`INSERT INTO "user" (user_id, name, account_name) VALUES (${a}, 'มิว', null), (${b}, '', 'Pla LINE'), (${x}, 'สมชาย', null), (${y}, 'ต้นข้าว', null), (${z}, 'นอกช่วง', null)`;
    await db`INSERT INTO friend_block (user_id, member_id) VALUES (${a}, ${x}), (${b}, ${y})`; // b blocked y, not x
    const reports = [
      [a, x, "2026-12-15 21:14"],
      [b, x, "2026-12-14 09:02"],
      [a, y, "2026-12-12 18:40"],
      [a, x, "2026-12-11 00:05"], // first minutes of the range in Bangkok (still the 10th in UTC)
      [b, z, "2026-12-10 23:59"], // the day before the range
      [b, x, "2026-12-16 00:01"], // after the range
    ] as const;
    for (const [r, m, when] of reports) await db`INSERT INTO friend_report (reporter_id, reported_member_id, created_at) VALUES (${r}, ${m}, ${at(when)})`;
  });

  afterAll(async () => {
    await db?.end();
  });

  test("counts in the Bangkok range, repeat from 2, newest first with blocked per pair", async () => {
    clearBdashCache();
    const { value: c } = await loadReports(range, { run: run() });
    expect(c).toMatchObject({ reports: 4, people: 2, repeat: 1, capped: false });
    expect(c.rows).toEqual([
      { day: "2026-12-15", hhmm: "21:14", reporter: "มิว", reported: "สมชาย", times: 3, blocked: true },
      { day: "2026-12-14", hhmm: "09:02", reporter: "Pla LINE", reported: "สมชาย", times: 3, blocked: false },
      { day: "2026-12-12", hhmm: "18:40", reporter: "มิว", reported: "ต้นข้าว", times: 1, blocked: false },
      { day: "2026-12-11", hhmm: "00:05", reporter: "มิว", reported: "สมชาย", times: 3, blocked: true },
    ]);
  });

  test("no user id reaches the page data", async () => {
    clearBdashCache();
    const json = JSON.stringify((await loadReports(range, { run: run() })).value);
    for (const id of IDS) expect(json).not.toContain(id);
  });

});
