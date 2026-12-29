/**
 * Planner ปี 2570 สำหรับแชทเสี่ยวมู่: อ่านจากคำถามว่าถามถึงปี/เดือนไหน แล้วคัดเฉพาะส่วนที่เกี่ยวมาให้ตอบ
 * PURE (รับ "วันนี้" เข้ามา) — คืน null เมื่อคำถามไม่ได้ถามถึงช่วงที่ Planner ครอบคลุม
 */
import {
  MONTH_SHORT,
  PLANNER_MONTHS,
  PLANNER_YEAR,
  plannerMonths,
  plannerWorship,
  plannerYear,
  WORSHIP_WINDOW,
  type PlannerAdvice,
  type PlannerMonth,
  type PlannerTopic,
} from "@/lib/bazi/planner2570/reading";
import type { YlcChart } from "@/lib/bazi/ylc/chart";
import { isChong } from "@/lib/bazi/ylc/relations";

/** วันที่ตามเวลาไทย "YYYY-MM-DD" */
export const bangkokDate = (now: Date): string => new Date(now.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);

export type PlannerAsk = { kind: "year" } | { kind: "months"; index: number[] };

const MONTH_STEMS = ["มกรา", "กุมภา", "มีนา", "เมษา", "พฤษภา", "มิถุนา", "กรกฎา", "สิงหา", "กันยา", "ตุลา", "พฤศจิกา", "ธันวา"];
const MONTH_ANY = [
  ...MONTH_STEMS.map((m) => `${m}(?:คม|ยน|พันธ์|พันธุ์)?`),
  ...MONTH_SHORT.map((m) => m.replace(/\.$/, "").replace(".", "\\.\\s?") + "\\.?(?![ก-๙])"),
];
const MONTH_RE = new RegExp(`(?<!ราศี)(?:${MONTH_ANY.map((m) => `(${m})`).join("|")})`, "g");
/** วันเกิดที่พิมพ์มาในข้อความไม่ใช่ช่วงเวลาที่ถาม */
const BORN_RE = new RegExp(`เกิด(?:วันที่|วัน|ที่|เดือน|ปี|เมื่อ|พ\\.?ศ\\.?|ค\\.?ศ\\.?|[\\s\\d./:-]|${MONTH_ANY.join("|")})+`, "g");
const YEAR_RE = /(?<!\d)(25\d\d|20\d\d)(?!\d)|ปี\s*(?:พ\.?ศ\.?\s*)?(\d\d)(?!\d)/g;

const thaiDigits = (s: string): string => s.replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50));

/** ปี ค.ศ. ที่ข้อความพูดถึง (ไม่นับปีเกิด) */
function yearsIn(text: string, thisYear: number): number[] {
  const out = [...text.matchAll(YEAR_RE)].map((m) => {
    if (!m[1]) return 2500 + Number(m[2]) - 543;
    const n = Number(m[1]);
    return n >= 2500 ? n - 543 : n;
  });
  if (/ปี\s?หน้า/.test(text)) out.push(thisYear + 1);
  if (/ปี\s?นี้/.test(text)) out.push(thisYear);
  return out;
}

export function plannerAsk(message: string | null | undefined, timeframe: string | null | undefined, now: Date): PlannerAsk | null {
  const today = bangkokDate(now);
  const [thisYear, thisMonth] = today.split("-").map(Number) as [number, number];
  const text = thaiDigits(message ?? "").replace(BORN_RE, " ");
  const years = yearsIn(text, thisYear);
  if (!years.length && timeframe === "next_year") years.push(thisYear + 1);
  if (!years.length && timeframe === "this_year") years.push(thisYear);

  const rowOf = (year: number, month: number): number =>
    PLANNER_MONTHS.findIndex((m) => m.year === year && m.month === month);
  const ahead = (n: number): number => {
    const t = thisYear * 12 + thisMonth - 1 + n;
    return rowOf(Math.floor(t / 12), (t % 12) + 1);
  };

  const wanted = new Set<number>();
  const named = [...text.matchAll(MONTH_RE)].map((m) => m.slice(1).findIndex(Boolean) % 12 + 1);
  for (const month of named) {
    // ไม่บอกปี = เดือนนั้นครั้งถัดไป
    const inYears = years.length ? years : [month >= thisMonth ? thisYear : thisYear + 1];
    for (const y of inYears) wanted.add(rowOf(y, month));
  }
  if (/เดือน\s?หน้า/.test(text)) wanted.add(ahead(1));
  const later = /อีก\s*(\d{1,2}|สอง|สาม|สี่|ห้า|หก)\s*เดือน/.exec(text)?.[1];
  if (later) wanted.add(ahead(Number(later) || ["สอง", "สาม", "สี่", "ห้า", "หก"].indexOf(later) + 2));
  const asksThisMonth = /เดือน\s?นี้/.test(text) || (timeframe === "this_month" && !named.length && !wanted.size);
  // เดือนนี้นับตามรอบเดือนของ Planner (เปลี่ยนราววันที่ 4–8)
  if (asksThisMonth && today <= "2028-02-03") wanted.add(PLANNER_MONTHS.findLastIndex((m) => m.start <= today));

  wanted.delete(-1);
  if (wanted.size) return { kind: "months", index: [...wanted].sort((a, b) => a - b).slice(0, 3) };
  return !named.length && years.includes(PLANNER_YEAR) ? { kind: "year" } : null;
}

