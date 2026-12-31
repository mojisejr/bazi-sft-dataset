// bdash ลูกค้า (คำขอเรื่อง 9 ในกล่องรับบั๊ก, owner 2026-12-31): สมาชิกทุกคนในตารางเดียว — อ่านอย่างเดียว.
// เจ้าของอนุญาตให้ทีมเห็นชื่อสมาชิกทุกคน (ผ่าน payerName: อีเมล/เบอร์ไม่แสดง) — user id, อีเมล, เบอร์ ไม่ออกจาก query.
// "ใช้" = การกระทำที่ระบบบันทึก (activity ใน compute.ts) + วันที่เปิดแอป (member_app_open ของ mootech-fe) เมื่อมีตารางนั้น.
// member_app_open / member_first_source อาจยังไม่มีในฐาน จึงถาม to_regclass ก่อน แล้วหน้าทำงานได้โดยไม่มีทั้งคู่.
import { sql } from "drizzle-orm";

import { activity, bkkDay, rowsOf, type Exec } from "./compute";
import { EARLIEST } from "./range";
import { addDays } from "./shape";
import { payerName } from "./view";

/** เกณฑ์ที่ทีมธุรกิจตกลง (2026-12-31) */
export const NEW_DAYS = 7;
export const ENDING_DAYS = 7;
export const GONE_DAYS = 30;
export const WARM_USE_DAYS = 3;
export const PAGE_SIZE = 50;

export type Group = "ending" | "warm" | "new" | "regular" | "gone";
export type GroupFilter = "all" | "today" | Group;

export const GROUPS: ReadonlyArray<{ key: GroupFilter; label: string; hint: string }> = [
  { key: "all", label: "ทั้งหมด", hint: "สมาชิกทุกคน" },
  { key: "today", label: "สมัครวันนี้", hint: "คนที่สมัครวันนี้ อยู่ในกลุ่มอื่นด้วยได้" },
  { key: "warm", label: "ฟรีที่น่าชวน", hint: `ยังใช้ฟรี และใช้อย่างน้อย ${WARM_USE_DAYS} วันใน 14 วัน หรือกดซื้อใน 30 วันแต่ยังไม่เคยจ่ายสำเร็จ ทักกลุ่มนี้ก่อน` },
  { key: "ending", label: "ใกล้หมด", hint: `แพ็กเกจเหลือไม่เกิน ${ENDING_DAYS} วัน ชวนต่ออายุ` },
  { key: "new", label: "ใหม่", hint: `สมัครไม่เกิน ${NEW_DAYS} วัน ดูว่าได้ลองใช้หรือยัง` },
  { key: "regular", label: "ใช้ประจำ", hint: `มีการใช้ใน ${GONE_DAYS} วันล่าสุด และไม่อยู่ในกลุ่มอื่น` },
  { key: "gone", label: "หายไป", hint: `ไม่มีการใช้เกิน ${GONE_DAYS} วัน` },
];
export const groupLabel = (g: GroupFilter): string => GROUPS.find((x) => x.key === g)!.label;

export type Sort = "new" | "used" | "end";
export const SORTS: ReadonlyArray<{ key: Sort; label: string }> = [
  { key: "new", label: "สมัครล่าสุด" },
  { key: "used", label: "ใช้ล่าสุด" },
  { key: "end", label: "หมดอายุก่อน" },
];

export type CustomerSqlRow = {
  name: string | null;
  joined: string | null;
  joined_hhmm: string | null;
  providers: string | null;
  last_day: string | null;
  d14: unknown;
  sub_tier: string | null;
  sub_end: string | null;
  legacy_end: string | null;
  past_end: string | null;
  paid: boolean | null;
  tried: string | null;
  source: string | null;
  medium: string | null;
  campaign: string | null;
  referrer: string | null;
};

export type Customer = {
  name: string;
  joined: string | null;
  joinedAt: string | null;
  socials: string[];
  lastUsed: string | null;
  used14: number;
  tier: "Plus" | "Pro" | null;
  /** วันสุดท้ายที่ใช้แพ็กเกจได้ — ของที่ยังไม่หมด ถ้าไม่มีคือของที่หมดล่าสุด */
  end: string | null;
  from: string | null;
  group: Group;
};

export type CustomerData = { rows: Customer[]; counts: Record<GroupFilter, number>; hasOpens: boolean; hasSource: boolean };

export async function queryExtras(db: Exec): Promise<{ opens: boolean; source: boolean }> {
  const r = rowsOf<{ opens: boolean; source: boolean }>(
    await db.execute(sql`SELECT to_regclass('member_app_open') IS NOT NULL AS opens, to_regclass('member_first_source') IS NOT NULL AS source`),
  )[0];
  return { opens: r?.opens === true, source: r?.source === true };
}

