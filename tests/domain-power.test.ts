import { describe, expect, test } from "vitest";

import { DomainPowerSchema } from "@/lib/bazi/schema-types";
import { classifyDomainPowerBand, computeDomainPower } from "@/lib/bazi/symbolic-engine.domain-power";

const p = (gz: string) => ({ stem: gz[0], branch: gz[1] });

describe("domain-power (สูตรช่อง 3B ของเล่ม Planner Ver1)", () => {
  test.each([
    [0.0, "very-weak"],
    [0.19, "very-weak"],
    [0.2, "weak"],
    [0.45, "balanced"],
    [0.6, "strong"],
    [0.85, "very-strong"],
    [1.0, "very-strong"],
  ])("coefficient %s -> %s", (coeff, band) => {
    expect(classifyDomainPowerBand(coeff)).toBe(band);
  });

  test("ผลผ่าน schema และคะแนนเป็นจำนวนเต็ม", () => {
    const r = computeDomainPower({ year: p("辛酉"), month: p("辛卯"), day: p("甲午"), hour: p("己巳") });
    expect(() => DomainPowerSchema.parse(r)).not.toThrow();
    for (const s of Object.values(r)) expect(Number.isInteger(s.score)).toBe(true);
  });

  test("ไม่ทราบเวลาเกิด → สกิลเรียนรู้เป็น null ไม่ใช่เลขจากยามสมมุติ", () => {
    const r = computeDomainPower({ year: p("辛酉"), month: p("辛卯"), day: p("甲午"), hour: null });
    expect(r.learning).toEqual({ score: null, coefficient: null, band: null, basis: [] });
    expect(() => DomainPowerSchema.parse(r)).not.toThrow();
  });
});
