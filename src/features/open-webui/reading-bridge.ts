// Chat-zone grounding bridge (Path A): ground chat answers on the SAME reading engines the
// product UI uses, by calling existing reading routes internally. Zero engine-zone edits —
// only read-only constants/types are imported; engine files are never mutated.
//
// Phase 2 — DUAL SEAM:
//   • Natal chapters (นิสัย/การเงิน/ความรัก/สี/ฯลฯ, asked with no time or same-day framing)
//       → /api/reading/newdata-reading  (DB "newdata" 15 chapters — natal-strong, friend's preferred source)
//   • Questions about ปี 2570 or its months → MuMate Planner 2570 (lib/bazi/planner2570), computed in-process
//   • Life-period questions with no specific year → Your Life Code บท 12 (lib/bazi/ylc/lifetime)
//   • Other time questions (ปีนี้ก่อน 2570/อีก N ปี)
//       → /api/reading/topic?topicId=turning_points  (topic-knowledge time engine: liuNian forecast + ปีชง + วัยจร)
//
// Each seam degrades gracefully: an empty newdata chapter falls back to the deterministic topic
// reading; an empty time reading falls back too; total failure returns null so the caller uses the
// truth-packet. The seam choice keeps natal answers rich AND keeps period answers honest.
import { type OpenWebUiIntentClassification } from "@/features/open-webui/triage";
import { type CalculatedStateValue, type RawInputValue } from "@/lib/bazi/schema-types";
import { type TriageTimeframe } from "@/features/open-webui/triage";
import { addDays, askedDates, bangkokToday, isoOf, thaiDate } from "@/features/open-webui/asked-dates";
import { TOPIC_PATH } from "@/lib/bazi/topic-path";
import { buildAlmanacDay } from "@/lib/bazi/almanac/almanac-engine";
import { type LuckyHour } from "@/lib/bazi/almanac/types";
import { getGeminiApiKey } from "@/lib/env";
import { CLIENT_SECRET_HEADER } from "@/lib/mumate-client";
import { extractChartFacts } from "@/lib/bazi/newdata-lookup";
import { asksPlannerWorship, bangkokDate, plannerAsk, plannerChatText, plannerWorshipText, type PlannerAsk } from "@/lib/bazi/planner2570/chat";
import { PLANNER_MONTHS, PLANNER_YEAR } from "@/lib/bazi/planner2570/reading";
import { lifetimeChatText, periodTextOfYear } from "@/lib/bazi/ylc/lifetime";
import type { YlcInput } from "@/lib/bazi/ylc/relations";
import { toYlcInput } from "@/lib/bazi/ylc/sections";

type Intent = OpenWebUiIntentClassification["intent"];

// Map each coarse intent to the canonical reading topic that answers it (engine 15-topic path).
// chit_chat intentionally has no topic (no consult).
export const INTENT_TO_TOPIC: Partial<Record<Intent, string>> = {
  wealth: "wealth_and_investment",
  love: "love_partner",
  career: "career_potential",
  health: "health",
  general_reading: "chart_foundation",
};

// The canonical time/period chapter — its topic-knowledge reading carries the liuNian annual
// forecast, ปีชง detection, and วัยจร (da-yun) verdicts.
export const TIME_TOPIC_ID = "turning_points";

// Timeframes coarser-or-equal to a year that the engine can actually interpret as period luck.
// (today/tomorrow are same-day → engine has no 流日; those stay on the natal seam and Phase 3
// reframes them honestly to disposition + current period.)
const PERIOD_TIMEFRAMES: ReadonlySet<TriageTimeframe> = new Set<TriageTimeframe>([
  "this_month",
  "this_year",
  "next_year",
  "in_n_years",
  "period",
]);

const VALID_TOPIC_IDS: ReadonlySet<string> = new Set(TOPIC_PATH.map((topic) => topic.id));

export function isValidTopicId(id: string | null | undefined): id is string {
  return typeof id === "string" && VALID_TOPIC_IDS.has(id);
}

// Prefer an explicit (frontend chip) topic hint; otherwise derive from the routed intent.
export function resolveTopicId(intent: Intent, topicHint?: string | null): string | null {
  if (isValidTopicId(topicHint)) {
    return topicHint;
  }
  return INTENT_TO_TOPIC[intent] ?? null;
}

// Phase 1 routing: the triage already produced a precise reading topicId (one of the 15 chapters,
// or off_topic/chit_chat). Prefer an explicit chip hint, then the routed topic; off_topic/chit_chat
// (and any non-reading value) resolve to null so no consult is attempted.
export function resolveGroundingTopicId(
  routedTopicId: string | null | undefined,
  topicHint?: string | null,
): string | null {
  if (isValidTopicId(topicHint)) {
    return topicHint;
  }
  if (isValidTopicId(routedTopicId)) {
    return routedTopicId;
  }
  return null;
}

