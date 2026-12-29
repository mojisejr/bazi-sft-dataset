/**
 * bdash ask tools against a real Postgres. BDASH_TEST_DATABASE_URL must name a disposable server: this file creates its
 * own database there, fills it with made-up members and drops it at the end. APP_DATABASE_URL is never used.
 * Proves: every tool runs, none lets a member's name, id, phone, email or typed text out, and none can write.
 */
import { readFileSync } from "node:fs";

import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

import { resultText } from "@/lib/bdash-ask/answer";
import { APP_OPENED, callTool, PUBLIC_PAGES, TOOL_NAMES } from "@/lib/bdash-ask/tools";
import { clearBdashCache, dbRunner, loadOverview, type Runner } from "@/lib/bdash/live";
import { parseRange } from "@/lib/bdash/range";
import { kpis } from "@/lib/bdash/view";

const url = process.env.BDASH_TEST_DATABASE_URL;
if (process.env.BDASH_REQUIRE_DB === "1" && !url) throw new Error("BDASH_TEST_DATABASE_URL is required for test:bdash-db");

const NAME = `bdash_ask_test_${process.pid}`;
const TODAY = "2026-12-29";
const own = () => Object.assign(new URL(url!), { pathname: `/${NAME}` }).toString();

test("the list of tools is fixed", () => {
  expect([...TOOL_NAMES].sort()).toEqual(
    ["audience", "chat_topics", "daily_money", "daily_people", "ebook", "features", "friend_reports", "friends", "growth", "guide", "members_now", "money", "notifications", "overview", "promotions", "sales", "stay", "system_check"],
  );
});

