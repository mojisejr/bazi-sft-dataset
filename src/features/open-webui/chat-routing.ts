// Deterministic chat routing helpers (CIEL mumate-home-v3-001 slice 23, owner 2026-12-05). PURE.
//
// 1. extractThaiPhone — pulls a Thai mobile number out of the member's message for the phone reading.
//    The earlier pattern (0\s?\d…) expected 0 + 1 digit + 3 + 4 = 9 digits, so a 10-digit mobile written as one run
//    matched only its first 9 digits and was rejected, and a number written with dashes or spaces never matched:
//    every phone question was answered with "please type your number again".
// 2. shouldReadDays — a question about choosing a day or a ฤกษ์ must be answered from the chart's real days.
//    The model's triage sometimes files it under card_reading, and the answer then came from cards with no date.

import { askedDates } from "@/features/open-webui/asked-dates";

/** A Thai mobile number (10 digits from 0, or 66 + 9 digits), with or without dashes/spaces; null when none. */
export function extractThaiPhone(msg: string): string | null {
  const m = msg.match(/(?<!\d)(?:0\d{2}[\s-]?\d{3}[\s-]?\d{4}|0\d[\s-]?\d{4}[\s-]?\d{4}|66\d{9})(?!\d)/);
  if (!m) return null;
  const d = m[0].replace(/\D/g, "");
  return d.length >= 10 ? d : null;
}

// Choosing a day: "วันไหนดี", "วันดี", "วันมงคล", "ฤกษ์", "วันที่ดี", "ดีสุด". A bare "มงคล" is not enough:
// "สีมงคล" / "เลขมงคล" ask for a colour or a number, not a day.
const DAY_CHOICE_RE = /วันไหน|วันดี|วันมงคล|ฤกษ์|วันที่ดี|ดีสุด/;
// A named day ("แล้ววันที่ 23 ล่ะ", "19 มกราคม เหมาะกี่เปอร์เซ็นต์") asked about as a day for the member. A date that is only
// mentioned in passing does not count.
const DAY_FIT_RE = /ดีไหม|ดีมั้ย|ดีมั๊ย|เหมาะ|เปอร์เซ็น|%|ดวง|คะแนน|เกรด|ล่ะ|ละครับ|ละคะ|ยังไง|อย่างไร|เป็นไง/;
// The member asked for cards or a เซียมซี by name: that request wins.
const EXPLICIT_CARDS_RE = /เปิดไพ่|จับไพ่|ขอไพ่|ดูไพ่|เซียมซี|เสี่ยงทาย|เสี่ยงเซียม/;

export function isDayChoiceQuestion(message?: string | null): boolean {
  return typeof message === "string" && DAY_CHOICE_RE.test(message);
}

function isNamedDayQuestion(message: string): boolean {
  return DAY_FIT_RE.test(message) && askedDates(message).length > 0;
}

/** true when triage filed a day-choice or named-day question away from the chart and nothing asked for cards by name */
export function shouldReadDays(message: string | null | undefined, topicId: string): boolean {
  if (typeof message !== "string") return false;
  if (EXPLICIT_CARDS_RE.test(message)) return false;
  if (!isDayChoiceQuestion(message) && !isNamedDayQuestion(message)) return false;
  return topicId === "card_reading" || topicId === "off_topic" || topicId === "chit_chat";
}

// ชื่อแถบสกิลบนหน้า "ดวงของฉัน" → บทที่ตอบเรื่องนั้น
const SKILL_TOPICS: ReadonlyArray<readonly [RegExp, string]> = [
  [/สกิล\s?(?:การ)?(?:เรียกทรัพย์|เงิน|ทรัพย์)/, "wealth_and_investment"],
  [/ตัวท[็๊]?อป|สกิล\s?(?:การ)?งาน/, "career_potential"],
  [/สกิล\s?(?:อินฟลู|เพื่อน)/, "friends_foes"],
  [/สกิล\s?(?:การ)?เรียน/, "education"],
  [/สกิล(?:ของ)?(?:ผม|ฉัน|หนู|เรา|ดิฉัน)|คะแนนสกิล|แถบสกิล/, "chart_foundation"],
];

/**
 * The chart topic for a question about the member's own skill bars, when triage filed it away from the chart
 * (the bar names are the app's own words, so the model may read them as small talk). null = leave triage alone.
 */
export function skillScoreTopic(message: string | null | undefined, topicId: string): string | null {
  if (typeof message !== "string" || EXPLICIT_CARDS_RE.test(message)) return null;
  if (topicId !== "card_reading" && topicId !== "off_topic" && topicId !== "chit_chat") return null;
  return SKILL_TOPICS.find(([re]) => re.test(message))?.[1] ?? null;
}

/** the chart topic that answers "which day" with real days (reading-bridge sends it to the time seam) */
export const DAY_CHOICE_TOPIC_ID = "turning_points";