export type GroundingSeam = "newdata" | "time";

export type GroundingPlan = {
  seam: GroundingSeam;
  /** The topic whose reading we fetch. For the time seam this is always TIME_TOPIC_ID. */
  topicId: string;
  /** The topic the user actually asked about (preserved for downstream prompt context). */
  requestedTopicId: string;
};

// Decide which seam answers this (topic, timeframe) pair. Returns null for non-reading topics.
export function resolveGroundingPlan(
  topicId: string | null | undefined,
  timeframe?: TriageTimeframe | null,
): GroundingPlan | null {
  if (!isValidTopicId(topicId)) {
    return null;
  }

  const isTimeQuestion = topicId === TIME_TOPIC_ID
    || (timeframe != null && PERIOD_TIMEFRAMES.has(timeframe));

  if (isTimeQuestion) {
    return { seam: "time", topicId: TIME_TOPIC_ID, requestedTopicId: topicId };
  }

  return { seam: "newdata", topicId, requestedTopicId: topicId };
}

type GroundArgs = {
  topicId: string;
  timeframe?: TriageTimeframe | null;
  rawInput: RawInputValue;
  calculatedState?: CalculatedStateValue | null;
  /** ข้อความผู้ใช้ล่าสุด — ใช้ตรวจว่าเป็นคำถาม "วันไหนดี" เพื่อ ground ด้วยวันดีจริง (man-vs-day) */
  message?: string | null;
  /** สมาชิกที่ถาม — ส่งต่อให้ /api/reading/topic บันทึกใน usage log (bdash นับคน) ไม่มีผลกับคำตอบ */
  anonId?: string | null;
};

// คำถามเลือก "วันดี/วันมงคล/ฤกษ์/เดือนนี้วันไหนดีสุด" — ต้องตอบด้วยวันจริง ไม่ใช่เลี่ยงไปพูดวัยจร/ปีจร
const GOOD_DAY_RE = /วันไหน|วันดี|วันมงคล|ฤกษ์|ดีสุด|วันที่ดี|มงคล/;
export function isGoodDayQuestion(message?: string | null): boolean {
  return typeof message === "string" && GOOD_DAY_RE.test(message);
}

// คำถามที่ต้องการ "จังหวะเจาะจง" ระดับวัน/เวลา ไม่ใช่ภาพรวมช่วงวัย — การตัดสินใจ, ควรทำเมื่อไหร่, ช่วง
// อีกเดือนสองเดือน, ปรึกษาเรื่องที่ต้องเลือก ฯลฯ. เมื่อมีดวงเกิดครบ + ระบบมีปฏิทินเฉพาะบุคคล ต้อง ground
// ด้วยวันจริง (流日) + ยามมงคล (時辰) แทนการตอบเป็น "ช่วงอายุ" กว้าง ๆ.
const DECISION_TIMING_RE =
  /ตัดสินใจ|ควร|เมื่อไหร่|เมื่อไร|ตอนไหน|ช่วงไหน|วันไหน|เดือนไหน|กี่โมง|เวลาไหน|ยามไหน|อีก.?เดือน|เดือนหน้า|เร็ว ?ๆ นี้|ปรึกษา|ลงทุน|เริ่ม|เซ็น|เปิด(ร้าน|บริษัท|กิจการ)|ย้าย|ลาออก|เปลี่ยนงาน|สมัคร|นัด|คุย|เจรจา|จะเอายังไง|ควรทำ|ควรไป|ควรเริ่ม|เหมาะ(จะ)?/;

// Sub-year timeframes the triage flags → ต้องการวันจริง (ปฏิทินส่วนตัวมีอยู่แล้ว).
const SUB_YEAR_TF: ReadonlySet<TriageTimeframe> = new Set<TriageTimeframe>(["today", "tomorrow", "this_month"]);

// ถามภาพทั้งชีวิต/ช่วงอายุ — ตอบด้วยบท 12 ไม่ใช่วันในเดือนนี้
const LIFE_SPAN_RE = /ช่วงวัย|วัยไหน|ชีวิต.{0,6}ช่วงไหน|ช่วงไหน.{0,8}ชีวิต|วัยจร|ช่วงอายุ|ช่วงชีวิต|ตลอดชีวิต|ทั้งชีวิต|อายุ\s*(เท่าไหร่|เท่าไร|กี่)|กี่ปีข้างหน้า|บั้นปลาย|เกษียณ|ตอนแก่/;
// ถามเจาะจงถึงวัน/เวลา (แค่ "ควร…" ยังไม่นับ)
const PRECISE_DAY_RE = /เมื่อไหร่|เมื่อไร|ตอนไหน|ช่วงไหน|กี่โมง|เวลาไหน|ยามไหน/;