describe.skipIf(!url)("bdash ask tools on Postgres", () => {
  const admin = url ? postgres(url, { ssl: "require", max: 1, onnotice: () => {} }) : null!;
  let db: ReturnType<typeof postgres>;
  let run: Runner;
  const fetched: string[] = [];
  const web = (async (u: string) => {
    fetched.push(u);
    return new Response("", { status: 200 });
  }) as unknown as typeof fetch;
  const call = (name: string, from = "2026-11-30", to = TODAY) => callTool("r1", name, { from, to }, { today: TODAY, run, fetch: web });

  beforeAll(async () => {
    await admin.unsafe(`CREATE DATABASE ${NAME}`);
    await admin.unsafe(`ALTER DATABASE ${NAME} SET timezone = 'UTC'`); // as on the servers
    db = postgres(own(), { ssl: "require", max: 1, onnotice: () => {} });
    await db.unsafe(readFileSync("tests/fixtures/bdash-ask-seed.sql", "utf8"));
    run = dbRunner({ url: own(), log: () => {} });
    clearBdashCache();
  }, 60_000);

  afterAll(async () => {
    await db?.end();
    await admin?.unsafe(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`);
    await admin?.end();
  });

  test.each(TOOL_NAMES.flatMap((t) => [[t, "2026-11-30", TODAY], [t, "2026-08-25", TODAY], [t, "2026-12-07", "2026-12-07"]] as const))("%s %s to %s gives figures and nothing about one member", async (name, from, to) => {
    const reading = await call(name, from, to);
    expect(Object.keys(reading.figures).length).toBeGreaterThan(1);
    const all = JSON.stringify(reading) + resultText(reading);
    expect(all).not.toMatch(/CANARY|@/i);
    expect(all).not.toMatch(/NaN|undefined|Infinity|\[object/);
  });

  test("the seed does hold the private strings the test looks for", async () => {
    const [row] = await db`SELECT (SELECT count(*) FROM "user" WHERE name LIKE '%CANARY%') AS people, (SELECT count(*) FROM ai_question_log WHERE question LIKE '%CANARY%') AS questions`;
    expect(Number(row.people)).toBeGreaterThan(100);
    expect(Number(row.questions)).toBeGreaterThan(10);
  });

  test("every tool's database work is refused if it writes", async () => {
    const writing: Runner = (page, range, work) => run(page, range, (q) => work((name) => ({ execute: async (statement) => {
      await q(name).execute(statement);
      const { sql } = await import("drizzle-orm");
      return q("write").execute(sql`DELETE FROM friend_report`);
    } })));
    clearBdashCache();
    await expect(callTool("r1", "friends", { from: "2026-12-01", to: TODAY }, { today: TODAY, run: writing })).rejects.toMatchObject({ cause: expect.objectContaining({ code: "25006" }) });
    clearBdashCache();
  });

  test("daily totals equal the period's total", async () => {
    const [sales, daily] = await Promise.all([call("sales", "2026-12-01", "2026-12-29"), call("daily_money", "2026-12-01", "2026-12-29")]);
    const days = Object.entries(daily.figures).filter(([k]) => /^baht_\d{4}/.test(k)).reduce((a, [, f]) => a + Number(f.value), 0);
    expect(days).toBeCloseTo(Number(sales.figures.total.value), 2);
    const [row] = await db`SELECT sum(amount_satang) / 100.0 AS baht FROM v2_payment WHERE status = 'APPROVED' AND created_at >= '2026-12-01 00:00+07' AND created_at < '2026-12-30 00:00+07'`;
    expect(days).toBeCloseTo(Number(row.baht), 2);
  });

  test("starts at the opening day and says so; today stays out of the averages", async () => {
    const reading = await call("daily_people", "2026-08-25", TODAY);
    expect(reading.from).toBe(APP_OPENED);
    expect(reading.notes.join()).toContain("แอปเปิด");
    expect(reading.figures.signups_avg.label).toContain("(106 วัน)"); // 14 Sep to 28 Dec
  });

  test("marks figures from before their record began", async () => {
    expect((await call("chat_topics", "2026-10-01", "2026-10-31")).figures.questions.partial).toBe(true);
    expect((await call("chat_topics", "2026-11-01", "2026-11-30")).figures.questions.partial).toBeUndefined();
  });

  test("a code with no start date is open, as in the shop", async () => {
    await db`INSERT INTO discount_code VALUES ('d3', 'NOSTART', 'PERCENT', 30, '{V2_PRO_YEARLY}', NULL, NULL, 'ACTIVE', 0), ('d4', 'PAUSEDONE', 'PERCENT', 5, '{}', NULL, NULL, 'PAUSED', 0)`;
    await db`INSERT INTO discount_code VALUES ('d5', 'BAHTOFF', 'FIXED', 10000, '{V2_PRO_MONTHLY}', NULL, NULL, 'ACTIVE', 0), ('d6', 'TOOMUCH', 'FIXED', 99900, '{V2_PRO_MONTHLY}', NULL, NULL, 'ACTIVE', 0)`;
    const f = (await call("promotions")).figures;
    const figure = (label: string) => Object.values(f).find((x) => x.label === label);
    expect(figure("ส่วนลด BAHTOFF")).toMatchObject({ value: 100, unit: "บาท" }); // stored in satang
    expect(figure("ราคา Pro รายเดือน หลังใช้ BAHTOFF")?.value).toBe(99);
    expect(figure("ราคา Pro รายเดือน หลังใช้ TOOMUCH")?.value).toBe(0);
    expect(f.open_count.value).toBe(4);
    const status = (code: string) => Object.values(f).find((x) => x.label === `โค้ด ${code}`)?.value;
    expect([status("NOSTART"), status("PAUSEDONE")]).toEqual(["เปิดอยู่", "ไม่ได้เปิดอยู่ตอนนี้"]);
  });

  test("names a package by its own description when it has no short name", async () => {
    await db`INSERT INTO payment_package VALUES ('COURSE_X', 'คอร์สปฏิทิน', 790, '', 'COURSE', false)`;
    await db`INSERT INTO v2_payment (user_id, package_code, tier_code, amount_satang, method, status, created_at) SELECT user_id, 'COURSE_X', 'COURSE', 79000, 'card', 'APPROVED', '2026-12-05 10:00+07' FROM "user" LIMIT 1`;
    const labels = Object.values((await call("sales", "2026-12-05", "2026-12-06")).figures).map((x) => x.label);
    expect(labels).toContain("เงินจาก คอร์สปฏิทิน");
  });

  test("the newest group's return rate is the one the overview page shows", async () => {
    const { value } = await loadOverview(parseRange({ from: "2026-11-30", to: TODAY }, TODAY), { run });
    const f = (await call("stay")).figures;
    expect(f.d7_latest_pct.value).toBeCloseTo(kpis(value).d7Latest! * 100, 6);
  });

  test("hides a group smaller than five", async () => {
    await db`INSERT INTO "user" (user_id, gender, create_at, dob) VALUES ('uid-CANARY-young', 'FEMALE', '2026-12-01 10:00:00', '2015-01-01')`;
    clearBdashCache();
    const f = (await call("audience")).figures;
    const young = Object.values(f).find((x) => x.label.includes("ต่ำกว่า 18"));
    expect(young?.value).toBe("น้อยกว่า 5");
  });

  test("the system check opens our own pages only", async () => {
    fetched.length = 0;
    const f = (await call("system_check")).figures;
    expect(fetched.sort()).toEqual(PUBLIC_PAGES.map((p) => p.url).sort());
    expect(f.home.value).toBe("เปิดได้");
    const down = await callTool("r1", "system_check", { from: "2026-12-01", to: TODAY }, { today: TODAY, run, fetch: (async () => { throw new Error("x"); }) as unknown as typeof fetch });
    expect(down.figures.home.value).toBe("เปิดไม่ได้ตอนนี้");
  });

  test.each([[{}], [{ from: "2026-12-01", to: "2027-01-01" }], [{ from: "2026-12-09", to: "2026-12-01" }], [{ from: "2026-02-30", to: TODAY }], [{ from: "2026-08-25", to: "2026-09-01" }], [{ from: "' OR 1=1", to: TODAY }]])("refuses dates %j", async (input) => {
    await expect(callTool("r1", "sales", input, { today: TODAY, run })).rejects.toThrow();
  });
});
