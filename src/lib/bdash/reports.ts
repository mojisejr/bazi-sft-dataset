// bdash รายงานเพื่อน (mumate-home-v3-001 slice 35, plan 2.12, แบบ A ที่เจ้าของเลือก 2026-12-15): อ่านอย่างเดียวจาก
// friend_report ที่แอปเขียนเมื่อสมาชิกกด "รายงานพฤติกรรม" (mootech-fe lib/v2/friend-privacy.ts) และ friend_block.
// ผู้อ่านคือเจ้าของกับทีมที่เปิด bdash ได้ (D10). คนที่ถูกรายงานไม่รู้ตัว และหน้านี้ไม่เปลี่ยนเรื่องนั้น.
// ชื่อเท่านั้น (ผ่าน payerName) — user id ไม่ออกจาก query. แอปไม่ให้เลือกเหตุผล หน้าจึงไม่มีคอลัมน์เหตุผล.
import { sql } from "drizzle-orm";

import { bkkStart, rowsOf, type Exec } from "./compute";
import type { BdashRange } from "./range";
import { addDays } from "./shape";
import { payerName } from "./view";

/** รายการแสดงได้มากสุดเท่านี้ (ใหม่สุดก่อน) — เกินแล้วหน้าบอกว่าตัด ตัวเลขบนสุดยังนับครบ */
export const REPORTS_MAX = 200;
/** ถูกรายงานกี่ครั้งในช่วงที่เลือกจึงนับเป็น "ถูกรายงานซ้ำ" */
export const REPEAT_FROM = 2;

export type ReportTotalsRow = { reports: unknown; people: unknown; repeat: unknown };
export type ReportSqlRow = {
  day: string;
  hhmm: string;
  reporter: string | null;
  reported: string | null;
  times: unknown;
  blocked: boolean | null;
};

export type ReportRow = { day: string; hhmm: string; reporter: string; reported: string; times: number; blocked: boolean };
export type ReportCard = { reports: number; people: number; repeat: number; rows: ReportRow[]; capped: boolean };

const n = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v));
const NAME = (alias: string) => sql.raw(`coalesce(nullif(btrim(${alias}.name), ''), nullif(btrim(${alias}.account_name), ''))`);
const inRange = (range: Pick<BdashRange, "from" | "to">) =>
  sql`created_at >= ${bkkStart(range.from)} AND created_at < ${bkkStart(addDays(range.to, 1))}`;

export async function queryReportTotals(db: Exec, range: BdashRange): Promise<ReportTotalsRow> {
  const r = await db.execute(sql`
    WITH per AS (SELECT reported_member_id, count(*) AS times FROM friend_report WHERE ${inRange(range)} GROUP BY 1)
    SELECT coalesce(sum(times), 0) AS reports, count(*) AS people, count(*) FILTER (WHERE times >= ${REPEAT_FROM}) AS repeat FROM per`);
  return rowsOf<ReportTotalsRow>(r)[0] ?? { reports: 0, people: 0, repeat: 0 };
}

/** ใหม่สุดก่อน · times = คนนั้นถูกรายงานกี่ครั้งในช่วงนี้ · blocked = ตอนนี้คนรายงานบล็อกคนนั้นอยู่ไหม */
export async function queryReports(db: Exec, range: BdashRange, limit = REPORTS_MAX + 1): Promise<ReportSqlRow[]> {
  const r = await db.execute(sql`
    WITH w AS (SELECT reporter_id, reported_member_id, created_at FROM friend_report WHERE ${inRange(range)}),
         per AS (SELECT reported_member_id, count(*) AS times FROM w GROUP BY 1)
    SELECT to_char(w.created_at AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD') AS day,
           to_char(w.created_at AT TIME ZONE 'Asia/Bangkok', 'HH24:MI') AS hhmm,
           ${NAME("a")} AS reporter, ${NAME("b")} AS reported, per.times,
           EXISTS (SELECT 1 FROM friend_block k WHERE k.user_id = w.reporter_id AND k.member_id = w.reported_member_id) AS blocked
      FROM w JOIN per ON per.reported_member_id = w.reported_member_id
      LEFT JOIN "user" a ON a.user_id = w.reporter_id
      LEFT JOIN "user" b ON b.user_id = w.reported_member_id
     ORDER BY w.created_at DESC
     LIMIT ${limit}`);
  return rowsOf<ReportSqlRow>(r);
}

/** แถวจาก SQL → การ์ด. ชื่อผ่าน payerName ที่นี่ (อีเมล/เบอร์ไม่แสดง) ชื่อดิบจึงไม่ไปถึงหน้า */
export function shapeReportCard(totals: ReportTotalsRow, rows: ReportSqlRow[], max = REPORTS_MAX): ReportCard {
  return {
    reports: n(totals.reports),
    people: n(totals.people),
    repeat: n(totals.repeat),
    capped: rows.length > max,
    rows: rows.slice(0, max).map((r) => ({
      day: r.day,
      hhmm: r.hhmm,
      reporter: payerName(r.reporter),
      reported: payerName(r.reported),
      times: n(r.times),
      blocked: r.blocked === true,
    })),
  };
}

export async function readReports(q: (name: string) => Exec, range: BdashRange): Promise<ReportCard> {
  const totals = await queryReportTotals(q("report_totals"), range);
  const rows = await queryReports(q("reports"), range);
  return shapeReportCard(totals, rows);
}