export function needsPersonalDayCalendar(
  message?: string | null,
  timeframe?: TriageTimeframe | null,
  now: Date = new Date(),
): boolean {
  if (askedDates(message, now).length > 0) {
    return true; // ถามถึงวันที่เจาะจง → ต้องมีคะแนนจริงของวันนั้น (มาก่อน Planner ซึ่งตอบเป็นเดือน)
  }
  const ask = plannerAsk(message, timeframe, now);
  if (ask?.kind === "year") {
    return false; // ทั้งปีตอบเป็นรายเดือนจาก Planner — ปฏิทินมีแค่เดือนนี้กับเดือนหน้า
  }
  if (ask) {
    return isGoodDayQuestion(message) || PRECISE_DAY_RE.test(message ?? "") || timeframe === "this_month";
  }
  // "ช่วงนี้ควรทำอะไรดี" / "ชีวิตช่วงไหนดี" = ช่วงวัย ไม่ใช่วันในเดือน ถ้าไม่ได้ถามถึงวันจริง ๆ
  const lifeSpan = timeframe === "period" || LIFE_SPAN_RE.test(message ?? "");
  if (lifeSpan && !/วันไหน|วันดี|ฤกษ์|เมื่อไหร่|เมื่อไร|ตอนไหน|กี่โมง/.test(message ?? "")) {
    return false;
  }
  if (isGoodDayQuestion(message)) {
    return true;
  }
  if (timeframe != null && SUB_YEAR_TF.has(timeframe)) {
    return true;
  }
  return typeof message === "string" && DECISION_TIMING_RE.test(message);
}

// หัวข้อเสริมที่คำถามพ่วงมาบ่อย (คดีความ/ฤกษ์งานสำคัญ) — สี/ทิศ และ องค์เทพ/สิ่งที่ควรไหว้.
// ตรวจแยกเพื่อ "ดึงผลอ่านหัวข้อนั้นมาจริง" แทนที่จะให้ LLM เดาธาตุเอง (multi-topic grounding).
const COLORS_DIR_RE = /สี(อะไร|มงคล|เสื้อ|รถ|กระเป๋า|เสริม)?|ทิศ(ไหน|มงคล|ทาง)?|ใส่ชุด|แต่งตัว|แต่งกาย/;
const DEITY_RE = /ไหว้|บูชา|องค์เทพ|(?<!กรุง)เทพ|สิ่งศักดิ์สิทธิ์|ขอพร|สิ่งยึดเหนี่ยว|ไหว้พระ/;
export function isColorsDirQuestion(message?: string | null): boolean {
  return typeof message === "string" && COLORS_DIR_RE.test(message);
}
export function isDeityQuestion(message?: string | null): boolean {
  return typeof message === "string" && DEITY_RE.test(message);
}

// ยาม (時辰) → ช่วงเวลาไทย เพื่อให้แชทพูดได้ว่า เช้า/สาย/บ่าย/เย็น/ค่ำ/ดึก + เวลาเป็นโมง
function dayPeriodLabel(range: string): string {
  const startHour = Number((range.split("-")[0] ?? "").split(":")[0]);
  if (!Number.isFinite(startHour)) {
    return "";
  }
  if (startHour >= 5 && startHour < 9) return "เช้า";
  if (startHour >= 9 && startHour < 11) return "สาย";
  if (startHour >= 11 && startHour < 16) return "บ่าย";
  if (startHour >= 16 && startHour < 19) return "เย็น";
  if (startHour >= 19 && startHour < 23) return "ค่ำ";
  return "ดึก";
}

// ยามมงคล (黃道) ของวันหนึ่ง จากปฏิทินฤกษ์ — เดียวกับที่หน้าปฏิทินใช้. คืน 2-3 ยามเด่นเป็นข้อความ.
function renderLuckyHours(dateISO: string): string {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dateISO);
  if (!m) {
    return "";
  }
  let hours: LuckyHour[];
  try {
    hours = buildAlmanacDay(Number(m[1]), Number(m[2]), Number(m[3])).luckyHours ?? [];
  } catch {
    return "";
  }
  // เอาแค่ช่วงเวลา + โมง ให้อ่านง่าย — ไม่ใส่ชื่อยาม/คำจีน (ผู้ใช้อ่านแล้วงง)
  const parts = hours.slice(0, 3).map((h) => {
    const period = dayPeriodLabel(h.range);
    return `${period ? `${period} ` : ""}${h.range} น.`;
  });
  return parts.join(", ");
}

type ManVsDayDay = {
  date?: string;
  dayOfMonth?: number;
  weekday?: string;
  dayGanzhi?: string;
  overallPercent?: number | null;
  grade?: string | null;
  dayClash?: boolean;
};

