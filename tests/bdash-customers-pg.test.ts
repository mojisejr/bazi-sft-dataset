/**
 * bdash ลูกค้า against a real Postgres (คำขอเรื่อง 9). BDASH_TEST_DATABASE_URL must name a disposable database.
 * Proves: one row per member, the live package that ends last wins, two logins do not duplicate a member, the page works
 * without and with the two mootech-fe tables (opens, first source), and no user id, email or phone leaves the query.
 */
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

import { createDbClient } from "@/db/client";
import { purgeMemberTrace } from "@/lib/bdash/member-trace";
import { clearBdashCache, dbRunner, loadCustomers } from "@/lib/bdash/live";
import { parseRange } from "@/lib/bdash/range";

const url = process.env.BDASH_TEST_DATABASE_URL;
if (process.env.BDASH_REQUIRE_DB === "1" && !url) throw new Error("BDASH_TEST_DATABASE_URL is required for test:bdash-db");
const T = "2026-12-31";
const load = async () => (clearBdashCache(), (await loadCustomers(parseRange({}, T), T, { run: dbRunner({ url, log: () => {} }) })).value);

describe.skipIf(!url)("bdash customers on Postgres", () => {
  const db = url ? postgres(url, { ssl: "require", max: 1, onnotice: () => {} }) : null!;
  beforeAll(async () => {
    await db.unsafe(`
      DROP TABLE IF EXISTS bazi_account_deletion, member_app_open, member_first_source, member_subscription, member_payment, user_provider, v2_payment, bazi_ledger_txn, bazi_mission_progress,
        bazi_qi_claim, share_snapshot, payment_quote, bazi_manifest_checkin, activity_coupon_redemption, "user" CASCADE;
      CREATE TABLE "user" (user_id varchar(36) PRIMARY KEY, name text, account_name text, email text, tel text, create_at varchar(255) NOT NULL);
      CREATE TABLE bazi_account_deletion (anon_id text, status text);
      INSERT INTO bazi_account_deletion VALUES ('u-3','canceled'),('u-2','pending'),('u-gone','purged');
      CREATE TABLE user_provider (id text, user_id text, provider text);
      CREATE TABLE member_payment (user_id varchar(255) PRIMARY KEY, plan_code text, package_code text, expire_at varchar(255));
      CREATE TABLE member_subscription (id varchar(36), user_id text, tier_code text, status text, expire_at date, created_at timestamptz DEFAULT now());
      CREATE TABLE v2_payment (user_id text, status text, created_at timestamptz);
      CREATE TABLE bazi_ledger_txn (anon_id text, reason text, created_at timestamptz);
      CREATE TABLE bazi_mission_progress (anon_id text, updated_at timestamptz);
      CREATE TABLE bazi_qi_claim (anon_id text, created_at timestamptz);
      CREATE TABLE share_snapshot (user_id text, created_at timestamptz);
      CREATE TABLE payment_quote (user_id text, created_at timestamptz);
      CREATE TABLE bazi_manifest_checkin (anon_id text, created_at timestamptz);
      CREATE TABLE activity_coupon_redemption (anon_id text, redeemed_at timestamptz);
      INSERT INTO "user" VALUES ('u-1','มิว',null,'secret@x.co','0812345678','2026-12-31 00:05:00'),('u-2','','Pla',null,null,'2026-10-01 12:00:00'),('u-3','ต้น',null,null,null,'2026-09-01 08:00:00'),('u-guest','ผู้ซื้อ','planner-guest',null,null,''),('u-gone','ลบแล้ว',null,null,null,'2026-09-01 08:00:00');
      INSERT INTO user_provider VALUES ('a','u-1','google'),('b','u-1','LINE'),('c','u-2','line');
      INSERT INTO member_subscription VALUES ('s1','u-2','PLUS','ACTIVE','2027-01-05'),('s2','u-2','PRO','ACTIVE','2027-02-05'),('s3','u-2','PRO','REPLACED','2028-01-01'),('s4','u-3','PLUS','EXPIRED','2026-11-01');
      INSERT INTO v2_payment VALUES ('u-3','REJECT','2026-12-30 20:00+07');
      INSERT INTO bazi_ledger_txn VALUES ('u-2','qi:earn','2026-12-30 23:30+07'),('u-2','qi:spend','2026-12-31 00:30+07'),('u-2','qi:ops','2026-12-20 12:00+07');`);
  });
  afterAll(async () => {
    await db?.end();
  });

  test("without the opens and source tables", async () => {
    const d = await load();
    expect(d).toMatchObject({ hasOpens: false, hasSource: false, counts: { all: 3, today: 1 } });
    expect(d.rows).toEqual([
      { name: "มิว", joined: T, joinedAt: "00:05", socials: ["Google", "LINE"], lastUsed: null, used14: 0, tier: null, end: null, from: null, group: "new" },
      { name: "Pla", joined: "2026-10-01", joinedAt: "12:00", socials: ["LINE"], lastUsed: T, used14: 2, tier: "Pro", end: "2027-02-05", from: null, group: "regular" },
      { name: "ต้น", joined: "2026-09-01", joinedAt: "08:00", socials: [], lastUsed: "2026-12-30", used14: 1, tier: null, end: "2026-11-01", from: null, group: "warm" },
    ]);
    expect(JSON.stringify(d)).not.toMatch(/u-[123]|secret|0812345678/);
  });

  test("with them: an app open counts as a day of use and the source shows", async () => {
    await db.unsafe(`
      CREATE TABLE member_app_open (user_id varchar(36), day date, PRIMARY KEY (user_id, day));
      CREATE TABLE member_first_source (user_id varchar(36) PRIMARY KEY, source text, medium text, campaign text, referrer text, created_at timestamptz DEFAULT now());
      INSERT INTO member_app_open VALUES ('u-1','2026-12-31'),('u-2','2026-12-31'),('u-2','2026-12-28');
      INSERT INTO member_first_source VALUES ('u-1','tiktok','bio',null,null);`);
    const d = await load();
    expect(d.rows[0]).toMatchObject({ lastUsed: T, used14: 1, from: "TikTok · bio" });
    expect(d.rows[1]).toMatchObject({ used14: 3 });
  });

  test("account deletion takes both rows of that member and nobody else's, and passes when the tables are missing", async () => {
    const client = createDbClient(url);
    await purgeMemberTrace(client, "u-1");
    expect((await db`SELECT user_id FROM member_app_open UNION SELECT user_id FROM member_first_source`).map((r) => r.user_id)).toEqual(["u-2"]);
    await db.unsafe("DROP TABLE member_app_open, member_first_source");
    await expect(purgeMemberTrace(client, "u-1")).resolves.toBeUndefined();
  });
});
