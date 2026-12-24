import { describe, expect, test } from "vitest";

import { classifyOperatorStrengthScore } from "@/lib/bazi/constants/operator-strength";
import { resolveCanonicalTwelveQiStage } from "@/lib/bazi/pillar-display";
import { resolveBranchInteractionEffects } from "@/lib/bazi/symbolic-engine.interactions";
import { buildStrengthScoreExplainable } from "@/lib/bazi/symbolic-engine.strength";

import ch2 from "./fixtures/ylc-ch2-reviewed.json";
import ch3 from "./fixtures/ylc-ch3-reviewed.json";

// ดวงที่ซินแสนุ้ยตรวจแล้วในไฟล์ Your Life Code (บทที่ 2 = 12 ดวง มีคะแนน · บทที่ 3 = 9 ดวง มีระดับ)
const LEVEL: Record<string, string> = {
  อ่อนเกินไป: "very-weak", อ่อนแอ: "weak", สมดุล: "balanced", แข็งแรง: "strong", แข็งแรงเกินไป: "very-strong",
};

function strengthOf([hour, day, month, year]: string[]) {
  const p = (gz: string) => ({ stem: gz[0]!, branch: gz[1]! });
  const pillars = { hour: p(hour!), day: p(day!), month: p(month!), year: p(year!) } as Parameters<
    typeof buildStrengthScoreExplainable
  >[1];
  const dm = pillars.day.stem;
  const stage = (b: string) => resolveCanonicalTwelveQiStage(dm, b);
  return buildStrengthScoreExplainable(
    dm,
    pillars,
    { hour: stage(pillars.hour.branch), day: stage(pillars.day.branch), month: stage(pillars.month.branch), year: stage(pillars.year.branch) },
    resolveBranchInteractionEffects(pillars),
  ).value;
}

describe("กำลังดิถี ตรงดวงที่ซินแสตรวจ (Your Life Code)", () => {
  test.each(ch2.map((t) => [Object.values(t.chart).join(" "), t] as const))("บทที่ 2 %s", (_label, t) => {
    const score = strengthOf([t.chart.hour, t.chart.day, t.chart.month, t.chart.year]);
    expect(score).toBe(t.score);
    expect(classifyOperatorStrengthScore(score).id).toBe(LEVEL[t.level]);
  });

  test.each(ch3.map((t) => [t.name, t] as const))("บทที่ 3 %s", (_label, t) => {
    expect(classifyOperatorStrengthScore(strengthOf(t.pillars_hour_day_month_year)).id).toBe(LEVEL[t.level]);
  });
});