// Personal-calendar seam: ground บนปฏิทินเฉพาะบุคคล (/api/bazi/man-vs-day โหมดเดือน) — ตัวเดียวกับที่
// หน้าปฏิทินใช้. หน้าต่าง 2 เดือน (เดือนนี้ + เดือนหน้า เผื่อคำถาม "อีกเดือนสองเดือน"), คืน top วันคะแนนสูงสุด
// พร้อม "ยามมงคล (時辰)" ของแต่ละวัน เพื่อให้ LLM ฟันธงได้ถึงระดับวันจริง + เช้า/สาย/บ่าย/เย็น/ค่ำ/ดึก.
// "" = ไม่มีข้อมูล → ตกไปทางเดิม.
async function fetchOneMonthTopDays(
  origin: string,
  rawInput: RawInputValue,
  month: string,
): Promise<ManVsDayDay[]> {
  try {
    const res = await fetch(`${origin}/api/bazi/man-vs-day`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ person: rawInput, month }),
    });
    if (!res.ok) {
      return [];
    }
    const json = (await res.json()) as { days?: ManVsDayDay[] };
    return Array.isArray(json.days) ? json.days : [];
  } catch {
    return [];
  }
}

async function fetchPersonalDayCalendar(
  origin: string,
  { rawInput, message, askedMonths }: { rawInput: RawInputValue; message?: string | null; askedMonths?: string[] },
): Promise<string> {
  const now = new Date();
  // วัน/เดือนตามเวลาไทย — container รันเป็น UTC จึงห้ามใช้ now.getDate() (ตี 0–7 จะได้เมื่อวาน)
  const today = bangkokToday(now);
  const thisMonth = isoOf(today).slice(0, 7);
  const nextMonth = isoOf(addDays({ ...today, d: 1 }, 31)).slice(0, 7);
  // ถามถึงเดือนใน Planner → วันเด่นของเดือนนั้น แทนเดือนนี้/เดือนหน้า
  const months = askedMonths?.length ? askedMonths : [thisMonth, nextMonth];
  const monthNote = (month: string) => (month === thisMonth ? " (เดือนนี้)" : month === nextMonth ? " (เดือนหน้า)" : "");

  const asked = askedDates(message, now);
  const allMonths = [...new Set([...months, ...asked.map((date) => date.slice(0, 7))])];
  const perMonth = await Promise.all(allMonths.map((month) => fetchOneMonthTopDays(origin, rawInput, month)));
  const sections: string[] = [];

  // 2026-09-20 (เอ็ม live-test): คำถาม "วันนี้/พรุ่งนี้ดวงเป็นไง" เดิมได้แค่ "วันเด่นในเดือน" (top-N คะแนนสูงสุด)
  // ซึ่งวันนี้/พรุ่งนี้อาจไม่ติดโผ (คะแนนไม่สูงพอ) — โมเดลเลยไม่มีเลขวันนี้จริงให้อ้าง ตอบกว้างแทนที่จะฟันธง.
  // ดึงคะแนน "วันนี้" + "พรุ่งนี้" ออกมาเป็นบรรทัดแยกเสมอ (ไม่ผ่านการกรอง top-N) ไม่ว่าจะติดโผหรือไม่.
  const todayStr = isoOf(today);
  const tomorrowStr = isoOf(addDays(today, 1));
  const findDay = (date: string) => perMonth.flat().find((d) => d.date === date);
  const renderOwnDay = (label: string, day: ManVsDayDay | undefined) => {
    if (!day || typeof day.overallPercent !== "number") return null;
    const hours = typeof day.date === "string" ? renderLuckyHours(day.date) : "";
    return `${label} (${thaiDate(String(day.date))}${day.weekday ? ` ${day.weekday}` : ""}${day.dayGanzhi ? ` ${day.dayGanzhi}` : ""}): เหมาะ ${day.overallPercent}%${day.grade ? ` เกรด ${day.grade}` : ""}${day.dayClash ? " · วันชงดิถี ควรระวังเป็นพิเศษ" : ""}${hours ? ` · ยามมงคล: ${hours}` : ""}`;
  };
  // วันที่ผู้ใช้ถามเจาะจง มาก่อนเสมอ ไม่ต้องติดโผวันเด่น — ไม่งั้นโมเดลหยิบเลขของวันอื่นหรือแต่งเลขเอง
  const askedLines = asked
    .map((date) => renderOwnDay("วันที่ถาม", findDay(date)))
    .filter((l): l is string => l !== null);
  if (askedLines.length) {
    sections.push(["คะแนนของวันที่ผู้ใช้ถาม (เลขเดียวกับหน้าปฏิทิน — ตอบด้วยเลขนี้เท่านั้น):", ...askedLines].join("\n"));
  }
  const ownDayLines = [renderOwnDay("วันนี้", findDay(todayStr)), renderOwnDay("พรุ่งนี้", findDay(tomorrowStr))].filter(
    (l): l is string => l !== null,
  );
  if (ownDayLines.length) {
    sections.push(["คะแนนวันนี้/พรุ่งนี้ (คะแนนจริงของวันนั้น ไม่ใช่วันเด่นในเดือน):", ...ownDayLines].join("\n"));
  }

  for (let i = 0; i < months.length; i += 1) {
    const top = perMonth[i]
      .filter((d) => typeof d.overallPercent === "number")
      .filter((d) => !d.date || d.date >= todayStr) // วันที่ผ่านไปแล้วเลือกไม่ได้ ("เดือนนี้เหลือวันไหนดี")
      .filter((d) => d.dayClash !== true) // วันชงดิถีเป็นวันระวังเสมอ ไม่ว่า % เท่าไร (เกณฑ์เดียวกับเล่ม Planner และหน้าเว็บ)
      .sort((a, b) => (b.overallPercent as number) - (a.overallPercent as number))
      .slice(0, i === 0 ? 5 : 3); // เดือนแรกเอา 5, เดือนถัดไปเอา 3
    if (!top.length) {
      continue;
    }
    const lines = top.map((d) => {
      const hours = typeof d.date === "string" ? renderLuckyHours(d.date) : "";
      return `- ${d.date ? thaiDate(d.date) : d.dayOfMonth}${d.weekday ? ` (${d.weekday})` : ""}${d.dayGanzhi ? ` ${d.dayGanzhi}` : ""}: เหมาะ ${d.overallPercent}%${d.grade ? ` เกรด ${d.grade}` : ""}${hours ? ` · ยามมงคล: ${hours}` : ""}`;
    });
    sections.push([`เดือน${thaiDate(months[i])}${monthNote(months[i])} — วันเด่นเรียงจากคะแนนสูงสุด:`, ...lines].join("\n"));
  }

  if (!sections.length) {
    return "";
  }

  return [
    "ปฏิทินดวงเฉพาะบุคคล (流日 + ยามมงคล 時辰 จริง ไม่ใช่การเดา) — ใช้ฟันธงวันจริงและช่วงเวลาในวันได้เลย:",
    ...sections,
    "ตอบเจาะจงได้ถึงระดับวัน + ยาม (เช้า/สาย/บ่าย/เย็น/ค่ำ/ดึก พร้อมเวลาเป็นโมง). อย่าตอบกว้างเป็นแค่ 'ช่วงอายุ' เมื่อมีข้อมูลนี้แล้ว.",
    "ตัวเลข % และเกรด ใช้ได้เฉพาะวันที่มีอยู่ในรายการนี้ และต้องตรงตามรายการ. วันที่ไม่มีในรายการ ห้ามบอก % หรือเกรด ให้ชวนเปิดดูวันนั้นในหน้าปฏิทิน.",
  ].join("\n\n");
}

