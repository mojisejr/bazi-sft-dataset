// เครื่องมืออ่านของช่องถาม (CIEL mumate-bdash-ask-001 slice 1): รายการตายตัว 18 ตัว อ่านอย่างเดียว.
// ทุก query วิ่งใน transaction อ่านอย่างเดียวของ bdash (statement timeout ~3 วินาที เก็บผล 10 นาที).
// ห้ามส่งชื่อ id ข้อความที่สมาชิกพิมพ์ หรือตัวกรองที่แคบลงถึงคนเดียว — tests/bdash-ask-tools-pg.test.ts จับ.
import { sql, type SQL } from "drizzle-orm";

import { QI_SPEND_BY_CODE } from "@/lib/bazi/qi/catalog";
import { freeLimitOf, qiCostOf } from "@/lib/bazi/qi/quota";
import { activity, bkkDay, bkkStart, rowsOf } from "@/lib/bdash/compute";
import { cached, loadChat, loadEbook, loadFeatures, loadMoney, loadOverview, loadReports, loadStay, type Runner } from "@/lib/bdash/live";
import { MAX_DAYS, parseRange, type BdashRange } from "@/lib/bdash/range";
import { addDays } from "@/lib/bdash/shape";
import { failureTh, kpis, METHOD_TH, packageTh, thDateYy } from "@/lib/bdash/view";

import { Sheet, slug, type Reading } from "./figures";
import { GUIDE } from "./guide";

/** วันที่แอปเปิดให้ใช้ — วันก่อนหน้านี้จะนับเป็นศูนย์และดึงค่าเฉลี่ยลง */
export const APP_OPENED = "2026-09-14";
/** กลุ่มที่เล็กกว่านี้ไม่บอกจำนวน */
const SMALLEST_GROUP = 5;

/** หน้าของเราเองที่เปิดสาธารณะ — รายการตายตัว Claude ใส่ที่อยู่เองไม่ได้ */
export const PUBLIC_PAGES = [
  { key: "home", label: "หน้าแรกของแอป", url: "https://bazichart.mumate.co/v2" },
  { key: "packages", label: "หน้าแพ็กเกจ", url: "https://bazichart.mumate.co/v2/shop" },
] as const;

export type ToolContext = { today: string; run?: Runner; fetch?: typeof fetch };
type Row = Record<string, unknown>;
type Ctx = ToolContext & { read: <T = Row>(name: string, query: SQL) => Promise<T[]> };
type Tool = { about: string; page?: string; run: (range: BdashRange, ctx: Ctx) => Promise<Sheet> };

const n = (v: unknown): number => (v === null || v === undefined ? 0 : Number(v));
const inRange = (col: SQL, r: BdashRange): SQL => sql`${col} >= ${bkkStart(r.from)} AND ${col} < ${bkkStart(addDays(r.to, 1))}`;
const PAID = sql`status = 'APPROVED'`;
const pack = (code: unknown, description?: unknown): string => packageTh(String(code), description ? String(description) : null);
const groupSize = (v: unknown): number | string => (n(v) < SMALLEST_GROUP ? `น้อยกว่า ${SMALLEST_GROUP}` : n(v));

// ── ยอดรายวัน ──

const WEEKDAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์"];
const weekdayOf = (day: string): number => new Date(`${day}T00:00:00Z`).getUTCDay();
const isWeekend = (day: string): boolean => [0, 6].includes(weekdayOf(day));
type DayRow = { d: string } & Row;
type Metric = { column: string; key: string; label: string; unit: string };

export function dailySheet(all: DayRow[], range: BdashRange, today: string, metrics: Metric[]): Sheet {
  const sheet = new Sheet();
  const rows = all.filter((x) => x.d >= APP_OPENED);
  const done = rows.filter((x) => x.d < today); // วันนี้ยังไม่จบ จึงไม่เข้าค่าเฉลี่ย

  for (const { column, key, label, unit } of metrics) {
    const value = (x: DayRow) => n(x[column]);
    const average = (name: string, words: string, days: DayRow[]) => {
      if (days.length) sheet.add(`${key}_${name}`, `${label}เฉลี่ยต่อวัน ${words} (${days.length} วัน)`, days.reduce((a, x) => a + value(x), 0) / days.length, `${unit}/วัน`);
    };
    average("avg", "ทุกวันในช่วง", done);
    average("weekday", "จันทร์ถึงศุกร์", done.filter((x) => !isWeekend(x.d)));
    average("weekend", "เสาร์อาทิตย์", done.filter((x) => isWeekend(x.d)));
    if (done.length >= 14) WEEKDAYS.forEach((w, i) => average(`dow${i}`, `วัน${w}`, done.filter((x) => weekdayOf(x.d) === i)));
    if (done.length >= 28) {
      average("dom25", "วันที่ 25", done.filter((x) => x.d.endsWith("-25")));
      average("dom1", "วันที่ 1", done.filter((x) => x.d.endsWith("-01")));
      average("payday", "วันที่ 25 และวันที่ 1 รวมกัน", done.filter((x) => /-(25|01)$/.test(x.d)));
      average("notpayday", "วันอื่นที่ไม่ใช่วันที่ 25 และวันที่ 1", done.filter((x) => !/-(25|01)$/.test(x.d)));
    }

    if (done.length > 1) {
      const values = done.map(value);
      const daysAt = (v: number) => {
        const days = done.filter((x) => value(x) === v);
        return days.length > 3 ? `${days.length} วันเท่ากัน` : days.map((x) => thDateYy(x.d)).join(", ");
      };
      const best = Math.max(...values);
      const worst = Math.min(...values);
      sheet
        .add(`${key}_best`, `${label}รายวันสูงสุด`, best, unit)
        .add(`${key}_best_day`, `วันที่${label}สูงสุด`, daysAt(best))
        .add(`${key}_worst`, `${label}รายวันต่ำสุด`, worst, unit)
        .add(`${key}_worst_day`, `วันที่${label}ต่ำสุด`, daysAt(worst))
        .add(`${key}_zero_days`, `จำนวนวันที่${label}เป็นศูนย์`, values.filter((v) => v === 0).length, "วัน");
    }
    if (range.days <= 31) {
      for (const x of rows) sheet.add(`${key}_${x.d}`, `${label} วัน${WEEKDAYS[weekdayOf(x.d)]} ${thDateYy(x.d)}${x.d === today ? " (ยังไม่จบวัน)" : ""}`, value(x), unit);
    }
  }
  return sheet.note("ค่าเฉลี่ย วันสูงสุดและวันต่ำสุดไม่รวมวันนี้ เพราะยังไม่จบวัน");
}

