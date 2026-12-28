import { describe, expect, test } from "vitest";

import { pillarsForDate } from "@/lib/bazi/almanac/almanac-engine";
import { buildManVsDay, buildManVsDayYear } from "@/lib/bazi/manvsday";
import type { DayPillar } from "@/lib/bazi/pair-types";
import { computeDomainPower } from "@/lib/bazi/symbolic-engine.domain-power";
import { luckScorer } from "@/lib/bazi/ver1-scores";

import fixture from "./fixtures/ver1-scores.json";

// ค่าอ้างอิงมาจากโค้ดที่พิมพ์เล่ม Planner (planner-canva/ver1) — ดวงสมมุติ 3 ดวง:
// ไม่ทราบเวลาเกิด · ดวงปกติ · ดวงที่ไม่มีลาภให้คำนวณ. เว็บต้องได้เลขเดียวกับเล่มทุกค่า
type Case = {
  pillars: { year: string; month: string; day: string; hour: string | null };
  skills: Record<"wealth" | "career" | "friends" | "learning", number | null>;
  luck: Record<string, number>;
  days2027: number[];
};
const CASES = fixture as unknown as Case[];
const p = (gz: string): DayPillar => ({ stem: gz[0], branch: gz[1] });
const chartOf = (c: Case) => ({
  year: p(c.pillars.year), month: p(c.pillars.month), day: p(c.pillars.day), hour: c.pillars.hour ? p(c.pillars.hour) : null,
});

describe("คะแนนหน้าเว็บ = คะแนนในเล่ม Planner Ver1", () => {
  test("ชุดอ้างอิงครอบทั้งดวงไม่ทราบเวลา และดวงที่ไม่มีลาภ", () => {
    expect(CASES.some((c) => c.pillars.hour === null)).toBe(true);
    expect(CASES.some((c) => c.pillars.hour !== null && c.skills.wealth === null)).toBe(true);
  });

  test.each(CASES.map((c) => [c.pillars.day, c] as const))("ดวง %s: % รายวันครบ 365 วันของปี 2027", (_d, c) => {
    const chart = chartOf(c);
    const timeUnknown = chart.hour === null;
    // API ได้ยามสมมุติมาเสมอเมื่อไม่ทราบเวลา — ต้องไม่มีผลต่อเลข
    const pillars = { ...chart, hour: chart.hour ?? p("甲子") };
    const year = buildManVsDayYear(pillars, pillars.day, 2027, undefined, { timeUnknown });
    expect(year.months.flatMap((m) => m.days.map((d) => d.overallPercent))).toEqual(c.days2027);
  }, 60_000);

  test.each(CASES.map((c) => [c.pillars.day, c] as const))("ดวง %s: 4 สกิล และคะแนนวัยจร", (_d, c) => {
    const power = computeDomainPower(chartOf(c));
    expect({
      wealth: power.wealth.score, career: power.career.score, friends: power.friends.score, learning: power.learning.score,
    }).toEqual(c.skills);
    const score = luckScorer(chartOf(c));
    expect(Object.fromEntries(Object.keys(c.luck).map((s) => [s, score(s)]))).toEqual(c.luck);
  });
});

describe("ป้ายวัน และคะแนนรายด้าน", () => {
  const c = CASES.find((x) => x.pillars.hour !== null) as Case;
  const pillars = { ...chartOf(c), hour: p(c.pillars.hour as string) };

  test("วันชงดิถี = ระวังเสมอ แม้ % สูง · ต่ำกว่า 40 = ระวัง · 60 ขึ้นไป = ดี", () => {
    let clashSeen = 0;
    for (let d = 1; d <= 31; d += 1) {
      const r = buildManVsDay(pillars, pillars.day, 2027, 1, d);
      const pct = r.overallPercent as number;
      clashSeen += r.dayClash ? 1 : 0;
      expect(r.verdict).toBe(r.dayClash || pct < 40 ? "caution" : pct >= 60 ? "good" : "neutral");
    }
    expect(clashSeen).toBeGreaterThan(0);
  });

  test("ไม่ทราบเวลาเกิด → ด้านที่ใช้เสายามเป็น null อีก 3 ด้านยังมีคะแนน", () => {
    const r = buildManVsDay(pillars, pillars.day, 2027, 1, 1, undefined, { timeUnknown: true });
    expect(r.facets.filter((f) => f.percent === null).map((f) => f.ourPos)).toEqual(["hour"]);
  });

  test("ใช้กับปีอื่นได้ (สูตรไม่ผูกกับปี 2570)", () => {
    for (const y of [2025, 2026, 2030]) {
      const r = buildManVsDay(pillars, pillars.day, y, 2, 4);
      expect(r.dayGanzhi).toBe(pillarsForDate(y, 2, 4).dayPillar.ganzhi);
      expect(r.overallPercent).toBeGreaterThan(0);
      expect(r.overallPercent).toBeLessThanOrEqual(100);
    }
  });
});