type NewdataChapter = {
  id?: unknown;
  title?: unknown;
  hasContent?: unknown;
  boxes?: unknown;
};

// งบตัวอักษรของหนึ่งบท (gemini-adapter ตัดท้ายผลอ่านที่เกิน 3,200) — บทที่ยาวกว่านี้ย่อทีละกล่อง
// ให้ทุกกล่องยังอยู่ ไม่ใช่เหลือแค่กล่องแรก ๆ แล้ว "ข้อเสนอแนะ" ท้ายบทหายไป
const CHAPTER_CHARS = 3100;

function cutAt(text: string, max: number): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const stop = Math.max(head.lastIndexOf("\n"), head.lastIndexOf(" "));
  return `${(stop > max * 0.6 ? head.slice(0, stop) : head).trimEnd()} …`;
}

/** ความยาวสูงสุดต่อกล่องที่ทำให้รวมแล้วไม่เกินงบ (กล่องสั้นได้ครบ กล่องยาวแบ่งส่วนที่เหลือเท่ากัน) */
function boxCap(lengths: number[], budget: number): number {
  let left = budget;
  const sorted = [...lengths].sort((a, b) => a - b);
  for (let i = 0; i < sorted.length; i += 1) {
    const share = Math.floor(left / (sorted.length - i));
    if (sorted[i]! > share) return share;
    left -= sorted[i]!;
  }
  return Number.POSITIVE_INFINITY;
}

// บทที่แยกกล่องตามสิ่งของ (สี/ทิศ/องค์เทพ): กล่องที่ตรงกับคำถามขึ้นก่อน
const BOX_WORDS = ["สี", "เสื้อ", "เครื่องประดับ", "กระเป๋า", "รถ", "สัตว์", "ทิศ", "ทำบุญ", "โชคลาภ"];