/** สมาชิกหนึ่งคนต่อแถว ไม่รวมผู้ซื้อ Planner ที่ยังไม่ล็อกอิน (แถวชั่วคราวที่ create_at ว่าง) และคนที่ลบบัญชีครบกำหนดแล้ว. แพ็กเกจใช้กติกาเดียวกับแอป (mootech-fe lib/v2/subscription.ts): แถว ACTIVE ใน member_subscription
 *  ที่ยังไม่หมดและหมดช้าสุดชนะ ไม่มีจึงดู member_payment เดิม (plan MEMBER ที่ยังไม่หมด = Pro). */
export async function queryCustomers(db: Exec, today: string, extras: { opens: boolean; source: boolean }): Promise<CustomerSqlRow[]> {
  const opens = extras.opens ? sql`UNION ALL SELECT user_id, day FROM member_app_open WHERE day <= ${today}::date` : sql``;
  const srcCols = extras.source
    ? sql`fs.source, fs.medium, fs.campaign, fs.referrer`
    : sql`NULL::text AS source, NULL::text AS medium, NULL::text AS campaign, NULL::text AS referrer`;
  const srcJoin = extras.source ? sql`LEFT JOIN member_first_source fs ON fs.user_id = u.user_id` : sql``;
  const r = await db.execute(sql`
    WITH act AS (
      SELECT uid, max(d) AS last_day, count(DISTINCT d) FILTER (WHERE d > ${addDays(today, -14)}::date) AS d14
        FROM (${activity(EARLIEST, addDays(today, 1))} ${opens}) x WHERE uid IS NOT NULL GROUP BY uid
    ),
    live AS (
      SELECT DISTINCT ON (user_id) user_id, tier_code, expire_at::date AS e FROM member_subscription
       WHERE status = 'ACTIVE' AND tier_code IN ('PLUS', 'PRO') AND expire_at::date >= ${today}::date
       ORDER BY user_id, expire_at DESC, created_at DESC, id DESC
    ),
    past AS (SELECT user_id, max(expire_at::date) AS e FROM member_subscription WHERE tier_code IN ('PLUS', 'PRO') AND expire_at::date < ${today}::date GROUP BY 1),
    prov AS (SELECT user_id, string_agg(DISTINCT lower(provider), ',') AS providers FROM user_provider GROUP BY 1),
    pay AS (
      SELECT user_id, bool_or(status = 'APPROVED') AS paid, to_char(max(${bkkDay(sql`created_at`)}) FILTER (WHERE status <> 'APPROVED'), 'YYYY-MM-DD') AS tried
        FROM v2_payment GROUP BY 1
    )
    SELECT coalesce(nullif(btrim(u.name), ''), nullif(btrim(u.account_name), '')) AS name,
           CASE WHEN u.create_at ~ '^\\d{4}-\\d\\d-\\d\\d' THEN left(u.create_at, 10) END AS joined,
           substring(u.create_at from '^\\d{4}-\\d\\d-\\d\\d[ T](\\d\\d:\\d\\d)') AS joined_hhmm,
           prov.providers, to_char(act.last_day, 'YYYY-MM-DD') AS last_day, act.d14,
           live.tier_code AS sub_tier, to_char(live.e, 'YYYY-MM-DD') AS sub_end,
           CASE WHEN m.plan_code = 'MEMBER' AND m.expire_at ~ '^\\d{4}-\\d\\d-\\d\\d' THEN left(m.expire_at, 10) END AS legacy_end,
           to_char(past.e, 'YYYY-MM-DD') AS past_end, pay.paid, pay.tried, ${srcCols}
      FROM "user" u
      LEFT JOIN act ON act.uid = u.user_id LEFT JOIN live ON live.user_id = u.user_id LEFT JOIN past ON past.user_id = u.user_id
      LEFT JOIN prov ON prov.user_id = u.user_id LEFT JOIN pay ON pay.user_id = u.user_id
      LEFT JOIN member_payment m ON m.user_id = u.user_id ${srcJoin}
     WHERE btrim(u.create_at) <> ''
       AND NOT EXISTS (SELECT 1 FROM bazi_account_deletion x WHERE x.anon_id = u.user_id AND x.status = 'purged')
     ORDER BY u.create_at DESC, u.user_id`);
  return rowsOf<CustomerSqlRow>(r);
}