const eachDay = (r: BdashRange): SQL => sql`generate_series(${r.from}::date::timestamp, ${r.to}::date::timestamp, '1 day')`;

// ── เครื่องมือ ──

const TOOLS: Record<string, Tool> = {
  overview: {
    page: "/bdash",
    about: "ภาพรวม: คนใช้งาน การจ่าย ค่า AI ของช่วงที่เลือก",
    run: async (r, { run }) => {
      const { value: v } = await loadOverview(r, { run });
      return new Sheet()
        .add("active", "คนที่ใช้งาน (มีการกระทำที่ระบบบันทึก)", v.ai.activeMembers, "คน")
        .add("ai_thb", "ค่า AI", v.ai.totalThb, "บาท")
        .add("pay_ok", "รายการจ่ายสำเร็จ", v.payments.reduce((a, p) => a + p.approved, 0), "รายการ")
        .add("pay_all", "รายการกดจ่ายทั้งหมด", v.payments.reduce((a, p) => a + p.created, 0), "รายการ");
    },
  },

  stay: {
    page: "/bdash/stay",
    about: "คนกลับมาใช้ไหม และจ่ายภายใน 35 วันไหม แยกตามสัปดาห์ที่สมัคร",
    run: async (r, { run }) => {
      const { cohorts } = (await loadStay(r, { run })).value;
      const sheet = new Sheet();
      const withD7 = cohorts.filter((w) => w.d7 !== null && w.signups > 0);
      const latest = kpis({ cohorts, payments: [], ai: { totalThb: 0, activeMembers: 0 } });
      if (latest.d7Latest !== null && latest.d7Week) {
        sheet.add("d7_latest_pct", `กลับมาสัปดาห์ที่สอง ของกลุ่มล่าสุดที่วัดได้ (สมัครสัปดาห์ที่เริ่ม ${thDateYy(latest.d7Week)})`, latest.d7Latest * 100, "%");
        const before = withD7.at(-2);
        if (before) sheet.add("d7_before_pct", `กลับมาสัปดาห์ที่สอง ของกลุ่มก่อนหน้านั้น (สมัครสัปดาห์ที่เริ่ม ${thDateYy(before.week)})`, ((before.d7 ?? 0) / before.signups) * 100, "%");
        sheet.note("หน้าภาพรวมแสดง d7_latest_pct ให้ตอบตัวนี้ก่อน แล้วค่อยบอกตัวรวมทุกกลุ่ม");
      }
      for (const [key, label] of [["d1", "กลับมาวันถัดไป (รวมทุกกลุ่มตั้งแต่เปิดแอป)"], ["d7", "กลับมาสัปดาห์ที่สอง (รวมทุกกลุ่มตั้งแต่เปิดแอป)"], ["d30", "กลับมาหลังหนึ่งเดือน (รวมทุกกลุ่มตั้งแต่เปิดแอป)"]] as const) {
        const measured = cohorts.filter((w) => w[key] !== null);
        const back = measured.reduce((a, w) => a + (w[key] ?? 0), 0);
        const base = measured.reduce((a, w) => a + w.signups, 0);
        sheet
          .add(`${key}_people`, label, back, "คน")
          .add(`${key}_base`, `จำนวนคนสมัครที่ครบเวลาวัด (${label})`, base, "คน")
          .add(`${key}_pct`, `สัดส่วน${label}`, base ? (back / base) * 100 : null, "%");
      }
      const done = cohorts.filter((w) => w.paid35Complete);
      const paid = done.reduce((a, w) => a + w.paid35, 0);
      const base = done.reduce((a, w) => a + w.signups, 0);
      sheet
        .add("paid35_pct", "สมัครแล้วจ่ายภายใน 35 วัน (เฉพาะกลุ่มที่ครบเวลา)", base ? (paid / base) * 100 : null, "%")
        .add("paid35_people", "คนที่จ่ายภายใน 35 วัน (กลุ่มที่ครบเวลา)", paid, "คน");
      for (const w of cohorts.slice(-6)) sheet.add(`week_${w.week}_signups`, `สมัครสัปดาห์ที่เริ่ม ${thDateYy(w.week)}`, w.signups, "คน");
      return sheet.note(`นับทุกคนที่สมัครตั้งแต่ ${thDateYy(APP_OPENED)} ถึงวันสุดท้ายของช่วง ไม่ใช่เฉพาะช่วงที่เลือก`);
    },
  },

  money: {
    page: "/bdash/money",
    about: "กดจ่าย สำเร็จ ไม่สำเร็จเพราะอะไร จำนวนคนจ่ายและคนซื้อซ้ำ",
    run: async (r, { run }) => {
      const { payments, payerSummary: s } = (await loadMoney(r, { run })).value; // payers มีชื่อ ห้ามแตะ
      const sheet = new Sheet();
      for (const p of payments) {
        const key = slug(p.method);
        const by = METHOD_TH[p.method] ?? p.method;
        sheet
          .add(`${key}_created`, `กดจ่ายผ่าน ${by}`, p.created, "รายการ")
          .add(`${key}_ok`, `สำเร็จผ่าน ${by}`, p.approved, "รายการ")
          .add(`${key}_rejected`, `ถูกปฏิเสธ ${by}`, p.rejected, "รายการ")
          .add(`${key}_expired`, `หมดเวลาก่อนจ่าย ${by}`, p.expired, "รายการ")
          .add(`${key}_waiting`, `รอผล ${by}`, p.waiting, "รายการ")
          .add(`${key}_top_reason`, `เหตุที่พบบ่อยสุด ${by}`, failureTh(p.topFailure));
      }
      return sheet
        .add("payers", "คนจ่าย", s.payers, "คน")
        .add("payments", "ครั้งที่จ่ายสำเร็จ", s.payments, "ครั้ง")
        .add("again", "คนที่ซื้อซ้ำ", s.again, "คน")
        .add("once", "คนที่ซื้อครั้งเดียว", s.once, "คน")
        .add("gap_days", "เว้นเฉลี่ยก่อนซื้อซ้ำ", s.avgGapDays, "วัน");
    },
  },

  features: {
    page: "/bdash/features",
    about: "ฟีเจอร์ไหนใช้มากน้อย ค่า AI แต่ละอัน และ QI เข้าออก/คงค้าง",
    run: async (r, { run, read }) => {
      const { value: v } = await loadFeatures(r, { run });
      const sheet = new Sheet();
      for (const x of v.card.rows) {
        const key = slug(x.feature);
        if (!x.backoffice) sheet.add(`${key}_people`, `คนใช้ ${x.feature}`, x.people, "คน").add(`${key}_uses`, `ครั้งที่ใช้ ${x.feature}`, x.uses, "ครั้ง");
        sheet.add(`${key}_thb`, `ค่า AI ${x.feature}`, x.thb, "บาท");
      }
      const qi = (k: "buy" | "missions" | "daily" | "referral" | "other" | "spend") => v.qiDays.reduce((a, d) => a + d[k], 0);
      const [wallet] = await read("qi_left", sql`SELECT coalesce(sum(qi), 0) AS total FROM bazi_wallet WHERE qi > 0`);
      return sheet
        .add("ai_total", "ค่า AI รวม", v.card.totalThb, "บาท")
        .add("active", "คนที่ใช้งาน", v.activeMembers, "คน")
        .add("qi_bought", "QI ที่ถูกซื้อ", qi("buy"), "QI")
        .add("qi_spent", "QI ที่ถูกใช้", qi("spend"), "QI")
        .add("qi_free", "QI ที่ได้ฟรี", qi("missions") + qi("daily") + qi("referral") + qi("other"), "QI")
        .add("qi_holders", "คนที่มี QI เหลือตอนนี้", v.qiBalance.holders, "คน")
        .add("qi_median", "QI คงเหลือค่ากลางต่อคนตอนนี้", v.qiBalance.median, "QI")
        .add("qi_left", "QI คงค้างรวมทั้งระบบตอนนี้", n(wallet?.total), "QI");
    },
  },

  chat_topics: {
    page: "/bdash/chat",
    about: "คนถามแชตกี่ครั้ง กี่คน เรื่องอะไร (เป็นหัวข้อ ไม่มีข้อความ)",
    run: async (r, { run }) => {
      const { topics } = (await loadChat(r, { topic: null, q: null }, { run })).value; // questions มีข้อความสมาชิก ห้ามแตะ
      const sheet = new Sheet().add("questions", "คำถามในแชต", topics.questions, "คำถาม").add("people", "คนที่ถาม", topics.people, "คน");
      for (const x of topics.rows.slice(0, 10)) sheet.add(slug(x.topic), `คำถามเรื่อง ${x.label}`, x.questions, "คำถาม");
      return sheet;
    },
  },

  ebook: {
    page: "/bdash/ebook",
    about: "E-Book ขายผ่านบอท: ยอด คนหลุดตรงไหน",
    run: async (r, { run }) => {
      const { value: v } = await loadEbook(r, { run });
      const sheet = new Sheet()
        .add("sold", "E-Book ที่ขายได้", v.sold, "เล่ม")
        .add("baht", "เงินจาก E-Book", v.baht, "บาท")
        .add("buyers", "คนกดซื้อ E-Book", v.buyers, "คน")
        .add("slip", "คนส่งสลิป", v.slipPeople, "คน");
      for (const s of v.funnel) sheet.add(`step_${s.key}`, `ขั้น ${s.label}`, s.people, "คน");
      sheet.add("worst", "ขั้นที่คนหลุดมากสุด", v.funnel.find((s) => s.worst)?.label ?? null);
      for (const c of v.reasons) sheet.add(`reason_${slug(c.label)}`, `เหตุผลที่ไม่ซื้อ: ${c.label}`, c.people, "คน");
      return sheet;
    },
  },

  friend_reports: {
    page: "/bdash/reports",
    about: "จำนวนรายงานเพื่อน (ไม่มีชื่อ)",
    run: async (r, { run }) => {
      const { value: v } = await loadReports(r, { run });
      return new Sheet().add("reports", "รายงานเพื่อน", v.reports, "ครั้ง").add("people", "คนที่ถูกรายงาน", v.people, "คน").add("repeat", "คนที่ถูกรายงานซ้ำ", v.repeat, "คน");
    },
  },

  system_check: {
    about: "ตอนนี้หน้าเว็บเปิดได้ไหม และจ่ายเงินสำเร็จล่าสุดเมื่อไร",
    run: async (_r, ctx) => {
      const sheet = new Sheet();
      await Promise.all(PUBLIC_PAGES.map(async (p) => sheet.add(p.key, p.label, await opens(p.url, ctx.fetch ?? fetch))));
      const [last] = await ctx.read("last_paid", sql`SELECT to_char(max(created_at) AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD') AS day, to_char(max(created_at) AT TIME ZONE 'Asia/Bangkok', 'HH24:MI') AS time FROM v2_payment WHERE ${PAID}`);
      return sheet
        .add("last_paid", "จ่ายสำเร็จล่าสุด", last?.day ? `${thDateYy(String(last.day))} เวลา ${last.time} น.` : null)
        .note("เป็นการเช็กตอนนี้เท่านั้น ไม่มีประวัติว่าเคยล่มเมื่อไร และไม่รู้ว่าล็อกอินมีปัญหารายคนไหม")
        .note("เวลาจ่ายสำเร็จล่าสุดอาจช้าได้ 10 นาที");
    },
  },

  daily_money: {
    page: "/bdash/money",
    about: "ยอดรายวันเรื่องเงิน: เงินเข้า ครั้งที่จ่าย คนซื้อ QI วันสูงสุด/ต่ำสุด เฉลี่ยตามวันในสัปดาห์และวันที่ของเดือน (แยกทุกวันเมื่อช่วงไม่เกิน 31 วัน)",
    run: async (r, { read, today }) => {
      const rows = await read<DayRow>(
        "daily_money",
        sql`SELECT to_char(d, 'YYYY-MM-DD') AS d, coalesce(sum(p.amount_satang), 0) / 100.0 AS baht, count(p.id) AS paid,
              count(DISTINCT p.user_id) FILTER (WHERE p.tier_code = 'QI') AS qi
            FROM ${eachDay(r)} d
            LEFT JOIN v2_payment p ON p.status = 'APPROVED' AND ${inRange(sql`p.created_at`, r)} AND ${bkkDay(sql`p.created_at`)} = d::date
            GROUP BY 1 ORDER BY 1`,
      );
      return dailySheet(rows, r, today, [
        { column: "baht", key: "baht", label: "เงินเข้าในแอป", unit: "บาท" },
        { column: "paid", key: "paid", label: "จ่ายสำเร็จ", unit: "ครั้ง" },
        { column: "qi", key: "qi_buyers", label: "คนซื้อ QI", unit: "คน" },
      ]);
    },
  },

  daily_people: {
    page: "/bdash",
    about: "ยอดรายวันเรื่องคน: สมัครใหม่ คนใช้งาน คำถามแชต คนใช้ปฏิทิน วันสูงสุด/ต่ำสุด เฉลี่ยตามวันในสัปดาห์และวันที่ของเดือน",
    run: async (r, { read, today }) => {
      const rows = await read<DayRow>(
        "daily_people",
        sql`WITH g AS (SELECT d::date AS d FROM ${eachDay(r)} d),
              a AS (SELECT d, count(DISTINCT uid) AS n FROM (${activity(r.from, addDays(r.to, 1))}) x GROUP BY 1),
              s AS (SELECT left(create_at, 10) AS d, count(*) AS n FROM "user" WHERE left(create_at, 10) BETWEEN ${r.from} AND ${r.to} GROUP BY 1),
              c AS (SELECT ${bkkDay(sql`created_at`)} AS d, count(*) AS n FROM mate_ai_chat_meta WHERE ${inRange(sql`created_at`, r)} GROUP BY 1),
              k AS (SELECT ${bkkDay(sql`created_at`)} AS d, count(DISTINCT anon_id) AS n FROM almanac_usage WHERE ${inRange(sql`created_at`, r)} GROUP BY 1)
            SELECT to_char(g.d, 'YYYY-MM-DD') AS d, coalesce(s.n, 0) AS signups, coalesce(a.n, 0) AS active, coalesce(c.n, 0) AS chat, coalesce(k.n, 0) AS calendar
            FROM g LEFT JOIN a USING (d) LEFT JOIN c USING (d) LEFT JOIN k USING (d) LEFT JOIN s ON s.d = g.d::text ORDER BY 1`,
      );
      return dailySheet(rows, r, today, [
        { column: "signups", key: "signups", label: "สมัครใหม่", unit: "คน" },
        { column: "active", key: "active", label: "คนใช้งาน", unit: "คน" },
        { column: "chat", key: "chat", label: "คำถามแชต", unit: "คำถาม" },
        { column: "calendar", key: "calendar", label: "คนใช้ปฏิทิน", unit: "คน" },
      ]);
    },
  },

  growth: {
    page: "/bdash",
    about: "คนสมัครใหม่ ช่วงเวลาที่สมัคร สมาชิกสะสม คนใช้งานในช่วง",
    run: async (r, { read }) => {
      const joined = sql`CASE WHEN create_at ~ '^\\d{4}-\\d\\d-\\d\\d' THEN create_at::timestamp END`; // ข้อความเวลาไทย
      const [members] = await read(
        "growth_members",
        sql`WITH u AS (SELECT ${joined} AS t FROM "user")
            SELECT count(*) FILTER (WHERE t::date BETWEEN ${r.from}::date AND ${r.to}::date) AS signups, count(*) FILTER (WHERE t::date <= ${r.to}::date) AS total FROM u`,
      );
      const [active] = await read("growth_active", sql`SELECT count(DISTINCT uid) AS people FROM (${activity(r.from, addDays(r.to, 1))}) x`);
      const hours = await read(
        "growth_hours",
        sql`SELECT b, count(*) AS c FROM (SELECT (extract(hour FROM t)::int / 3) * 3 AS b, t::date AS d FROM (SELECT ${joined} AS t FROM "user") u) x
            WHERE d BETWEEN ${r.from}::date AND ${r.to}::date GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 3`,
      );
      const sheet = new Sheet()
        .add("signups", "สมัครใหม่", n(members?.signups), "คน")
        .add("total", `สมาชิกสะสมถึง ${thDateYy(r.to)}`, n(members?.total), "คน")
        .add("active", "คนที่ใช้งานในช่วงนี้", n(active?.people), "คน");
      const clock = (h: number) => `${String(h).padStart(2, "0")}:00`;
      hours.forEach((x, i) => sheet.add(`peak${i + 1}`, `ช่วงเวลาที่คนสมัครมากอันดับ ${i + 1}`, `${clock(n(x.b))}–${clock(n(x.b) + 3)} น.`));
      return sheet.note("คนใช้งาน = มีการกระทำที่ระบบบันทึก การเปิดแอปเฉยๆ ไม่ถูกนับ").note("สะสมรวมบัญชีที่ยังอยู่ในระบบเท่านั้น");
    },
  },

  members_now: {
    about: "ตอนนี้มีสมาชิก Plus/Pro กี่คน และใกล้หมดอายุกี่คน (ไม่ขึ้นกับช่วงที่เลือก)",
    run: async (_r, { read, today }) => {
      const nextMonth = addDays(`${today.slice(0, 7)}-28`, 4).slice(0, 7);
      const rows = await read(
        `members_now|${today}`,
        sql`SELECT m.package_code AS code, count(*) AS people, max(k.amount) AS price,
              count(*) FILTER (WHERE left(expire_at, 10)::date <= ${addDays(today, 30)}::date) AS soon,
              count(*) FILTER (WHERE left(expire_at, 7) = ${nextMonth}) AS next_month
            FROM member_payment m LEFT JOIN payment_package k USING (package_code)
            WHERE left(expire_at, 10)::date >= ${today}::date GROUP BY 1`,
      );
      const [value] = await read(
        `members_value|${today}`,
        sql`SELECT coalesce(sum(CASE WHEN p.expire = '1Y' THEN p.amount_satang / 12.0 ELSE p.amount_satang END), 0) / 100 AS month,
              coalesce(sum(p.amount_satang / 12.0) FILTER (WHERE p.expire = '1Y'), 0) / 100 AS yearly
            FROM member_payment m
            JOIN LATERAL (SELECT expire, amount_satang FROM v2_payment v WHERE v.user_id = m.user_id AND v.status = 'APPROVED' AND v.package_code = m.package_code
                          ORDER BY created_at DESC LIMIT 1) p ON true
            WHERE left(m.expire_at, 10)::date >= ${today}::date`,
      );
      const sheet = new Sheet();
      for (const x of rows) {
        const key = slug(String(x.code));
        sheet.add(`${key}_now`, `สมาชิก ${pack(x.code)} ตอนนี้`, n(x.people), "คน").add(`${key}_exp30`, `${pack(x.code)} หมดอายุใน 30 วันจากตอนนี้`, n(x.soon), "คน");
      }
      const sum = (f: (x: Row) => number) => rows.reduce((a, x) => a + f(x), 0);
      return sheet
        .add("paid_now", "สมาชิก Plus และ Pro รวมตอนนี้", sum((x) => n(x.people)), "คน")
        .add("exp30", "หมดอายุใน 30 วันจากตอนนี้ รวม", sum((x) => n(x.soon)), "คน")
        .add("exp_next_month", "คนที่หมดอายุเดือนหน้า", sum((x) => n(x.next_month)), "คน")
        .add("exp_next_month_value", "มูลค่าถ้าทุกคนที่หมดอายุเดือนหน้าต่อแพ็กเดิมราคาเต็ม", sum((x) => n(x.next_month) * n(x.price)), "บาท")
        .add("monthly_value", "มูลค่าสมาชิกต่อเดือนตอนนี้ (ราคาที่จ่ายจริง รายปีหาร 12)", n(value?.month), "บาท/เดือน")
        .add("yearly_per_month", "เฉพาะรายปีตอนนี้: เงินที่จ่ายจริงหาร 12", n(value?.yearly), "บาท/เดือน")
        .note("แพ็กไม่ต่ออัตโนมัติ ตัวเลขต่ออายุจึงเป็นเพดาน ไม่ใช่การคาดการณ์")
        .note("จำนวนสมาชิกรวมคนที่ได้แพ็กฟรีจากทีม ส่วนมูลค่านับเฉพาะคนที่จ่ายเงิน")
        .note("ใช้แทน MRR ได้โดยประมาณ ไม่ใช่ตัวเลขทางบัญชี");
    },
  },

  sales: {
    page: "/bdash/money",
    about: "ยอดเงินแยกตามแพ็ก ส่วนลดที่ให้ไป เฉลี่ยต่อคนจ่าย รายปีเทียบรายเดือน จ่ายซ้ำวันเดียวกัน",
    run: async (r, { read }) => {
      const mine = inRange(sql`created_at`, r);
      const rows = await read(
        "sales_packages",
        sql`SELECT package_code AS code, (SELECT max(k.description) FROM payment_package k WHERE k.package_code = v2_payment.package_code) AS about, count(*) AS times, sum(amount_satang) / 100.0 AS baht, coalesce(sum(discount_satang), 0) / 100.0 AS discount
            FROM v2_payment WHERE ${PAID} AND ${mine} GROUP BY 1 ORDER BY 3 DESC`,
      );
      const [people] = await read(
        "sales_people",
        sql`SELECT count(DISTINCT user_id) AS payers,
              (SELECT count(*) FROM (SELECT 1 FROM v2_payment WHERE ${PAID} AND ${mine} GROUP BY user_id, package_code, ${bkkDay(sql`created_at`)} HAVING count(*) > 1) z) AS twice
            FROM v2_payment WHERE ${PAID} AND ${mine}`,
      );
      const sheet = new Sheet();
      for (const x of rows) {
        const key = slug(String(x.code));
        sheet.add(`${key}_count`, `ขาย ${pack(x.code, x.about)}`, n(x.times), "ครั้ง").add(`${key}_baht`, `เงินจาก ${pack(x.code, x.about)}`, n(x.baht), "บาท");
      }
      const sum = (f: (x: Row) => number, only: (code: string) => boolean = () => true) => rows.filter((x) => only(String(x.code))).reduce((a, x) => a + f(x), 0);
      const total = sum((x) => n(x.baht));
      return sheet
        .add("total", "เงินเข้ารวมในแอป", total, "บาท")
        .add("yearly", "ขายรายปีรวม", sum((x) => n(x.times), (c) => c.endsWith("YEARLY")), "ครั้ง")
        .add("monthly", "ขายรายเดือนรวม", sum((x) => n(x.times), (c) => c.endsWith("MONTHLY")), "ครั้ง")
        .add("qi_baht", "เงินจากขาย QI", sum((x) => n(x.baht), (c) => c.startsWith("QI_")), "บาท")
        .add("discount", "ส่วนลดที่ให้ไป", sum((x) => n(x.discount)), "บาท")
        .add("payers", "คนจ่าย", n(people?.payers), "คน")
        .add("per_payer", "จ่ายเฉลี่ยต่อคนจ่าย", n(people?.payers) ? total / n(people?.payers) : null, "บาท")
        .add("same_day_repeat", "กรณีคนเดียวจ่ายแพ็กเดิมสำเร็จเกินหนึ่งครั้งในวันเดียว", n(people?.twice), "กรณี")
        .note("ไม่รวม E-Book ที่ขายผ่านบอท")
        .note("ระบบไม่มีบันทึกการคืนเงิน และยังไม่หักค่าธรรมเนียม");
    },
  },

  promotions: {
    about: "โค้ดส่วนลด: เปิดถึงวันไหน ใช้กี่ครั้ง ลดไปกี่บาท และราคาแพ็กที่ขายอยู่",
    run: async (_r, { read }) => {
      const day = (col: SQL) => sql`to_char(${col} AT TIME ZONE 'Asia/Bangkok', 'YYYY-MM-DD')`;
      const all = await read(
        "promotion_codes",
        sql`SELECT d.code, d.kind, d.value, array_to_string(d.applies_to, ',') AS packs, ${day(sql`d.starts_at`)} AS starts, ${day(sql`d.ends_at`)} AS ends,
              (d.status = 'ACTIVE' AND (d.starts_at IS NULL OR d.starts_at <= now()) AND (d.ends_at IS NULL OR d.ends_at > now())) AS open,
              count(x.code_id) AS used, count(DISTINCT x.user_id) AS people, coalesce(sum(x.discount_satang), 0) / 100.0 AS baht
            FROM discount_code d LEFT JOIN discount_redemption x ON x.code_id = d.id
            GROUP BY d.id, d.code, d.kind, d.value, d.applies_to, d.starts_at, d.ends_at, d.status ORDER BY open DESC, d.starts_at DESC NULLS LAST LIMIT 60`,
      );
      const prices = await read("promotion_prices", sql`SELECT package_code AS code, description AS about, amount AS price FROM payment_package WHERE is_active`);
      const sheet = new Sheet();
      const about = new Map(prices.map((p) => [String(p.code), p.about]));
      const packsOf = (c: Row) => String(c.packs ?? "").split(",").filter(Boolean);
      const isOpen = (c: Row) => String(c.open) === "true";
      const codes = [...all.filter(isOpen), ...all.filter((c) => !isOpen(c)).slice(0, 5)];
      /** PERCENT = เปอร์เซ็นต์ · FIXED = สตางค์ (discount_code.value ใน mootech-fe 0008) */
      const worth = (c: Row) => (c.kind === "PERCENT" ? n(c.value) : n(c.value) / 100);
      sheet.add("open_count", "จำนวนโค้ดที่เปิดอยู่ตอนนี้", all.filter(isOpen).length, "โค้ด");
      for (const c of codes) {
        const key = slug(String(c.code));
        sheet
          .add(`${key}_name`, "ชื่อโค้ด", String(c.code))
          .add(`${key}_status`, `โค้ด ${c.code}`, isOpen(c) ? "เปิดอยู่" : "ไม่ได้เปิดอยู่ตอนนี้")
          .add(`${key}_value`, `ส่วนลด ${c.code}`, worth(c), c.kind === "PERCENT" ? "%" : "บาท")
          .add(`${key}_for`, `${c.code} ใช้กับ`, packsOf(c).map((code) => pack(code, about.get(code))).join(", ") || "ทุกแพ็ก")
          .add(`${key}_from`, `${c.code} เริ่ม`, c.starts ? thDateYy(String(c.starts)) : "ไม่กำหนดวันเริ่ม")
          .add(`${key}_until`, `${c.code} ถึง`, c.ends ? thDateYy(String(c.ends)) : "ไม่กำหนดวันจบ")
          .add(`${key}_used`, `ใช้ ${c.code} (ตั้งแต่เริ่ม)`, n(c.used), "ครั้ง")
          .add(`${key}_people`, `คนใช้ ${c.code}`, n(c.people), "คน")
          .add(`${key}_baht`, `ลดไปจาก ${c.code}`, n(c.baht), "บาท");
      }
      for (const p of prices) {
        const code = String(p.code);
        sheet.add(`price_${slug(code)}`, `ราคาเต็ม ${pack(code, p.about)}`, n(p.price), "บาท");
        for (const c of codes.filter((x) => isOpen(x) && packsOf(x).includes(code))) {
          const net = c.kind === "PERCENT" ? n(p.price) * (1 - worth(c) / 100) : Math.max(0, n(p.price) - worth(c));
          sheet.add(`net_${slug(code)}_${slug(String(c.code))}`, `ราคา ${pack(code, p.about)} หลังใช้ ${c.code}`, net, "บาท");
        }
      }
      return sheet.note("จำนวนที่ใช้นับตั้งแต่โค้ดเริ่ม ไม่ใช่เฉพาะช่วงที่เลือก").note("บางโค้ดให้เฉพาะสมาชิกบางกลุ่ม เครื่องมือนี้ไม่รู้ว่าใครเห็นโค้ดไหน");
    },
  },

  audience: {
    about: "ช่วงอายุและเพศของสมาชิก เป็นจำนวนรวม (กลุ่มเล็กกว่า 5 คนไม่บอก)",
    run: async (_r, { read, today }) => {
      const genders = await read("audience_gender", sql`SELECT CASE upper(gender) WHEN 'FEMALE' THEN 'FEMALE' WHEN 'MALE' THEN 'MALE' ELSE 'OTHER' END AS k, count(*) AS c FROM "user" GROUP BY 1`);
      const ages = await read(
        `audience_age|${today}`,
        sql`SELECT CASE WHEN y < 18 THEN 'ต่ำกว่า 18' WHEN y < 25 THEN '18–24' WHEN y < 35 THEN '25–34' WHEN y < 45 THEN '35–44' WHEN y < 55 THEN '45–54' ELSE '55 ขึ้นไป' END AS k, count(*) AS c
            FROM (SELECT extract(year FROM age(${today}::date, left(dob, 10)::date)) AS y FROM "user" WHERE dob ~ '^\\d{4}-\\d\\d-\\d\\d') x GROUP BY 1 ORDER BY 2 DESC, 1`,
      );
      const names: Record<string, string> = { FEMALE: "ผู้หญิง", MALE: "ผู้ชาย", OTHER: "ไม่ระบุเพศหรืออื่นๆ" };
      const sheet = new Sheet();
      for (const x of genders) sheet.add(`gender_${x.k}`, names[String(x.k)], groupSize(x.c), "คน");
      ages.forEach((x, i) => sheet.add(`age${i + 1}_range`, `ช่วงอายุอันดับ ${i + 1}`, `${x.k} ปี`).add(`age${i + 1}`, `จำนวนคนช่วงอายุอันดับ ${i + 1} (${x.k} ปี)`, groupSize(x.c), "คน"));
      return sheet.note("จากวันเกิดที่สมาชิกกรอกเอง");
    },
  },

  notifications: {
    about: "คนเปิดรับแจ้งเตือนกี่คน ส่งไปกี่ครั้ง",
    run: async (r, { read }) => {
      const [now] = await read("push_people", sql`SELECT (SELECT count(DISTINCT user_id) FROM push_subscription) AS subscribers, (SELECT count(*) FROM "user") AS members`);
      const sent = await read("push_sent", sql`SELECT kind, count(*) AS c FROM member_notification WHERE ${inRange(sql`created_at`, r)} GROUP BY 1`);
      const kinds: Record<string, string> = { good_day: "วันดี", caution_day: "วันควรระวัง", plan_expiry: "แพ็กใกล้หมด" };
      const sheet = new Sheet().add("subscribers", "คนที่เปิดรับแจ้งเตือนตอนนี้", n(now?.subscribers), "คน").add("members", "สมาชิกทั้งหมดตอนนี้", n(now?.members), "คน");
      for (const x of sent) sheet.add(`sent_${slug(String(x.kind))}`, `ส่งแจ้งเตือน${kinds[String(x.kind)] ?? ` ${x.kind}`}`, n(x.c), "ครั้ง");
      return sheet.note("ระบบไม่บันทึกว่าใครกดแจ้งเตือน จึงบอกไม่ได้ว่ามีคนกดกี่คน").note("คนที่ไม่ได้เปิดรับในเครื่องจะไม่ได้รับ");
    },
  },

  friends: {
    about: "จับคู่เพื่อน แชร์ดวงกับเพื่อน และชวนเพื่อนสมัคร",
    run: async (r, { read }) => {
      const matched = sql`left(create_at, 10) BETWEEN ${r.from} AND ${r.to}`;
      const [x] = await read(
        "friends",
        sql`SELECT (SELECT count(DISTINCT user_id) FROM user_matching WHERE ${matched}) AS match_people, (SELECT count(*) FROM user_matching WHERE ${matched}) AS matches,
              (SELECT count(*) FROM bazi_referral_redemption WHERE ${inRange(sql`created_at`, r)}) AS invited,
              (SELECT count(DISTINCT referrer_anon_id) FROM bazi_referral_redemption WHERE ${inRange(sql`created_at`, r)}) AS inviters,
              (SELECT count(*) FROM friend_share WHERE accepted AND ${inRange(sql`decided_at`, r)}) AS shares`,
      );
      return new Sheet()
        .add("match_people", "คนใช้จับคู่", n(x?.match_people), "คน")
        .add("matches", "ครั้งที่จับคู่", n(x?.matches), "ครั้ง")
        .add("invited", "เพื่อนที่สมัครผ่านการชวน", n(x?.invited), "คน")
        .add("inviters", "คนที่ชวนสำเร็จ", n(x?.inviters), "คน")
        .add("shares", "ตกลงแชร์ดวงกับเพื่อน", n(x?.shares), "ครั้ง");
    },
  },

  guide: {
    about: "คำตอบมาตรฐาน: โควตาฟรี QI ใช้กับอะไร วิธีช่วยลูกค้า ข้อมูลส่วนตัว เรื่องที่ต้องส่งต่อ",
    run: async () => {
      const sheet = new Sheet();
      for (const [tier, label] of [["free", "คนฟรี"], ["plus", "Plus"], ["pro", "Pro"]] as const) {
        sheet.add(`chat_${tier}`, `ถามแชตได้ (${label})`, freeLimitOf("chat", tier), "ครั้ง/วัน").add(`card_${tier}`, `เปิดไพ่ได้ (${label})`, freeLimitOf("card", tier), "ครั้ง/วัน");
      }
      sheet
        .add("chat_qi", "ถามแชตเพิ่มใช้", qiCostOf("chat"), "QI")
        .add("card_qi", "เปิดไพ่เพิ่มใช้", qiCostOf("card"), "QI")
        .add("birth_edit_qi", "แก้วันเกิดใช้", QI_SPEND_BY_CODE.get("birth_edit")?.qi ?? null, "QI");
      for (const line of GUIDE) sheet.note(line);
      return sheet;
    },
  },
};