function renderNewdataChapter(chapter: NewdataChapter, pick?: { message?: string | null }): string {
  let boxes = Array.isArray(chapter.boxes) ? chapter.boxes : [];
  const lines: string[] = [];
  const title = typeof chapter.title === "string" ? chapter.title.trim() : "";

  if (title) {
    lines.push(title);
  }

  if (pick) {
    const titleOf = (box: unknown) => String((box as { title?: unknown } | null)?.title ?? "");
    const asked = (box: unknown) => BOX_WORDS.some((w) => pick.message?.includes(w) && titleOf(box).includes(w));
    const own = boxes.filter((box) => titleOf(box) !== "ภาพรวม");
    if (own.length) boxes = [...own.filter(asked), ...own.filter((box) => !asked(box))];
  }
  const cap = pick
    ? Number.POSITIVE_INFINITY
    : boxCap(
      boxes.map((box) => String((box as { body?: unknown } | null)?.body ?? "").trim().length),
      CHAPTER_CHARS - boxes.length * 40,
    );

  for (const box of boxes) {
    if (!box || typeof box !== "object") {
      continue;
    }
    const boxTitle = typeof (box as { title?: unknown }).title === "string"
      ? (box as { title: string }).title.trim()
      : "";
    const boxBody = typeof (box as { body?: unknown }).body === "string"
      ? (box as { body: string }).body.trim()
      : "";
    if (!boxBody) {
      continue;
    }
    const body = cutAt(boxBody, cap);
    lines.push(boxTitle ? `- ${boxTitle}: ${body}` : `- ${body}`);
  }

  // Need at least one real content box (the title alone is not grounding).
  return lines.length > 1 ? lines.join("\n") : "";
}

// Natal seam: pull the chapter from the newdata 15-chapter reading. Returns rendered prose, or
// "" when the chapter has no real content (caller then degrades to the topic seam).
async function fetchNewdataChapterReading(
  origin: string,
  { topicId, rawInput, pick }: { topicId: string; rawInput: RawInputValue; pick?: { message?: string | null } },
): Promise<string> {
  try {
    const res = await fetch(`${origin}/api/reading/newdata-reading`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(rawInput),
    });
    if (!res.ok) {
      return "";
    }
    const json = (await res.json()) as { chapters?: unknown };
    const chapters = Array.isArray(json.chapters) ? (json.chapters as NewdataChapter[]) : [];
    const chapter = chapters.find((entry) => entry?.id === topicId);
    if (!chapter) {
      return "";
    }
    return renderNewdataChapter(chapter, pick);
  } catch {
    return "";
  }
}

// /api/reading/topic answers a request that names a member only with the MuMate client secret.
function memberClientHeader(): Record<string, string> {
  const secret = process.env.BAZI_CLIENT_ID_SECRET?.trim();
  return secret ? { [CLIENT_SECRET_HEADER]: secret } : {};
}

// Topic seam: the existing /api/reading/topic ladder (llm ซินแส voice -> consumer deterministic).
async function fetchTopicReading(
  origin: string,
  { topicId, rawInput, calculatedState, anonId }: GroundArgs,
): Promise<string | null> {
  let apiKey: string | undefined;
  try {
    apiKey = getGeminiApiKey();
  } catch {
    apiKey = undefined;
  }

  const attempts: Array<Record<string, unknown>> = [];
  // llm mode requires apiKey + rawInput; gives the tuned ซินแสฟันธง voice that matches the PDF.
  if (apiKey) {
    attempts.push({ topicId, mode: "llm", rawInput, calculatedState, apiKey, ...(anonId ? { anonId } : {}) });
  }
  // consumer mode is deterministic (no LLM) — cheaper fallback that still carries doctrine + substitution.
  attempts.push({ topicId, mode: "consumer", rawInput, calculatedState });

  for (const body of attempts) {
    try {
      const res = await fetch(`${origin}/api/reading/topic`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(body.anonId ? memberClientHeader() : {}) },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        continue;
      }
      const json = (await res.json()) as { humanReading?: unknown };
      const text = typeof json.humanReading === "string" ? json.humanReading.trim() : "";
      if (text) {
        return text;
      }
    } catch {
      // network/parse failure — try the next mode, then ultimately null
    }
  }

  return null;
}

// Ground ONE topic via the dual-seam plan (newdata natal vs turning_points time), with graceful
// degradation. Returns prose or null. This is the single-topic primitive the compound path reuses.
async function groundOneTopic(
  origin: string,
  topicId: string,
  timeframe: TriageTimeframe | null | undefined,
  rawInput: RawInputValue,
  calculatedState?: CalculatedStateValue | null,
  anonId?: string | null,
  pick?: { message?: string | null },
): Promise<string | null> {
  const plan = resolveGroundingPlan(topicId, timeframe);
  if (!plan) {
    return null;
  }

  if (plan.seam === "newdata") {
    const newdata = await fetchNewdataChapterReading(origin, { topicId: plan.topicId, rawInput, pick });
    if (newdata) {
      return newdata;
    }
    // Degrade: empty newdata chapter -> deterministic topic reading for the same chapter.
    return fetchTopicReading(origin, { topicId: plan.topicId, rawInput, calculatedState, anonId });
  }

  // Time seam: ground on the turning_points topic reading (liuNian forecast + ปีชง + วัยจร).
  return fetchTopicReading(origin, { topicId: plan.topicId, rawInput, calculatedState, anonId });
}