/** ถามเรื่องไหว้ประจำปี/ปีชงของปี 2570 — ไม่บอกปีให้ถือเป็นรอบ 2570 ตั้งแต่ ธ.ค. 2569 ถึงสิ้นปี 2570 */
export function asksPlannerWorship(message: string | null | undefined, ask: PlannerAsk | null, now: Date): boolean {
  const text = message ?? "";
  if (ask) return /ไหว้|ขอพร|ปีชง|แก้ชง|ชงไหม|ไท้ส่วย|เสริมดวง/.test(text);
  const today = bangkokDate(now);
  const namesYear = yearsIn(thaiDigits(text).replace(BORN_RE, " "), Number(today.slice(0, 4))).length > 0;
  return !namesYear && today >= "2026-12-01" && today <= "2027-12-31" && /ปีชง|แก้ชง|ไท้ส่วย|ไหว้ประจำปี/.test(text);
}

const TOPICS: Record<string, readonly PlannerTopic[]> = {
  career_potential: ["การงาน", "ธุรกิจ"],
  wealth_and_investment: ["การเงิน", "ธุรกิจ"],
  benefactor: ["การงาน", "สังคมภายนอก"],
  talent: ["การงาน"],
  education: ["การงาน"],
  family: ["ครอบครัว", "ลูกหลาน"],
  love_partner: ["คู่ครอง"],
  friends_foes: ["สังคมภายนอก"],
  partnership: ["ธุรกิจ", "สังคมภายนอก"],
  subordinates: ["บริวาร"],
  health: ["สุขภาพ"],
};

const thaiDate = (iso: string): string => {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return `${d} ${MONTH_SHORT[m - 1]} ${y + 543}`;
};
const adviceLines = (advice: readonly PlannerAdvice[], topics: readonly PlannerTopic[] | undefined): string[] =>
  (topics ? topics.map((t) => advice.find((a) => a.topic === t)!) : advice)
    .map((a) => `- ${a.topic} — ควรทำ: ${a.do} · ควรเลี่ยง: ${a.dont}`);

function monthBlock(m: PlannerMonth, topics: readonly PlannerTopic[] | undefined): string {
  return [
    `【${MONTH_SHORT[m.month - 1]} ${m.year + 543} (นับตั้งแต่ ${thaiDate(m.start)} ถึง ${thaiDate(m.end)})】`,
    `เรื่องที่ต้องระวังที่สุด: ${m.heavy.join(" · ")}`,
    ...adviceLines(m.advice, topics),
  ].join("\n");
}

export function plannerChatText(chart: YlcChart, strengthId: string, ask: PlannerAsk, topicId: string): string {
  const topics = TOPICS[topicId];
  const months = plannerMonths(chart);
  if (ask.kind === "months") {
    // ถามหลายเดือนพร้อมกัน เอาเฉพาะเรื่องหลักเพื่อไม่ให้ถูกตัดท้าย
    const main: readonly PlannerTopic[] = ["การงาน", "การเงิน", "คู่ครอง", "สุขภาพ"];
    return ask.index.map((i) => monthBlock(months[i]!, topics ?? (ask.index.length > 1 ? main : undefined))).join("\n\n");
  }
  const y = plannerYear(chart, strengthId);
  return [
    `【ดวงปี ${PLANNER_YEAR + 543} ของคนนี้ (นับตั้งแต่ 4 ก.พ. 2570)】`,
    `คติประจำปี: ${y.motto.filter(Boolean).join(" ")}`,
    `เรื่องที่ต้องระวังที่สุด: ${y.heavy}`,
    `แรงของปี: ${y.force.effect} ${y.force.do} ${y.force.dont}`,
    ...adviceLines(y.advice, topics),
    // ถามภาพรวมทั้งปีต้องมีครบ 9 เรื่อง จึงเหลือเรื่องหนักสุดเดือนละเรื่อง
    "เรื่องที่ต้องระวังรายเดือน:",
    ...months.map((m) => `- ${MONTH_SHORT[m.month - 1]} ${m.year + 543}: ${m.heavy.slice(0, topics ? 2 : 1).join(" · ")}`),
  ].join("\n");
}

export function plannerWorshipText(chart: YlcChart, ascendantBranch: string, gender: "male" | "female"): string {
  const year = chart.find((p) => p.name === "ปี")!.branch;
  return [
    `【ไหว้ประจำปี ${PLANNER_YEAR + 543} ของคนนี้ — ช่วงไหว้ ${WORSHIP_WINDOW}】`,
    isChong(year, "未")
      ? "ปีเกิดของคนนี้ชงตรงกับปี 2570"
      : year === "未"
        ? "ปี 2570 เป็นปีนักษัตรเดียวกับปีเกิดของคนนี้"
        : "ปีเกิดของคนนี้ไม่ได้ชงตรงกับปี 2570 (ปีที่ชงตรงคือปีฉลู)",
    ...plannerWorship(year, ascendantBranch, gender).map((w) => `- ${w.title}: ${w.text} · ไหว้ที่ ${w.places}`),
  ].join("\n");
}