async function opens(url: string, get: typeof fetch): Promise<string> {
  try {
    const res = await get(url, { redirect: "follow", cache: "no-store", signal: AbortSignal.timeout(5_000) });
    await res.body?.cancel();
    return res.ok ? "เปิดได้" : "เปิดไม่ได้ตอนนี้";
  } catch {
    return "เปิดไม่ได้ตอนนี้";
  }
}

export const TOOL_NAMES: readonly string[] = Object.keys(TOOLS);
export const toolList = (): { name: string; about: string }[] => Object.entries(TOOLS).map(([name, t]) => ({ name, about: t.about }));

/** วันที่ข้อมูลแต่ละอย่างเริ่มบันทึก — ช่วงที่เริ่มก่อนนั้นได้ตัวเลขไม่ครบ และเซิร์ฟเวอร์ไม่ยอมให้ใช้เทียบ */
const RECORDED_SINCE: Record<string, { day: string; keys: RegExp }> = {
  daily_people: { day: "2026-10-21", keys: /^(chat|calendar)_/ },
  features: { day: "2026-10-21", keys: /_people$|^active/ },
  chat_topics: { day: "2026-10-21", keys: /./ },
  ebook: { day: "2026-11-10", keys: /./ },
};

/** คำขอที่ใช้ไม่ได้ — ข้อความส่งกลับให้ Claude แก้ */
export class ToolRequestError extends Error {}