const SECTION_CHARS = 1000;
const trimSection = (text: string): string => cutAt(text, SECTION_CHARS);

// Compound grounding: a question that pairs the main topic with สี/ทิศ (colors_directions) และ/หรือ
// องค์เทพ-การไหว้ (guardian_deities) — เช่น "ขึ้นศาลชนะไหม ไหว้อะไร ใส่สีอะไร". ดึงผลอ่านของแต่ละ
// หัวข้อ "จาก engine จริง" มาต่อกันเป็นก้อนเดียว เพื่อไม่ให้ LLM เดาสี/ทิศ/องค์เอง.
async function fetchCompoundReading(
  origin: string,
  { topicId, timeframe, rawInput, calculatedState, message, anonId }: GroundArgs,
  flags: { wantCalendar: boolean; wantColors: boolean; wantDeities: boolean },
  planner: PlannerGround | null,
): Promise<string | null> {
  const jobs: Array<Promise<{ head: string; body: string } | null>> = [];
  const pick = { message };

  if (planner?.worship) {
    jobs.push(Promise.resolve({ head: "ไหว้ประจำปี (จากผลอ่าน)", body: planner.worship }));
  }

  if (flags.wantCalendar) {
    jobs.push(
      fetchPersonalDayCalendar(origin, { rawInput, message, askedMonths: planner?.calendarMonths }).then((t) =>
        t ? { head: "จังหวะวัน/เวลาเฉพาะบุคคล", body: t } : null),
    );
  }
  if (flags.wantColors) {
    jobs.push(
      groundOneTopic(origin, "colors_directions", "none", rawInput, calculatedState, anonId, pick).then((t) =>
        t ? { head: "สีมงคล & ทิศมงคล (จากผลอ่าน)", body: trimSection(t) } : null),
    );
  }
  if (flags.wantDeities) {
    jobs.push(
      groundOneTopic(origin, "guardian_deities", "none", rawInput, calculatedState, anonId, pick).then((t) =>
        t ? { head: "องค์อุปถัมภ์ / สิ่งที่ควรไหว้ (จากผลอ่าน)", body: trimSection(t) } : null),
    );
  }

  // ประเด็นหลักที่ถาม (เช่น โอกาสชนะคดี → turning_points) — ข้ามถ้าซ้ำกับหัวข้อเสริมที่ดึงไปแล้ว
  // หรือถ้าเป็น turning_points ทั้งที่ดึงปฏิทินวันมาแล้ว (ปฏิทินครอบคลุมจังหวะเวลาอยู่แล้ว).
  const primary = isValidTopicId(topicId) ? topicId : null;
  const alreadyCovered = new Set<string>();
  if (flags.wantColors) alreadyCovered.add("colors_directions");
  if (flags.wantDeities) alreadyCovered.add("guardian_deities");
  const skipPrimary =
    !primary ||
    alreadyCovered.has(primary) ||
    (primary === TIME_TOPIC_ID && flags.wantCalendar);
  if (planner?.text) {
    // ถามพ่วงกับปี/เดือนใน Planner (เช่น "ปีหน้าการงานเป็นไง ไหว้อะไรดี")
    if (!skipPrimary) jobs.push(Promise.resolve({ head: "ประเด็นหลักที่ถาม (จากผลอ่าน)", body: trimSection(planner.text) }));
  } else if (!skipPrimary && primary) {
    jobs.push(
      groundOneTopic(origin, primary, timeframe, rawInput, calculatedState, anonId).then((t) =>
        t ? { head: "ประเด็นหลักที่ถาม (จากผลอ่าน)", body: trimSection(t) } : null),
    );
  }

  const parts = (await Promise.all(jobs)).filter((p): p is { head: string; body: string } => p !== null);
  if (!parts.length) {
    // ทุกหัวข้อว่าง → ตกไปทาง single-topic ปกติ
    return groundOneTopic(origin, topicId, timeframe, rawInput, calculatedState, anonId);
  }
  return parts.map((p) => `【${p.head}】\n${p.body}`).join("\n\n");
}

type PlannerGround = {
  /** ผลอ่านปี/เดือนที่ถาม ("" = ถามแค่เรื่องไหว้) */
  text: string;
  worship: string;
  calendarMonths?: string[];
};
type ChartGround = { input: YlcInput; ascendant?: string };

