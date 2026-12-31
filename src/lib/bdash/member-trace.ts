// ที่มาของสมาชิกและวันที่เปิดแอป (ตารางของ mootech-fe, migration 0050) — ลบพร้อมบัญชีที่พักลบครบกำหนด.
// ฐานที่ยังไม่มีตาราง (เครื่องนักพัฒนา, ฐานทดสอบ) ข้ามไป เพื่อไม่ให้การล้างบัญชีส่วนอื่นล้ม.
import { sql } from "drizzle-orm";

import { rowsOf, type Exec } from "./compute";

export async function purgeMemberTrace(db: Exec, userId: string): Promise<void> {
  for (const table of ["member_first_source", "member_app_open"] as const) {
    const there = rowsOf<{ ok: boolean }>(await db.execute(sql`SELECT to_regclass(${table}) IS NOT NULL AS ok`))[0]?.ok;
    if (there) await db.execute(sql`DELETE FROM ${sql.identifier(table)} WHERE user_id = ${userId}`);
  }
}