const DAY = /^\d{4}-\d\d-\d\d$/;
const isDay = (v: unknown): v is string => typeof v === "string" && DAY.test(v) && !Number.isNaN(Date.parse(v)) && addDays(v, 0) === v;

export async function callTool(ref: string, name: string, input: unknown, context: ToolContext): Promise<Reading> {
  const tool = Object.hasOwn(TOOLS, name) ? TOOLS[name] : undefined;
  if (!tool) throw new ToolRequestError("ไม่มีเครื่องมือนี้");
  const { from, to } = (input ?? {}) as { from?: unknown; to?: unknown };
  if (!isDay(from) || !isDay(to) || from > to) throw new ToolRequestError("วันที่ไม่ถูกต้อง ใช้รูป YYYY-MM-DD และ from ต้องไม่หลัง to");
  if (to < APP_OPENED) throw new ToolRequestError(`ไม่มีข้อมูลก่อนแอปเปิดวันที่ ${thDateYy(APP_OPENED)}`);
  if (to > context.today) throw new ToolRequestError("to ต้องไม่เกินวันนี้");
  const start = from < APP_OPENED ? APP_OPENED : from;
  const range = parseRange({ from: start, to }, context.today);
  if (range.from !== start || range.to !== to) throw new ToolRequestError(`เลือกได้ยาวสุด ${MAX_DAYS} วัน`);

  const read = async <T>(query: string, statement: SQL): Promise<T[]> =>
    (await cached("ask", range, async (q) => rowsOf<T>(await q(query.split("|")[0]).execute(statement)), { run: context.run, key: query })).value;
  const sheet = await tool.run(range, { ...context, read });

  if (start !== from) sheet.note(`แอปเปิด ${thDateYy(APP_OPENED)} จึงเริ่มนับจากวันนั้น`);
  const since = RECORDED_SINCE[name];
  if (since && range.from < since.day) {
    for (const [key, figure] of Object.entries(sheet.figures)) if (since.keys.test(key)) figure.partial = true;
    sheet.note(`เริ่มบันทึกข้อมูลนี้เมื่อ ${thDateYy(since.day)} ช่วงที่เลือกเริ่มก่อนนั้น ตัวเลขจึงไม่ครบ ห้ามใช้เทียบว่าโตหรือลด`);
  }
  const words = `${thDateYy(range.from)} ถึง ${thDateYy(range.to)}`;
  return { ref, tool: name, from: range.from, to: range.to, figures: { range: { label: "ช่วงวันที่", value: words }, ...sheet.figures }, notes: sheet.notes, page: tool.page, open: range.to === context.today };
}