// ผังดวงของคนถามสำหรับ Planner และบท 12 (null = ไม่มีผังดวงครบ 4 เสา → ใช้ทางเดิม)
function chartGround(rawInput: RawInputValue, state: CalculatedStateValue | null | undefined, now: Date): ChartGround | null {
  if (!state?.fourPillars) {
    return null;
  }
  try {
    const birthYear = Number.parseInt(rawInput.birthDate, 10) || undefined;
    const input = toYlcInput(
      extractChartFacts(state, rawInput.gender, birthYear),
      Number(bangkokDate(now).slice(0, 4)),
    );
    return input && { input, ascendant: state.mingGong?.branch?.normalize("NFC") };
  } catch {
    return null;
  }
}

function plannerGround(chart: ChartGround, ask: PlannerAsk | null, topicId: string, wantWorship: boolean): PlannerGround {
  const { input, ascendant } = chart;
  const parts: string[] = [];
  if (ask) {
    parts.push(plannerChatText(input.chart, input.strengthId, ask, topicId));
    const period = ask.kind === "year" ? periodTextOfYear(input, PLANNER_YEAR) : "";
    if (period) parts.push(`【ช่วงวัยที่ครองปีนั้น】\n${period}`);
  }
  return {
    text: parts.join("\n\n"),
    worship: wantWorship && ascendant && input.gender ? plannerWorshipText(input.chart, ascendant, input.gender) : "",
    calendarMonths: ask?.kind === "months"
      ? ask.index.map((i) => PLANNER_MONTHS[i]!.start.slice(0, 7))
      : undefined,
  };
}

// Grounded reading entry point. Single-topic by default; switches to multi-topic (compound) grounding
// when the question also asks about สี/ทิศ or องค์เทพ/การไหว้. Returns null on total failure.
export async function fetchGroundedReading(
  origin: string,
  args: GroundArgs,
): Promise<string | null> {
  const { topicId, timeframe, rawInput, calculatedState, message, anonId } = args;
  if (!isValidTopicId(topicId)) {
    return null;
  }
  const now = new Date();
  const wantCalendar = needsPersonalDayCalendar(message, timeframe, now);
  const wantColors = isColorsDirQuestion(message);
  const wantDeities = isDeityQuestion(message);

  // คำถามพ่วงหลายด้าน (มี สี/ทิศ หรือ องค์เทพ) → multi-topic grounding
  const ask = plannerAsk(message, timeframe, now);
  const wantWorship = asksPlannerWorship(message, ask, now);
  const chart = chartGround(rawInput, calculatedState, now);
  const planner = chart && (ask || wantWorship) ? plannerGround(chart, ask, topicId, wantWorship) : null;

  if (wantColors || wantDeities || planner?.worship) {
    return fetchCompoundReading(origin, args, { wantCalendar, wantColors, wantDeities }, planner);
  }

  // ถามถึงปี 2570 หรือเดือนในปีนั้น → Planner (แนบวันจริงของเดือนที่ถามเมื่อถามเจาะจงวัน)
  if (planner?.text) {
    const days = wantCalendar
      ? await fetchPersonalDayCalendar(origin, { rawInput, message, askedMonths: planner.calendarMonths })
      : "";
    // ถามวันที่เจาะจง → คะแนนวันนั้นขึ้นก่อน ไม่ให้โดนตัดท้าย
    const parts = askedDates(message, now).length ? [days, planner.text] : [planner.text, days];
    return parts.filter(Boolean).join("\n\n");
  }

  // คำถามที่ต้องการจังหวะเจาะจง (วันดี/ตัดสินใจ/เมื่อไหร่/อีกเดือนสองเดือน) → วันจริง + ยามมงคล
  if (wantCalendar) {
    const calendar = await fetchPersonalDayCalendar(origin, { rawInput, message });
    if (calendar) {
      return calendar;
    }
    // ไม่มีข้อมูลปฏิทิน → ตกไปใช้ seam ปกติ
  }

  // จังหวะชีวิตที่ไม่ได้ระบุปี → บท 12 ของ Your Life Code
  const lifeSpan = LIFE_SPAN_RE.test(message ?? "") || timeframe === "period";
  const namesYear = timeframe === "this_year" || timeframe === "next_year" || timeframe === "in_n_years";
  if (chart && !namesYear && (lifeSpan || topicId === TIME_TOPIC_ID)) {
    const nowPeriod = periodTextOfYear(chart.input, Number(bangkokDate(now).slice(0, 4)));
    if (topicId === TIME_TOPIC_ID || LIFE_SPAN_RE.test(message ?? "") || !nowPeriod) {
      return lifetimeChatText(chart.input);
    }
    // "ช่วงนี้การเงินเป็นไง" → ช่วงวัยปัจจุบัน + บทที่ถาม
    const chapter = await fetchNewdataChapterReading(origin, { topicId, rawInput, pick: { message } });
    return [`【ช่วงวัยปัจจุบัน】\n${nowPeriod}`, cutAt(chapter, 2200)].filter(Boolean).join("\n\n");
  }

  return groundOneTopic(origin, topicId, timeframe, rawInput, calculatedState, anonId);
}
