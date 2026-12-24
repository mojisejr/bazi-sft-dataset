import { describe, expect, test } from "vitest";

import { classifyOperatorStrengthScore } from "@/lib/bazi/constants/operator-strength";
import { RawInputSchema } from "@/lib/bazi/schema-types";
import { calculateBaziChart } from "@/lib/bazi/symbolic-engine";

import { createTestKnowledgeRepository } from "./helpers/bazi-test-knowledge-repository";

// ดวงจากเอกสาร "your life code" ฉบับเดิม — ระดับที่คาดคือผลของสูตร % ใหม่ (ซินแสนุ้ย ธ.ค. 2026)
// 2 ดวงได้ระดับต่างจากเอกสารเดิม (วงเล็บใน label คือที่เอกสารเดิมเขียน)
const LABELED = [
  { label: "สิริกัญญา 壬 (doc: แข็งมาก)", d: "1980-06-28", t: "18:00", g: "female" as const, band: "สมดุล" },
  { label: "กัญญารัตน์ 甲 (doc: อ่อน)", d: "2002-12-02", t: "11:30", g: "female" as const, band: "ดวงอ่อน" },
  { label: "เจ้าชะตา B 庚 (doc: อ่อน)", d: "1999-06-17", t: "15:25", g: "female" as const, band: "ดวงอ่อน" },
  { label: "ชัยธรณ์ 壬 (อ่อน)", d: "1981-03-15", t: "12:00", g: "male" as const, band: "ดวงอ่อน" },
  { label: "เกศสรินทร์ 甲 (doc: สมดุล)", d: "1995-01-23", t: "02:10", g: "female" as const, band: "ดวงอ่อน" },
] as const;

describe("strength band — labeled dataset (your life code)", () => {
  test.each(LABELED)("$label", async (chart) => {
    const repository = createTestKnowledgeRepository();
    const result = await calculateBaziChart(
      RawInputSchema.parse({
        birthDate: chart.d, birthTime: chart.t, gender: chart.g,
        province: "Bangkok", calendarSystem: "solar", timezone: "Asia/Bangkok",
      }),
      repository,
    );

    expect(classifyOperatorStrengthScore(result.strengthScore).label).toBe(chart.band);
  });
});