const SOCIAL: Record<string, string> = { line: "LINE", google: "Google", facebook: "Facebook", twitter: "X", apple: "Apple" };
const WHERE_TH: Record<string, string> = { facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", line: "LINE", google: "Google", youtube: "YouTube" };
const HOW_TH: Record<string, string> = { ads: "โฆษณา", post: "โพสต์", bio: "bio", message: "ข้อความ", web_push: "แจ้งเตือน" };

/** ป้าย utm → คำบนจอ. ค่ามาจากลิงก์ที่ใครก็พิมพ์ได้ จึงตัดความยาว; ไม่มีป้าย = โดเมนที่ส่งมา; ไม่มีทั้งคู่ = null */
export function sourceTh(r: Pick<CustomerSqlRow, "source" | "medium" | "campaign" | "referrer">): string | null {
  const cut = (s: string) => (s.length > 24 ? `${s.slice(0, 23)}…` : s);
  if (r.source) {
    const how = r.medium ? ` · ${HOW_TH[r.medium] ?? cut(r.medium)}` : "";
    return `${WHERE_TH[r.source] ?? cut(r.source)}${how}${r.campaign ? ` · ${cut(r.campaign)}` : ""}`;
  }
  return r.referrer ? cut(r.referrer) : null;
}

/** กลุ่มเดียวต่อคน ไล่จากเรื่องที่ต้องทำก่อน */
export function groupOf(c: Pick<Customer, "joined" | "lastUsed" | "used14" | "tier" | "end">, pay: { paid: boolean; tried: string | null }, today: string): Group {
  if (c.tier && c.end && c.end <= addDays(today, ENDING_DAYS)) return "ending";
  if (!c.tier && (c.used14 >= WARM_USE_DAYS || (!pay.paid && pay.tried !== null && pay.tried > addDays(today, -30)))) return "warm";
  if (c.joined && c.joined > addDays(today, -NEW_DAYS)) return "new";
  return c.lastUsed && c.lastUsed >= addDays(today, -GONE_DAYS) ? "regular" : "gone";
}

export function shapeCustomers(rows: CustomerSqlRow[], today: string, extras: { opens: boolean; source: boolean }): CustomerData {
  const counts: Record<GroupFilter, number> = { all: rows.length, today: 0, warm: 0, ending: 0, new: 0, regular: 0, gone: 0 };
  const out = rows.map((r): Customer => {
    const legacy = r.legacy_end && r.legacy_end >= today ? r.legacy_end : null;
    const tier = r.sub_tier === "PLUS" ? "Plus" : r.sub_tier === "PRO" || legacy ? "Pro" : null;
    const past = [r.past_end, r.legacy_end].filter((d): d is string => !!d && d < today).sort().at(-1) ?? null;
    const c = {
      name: payerName(r.name),
      joined: r.joined,
      joinedAt: r.joined_hhmm,
      socials: (r.providers ?? "").split(",").filter(Boolean).map((p) => SOCIAL[p] ?? p),
      lastUsed: r.last_day,
      used14: Number(r.d14 ?? 0),
      tier: tier as Customer["tier"],
      end: r.sub_end ?? legacy ?? past,
      from: sourceTh(r),
    };
    const group = groupOf(c, { paid: r.paid === true, tried: r.tried }, today);
    counts[group]++;
    if (c.joined === today) counts.today++;
    return { ...c, group };
  });
  return { rows: out, counts, hasOpens: extras.opens, hasSource: extras.source };
}

export async function readCustomers(q: (name: string) => Exec, today: string): Promise<CustomerData> {
  const extras = await queryExtras(q("customer_extras"));
  return shapeCustomers(await queryCustomers(q("customers"), today, extras), today, extras);
}

export type CustomerView = { g: GroupFilter; q: string; sort: Sort; page: number };

const one = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] : v) ?? "";
export function parseView(p: Record<string, string | string[] | undefined>): CustomerView {
  const g = GROUPS.find((x) => x.key === one(p.g))?.key ?? "all";
  const sort = SORTS.find((x) => x.key === one(p.sort))?.key ?? (g === "ending" ? "end" : "new");
  const page = Number(one(p.p));
  return { g, q: one(p.q).trim().slice(0, 40), sort, page: Number.isInteger(page) && page > 0 ? page : 1 };
}

/** กรอง → เรียง → ตัดหน้า จากชุดที่เก็บไว้แล้ว ไม่ถามฐานใหม่ */
export function pickCustomers(all: Customer[], v: CustomerView, today: string): { rows: Customer[]; total: number; page: number; pages: number } {
  const needle = v.q.toLowerCase();
  const hit = all.filter((c) => (v.g === "all" || (v.g === "today" ? c.joined === today : c.group === v.g)) && (!needle || c.name.toLowerCase().includes(needle)));
  const desc = (a: string | null, b: string | null) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? 1 : -1);
  if (v.sort === "used") hit.sort((a, b) => desc(a.lastUsed, b.lastUsed));
  // คนที่แพ็กเกจยังไม่หมดก่อน (ใกล้หมดสุดอยู่บน) แล้วคนที่หมดแล้ว แล้วคนที่ไม่เคยมี
  if (v.sort === "end") hit.sort((a, b) => Number(!a.tier) - Number(!b.tier) || (a.tier ? -desc(a.end, b.end) : desc(a.end, b.end)));
  const pages = Math.max(1, Math.ceil(hit.length / PAGE_SIZE));
  const page = Math.min(v.page, pages);
  return { rows: hit.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: hit.length, page, pages };
}
