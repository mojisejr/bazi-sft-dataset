import { createHash } from "node:crypto";

import { describe, expect, test } from "vitest";

import { needsPersonalDayCalendar } from "@/features/open-webui/reading-bridge";
import { asksPlannerWorship, plannerAsk, plannerChatText, plannerWorshipText } from "@/lib/bazi/planner2570/chat";
import content from "@/lib/bazi/planner2570/content/planner-2570.json";
import { plannerMonths, plannerWorship, plannerYear } from "@/lib/bazi/planner2570/reading";
import { extractChartFacts } from "@/lib/bazi/newdata-lookup";
import type { YlcChart } from "@/lib/bazi/ylc/chart";
import samples from "./fixtures/planner2570-samples.json";

const NAMES = ["ยาม", "วัน", "เดือน", "ปี"];
const chartOf = (text: string): YlcChart =>
  text.split(" ").map((p, i) => ({ name: NAMES[i]!, stem: p[0]!, branch: p[1]! })) as unknown as YlcChart;
const DEC = new Date("2026-12-25T05:00:00Z");
const months = (index: number[]) => ({ kind: "months", index });

describe("Planner 2570 ตรงกับไฟล์ตัวอย่างผลของซินแส", () => {
  test.each(samples)("$chart", (s) => {
    const chart = chartOf(s.chart);
    const y = plannerYear(chart, "weak"); // ซินแสกำหนดระดับ "อ่อน" ให้ทั้งสองดวง
    const m = plannerMonths(chart).map((x) => ({ start: x.start, heavy: x.heavy.join(" · "), advice: x.advice }));
    expect(y.heavy).toBe(s.heavy);
    expect(m.map((x) => x.heavy)).toEqual(s.monthHeavy);
    expect(plannerWorship(s.chart.at(-1)!, s.ascendant, "male").map((w) => [w.row, w.title, w.places])).toEqual(s.worship);
    // ข้อความครบทุกช่อง (9 เรื่อง × ปี + 13 เดือน) ต้องเท่ากันทุกตัวอักษร
    const body = JSON.stringify({
      year: { motto: y.motto, heavy: y.heavy, advice: y.advice, effect: y.force.effect, do: y.force.do, dont: y.force.dont },
      months: m,
    });
    expect(createHash("sha256").update(body).digest("hex")).toBe(s.sha256);
  });

  test("ครบทุกดิถีและไม่มีอักษรจีนในข้อความที่ส่งให้ลูกค้า", () => {
    const pairs = Array.from({ length: 60 }, (_, i) => "甲乙丙丁戊己庚辛壬癸"[i % 10]! + "子丑寅卯辰巳午未申酉戌亥"[i % 12]!);
    for (let i = 0; i < 60; i += 1) {
      const chart = chartOf([pairs[(i * 7 + 3) % 60], pairs[i], pairs[(i * 11 + 5) % 60], pairs[(i * 13 + 1) % 60]].join(" "));
      for (const level of ["weak", "balanced", "very-strong"]) {
        const text = [
          plannerChatText(chart, level, { kind: "year" }, "turning_points"),
          ...plannerMonths(chart).map((_, k) => plannerChatText(chart, level, { kind: "months", index: [k] }, "turning_points")),
          plannerWorshipText(chart, "子丑寅卯辰巳午未申酉戌亥"[i % 12]!, i % 2 ? "male" : "female"),
        ].join("\n");
        expect(text).not.toMatch(/[\u4e00-\u9fff\uf900-\ufaff]|undefined|null/);
      }
    }
    expect(content.version).toMatch(/^Ver/);
  });
});

describe("คำถามไหนใช้ Planner", () => {
  test.each([
    ["ปีหน้าดวงเป็นยังไง", "none", { kind: "year" }],
    ["การงานเป็นไง", "next_year", { kind: "year" }],
    ["ปี ๒๕๗๐ การเงินเป็นไง", "none", { kind: "year" }],
    ["ปีหน้าเดือนไหนต้องระวัง", "next_year", { kind: "year" }],
    ["เดือนมีนาคมปีหน้าการงานเป็นไง", "next_year", months([2])],
    ["มิ.ย. 70 เป็นไง", "none", months([5])],
    ["ช่วงมกราคมกับกุมภาพันธ์เป็นไง", "none", months([0, 1])],
    ["ม.ค. 2571 เป็นไง", "none", months([12])],
    ["เดือนหน้าเป็นไง", "none", months([0])],
    ["อีก 3 เดือนเป็นไง", "none", months([2])],
    ["ปีนี้เป็นไง", "this_year", null],
    ["เดือนนี้เป็นไง", "this_month", null],
    ["ปี 2575 เป็นไง", "in_n_years", null],
    ["เกิด 5 เมษายน 2523 นิสัยเป็นไง", "none", null],
    ["คนราศีมีนเป็นไง", "none", null],
    ["มีคนมาชอบไหม", "none", null],
  ])("%s (%s)", (message, timeframe, expected) => {
    expect(plannerAsk(message, timeframe, DEC)).toEqual(expected);
  });

  test("ในปี 2570 คำว่า ปีนี้/เดือนนี้ ก็ใช้ Planner และเดือนเปลี่ยนตามรอบของ Planner", () => {
    expect(plannerAsk("ปีนี้เป็นไง", "this_year", new Date("2027-05-20T05:00:00Z"))).toEqual({ kind: "year" });
    expect(plannerAsk("เดือนนี้เป็นไง", "this_month", new Date("2027-06-02T05:00:00Z"))).toEqual(months([4]));
    expect(plannerAsk("เดือนนี้เป็นไง", "this_month", new Date("2027-06-06T05:00:00Z"))).toEqual(months([5]));
    expect(plannerAsk("เดือนนี้เป็นไง", "this_month", new Date("2028-02-10T05:00:00Z"))).toBeNull();
  });

  test("ปฏิทินรายวันแนบเฉพาะเมื่อถามถึงวันจริง", () => {
    expect(needsPersonalDayCalendar("ปีหน้าควรระวังอะไร", "next_year", DEC)).toBe(false);
    expect(needsPersonalDayCalendar("มีนาคมปีหน้าควรระวังอะไร", "none", DEC)).toBe(false);
    expect(needsPersonalDayCalendar("มีนาคมปีหน้าวันไหนดี", "none", DEC)).toBe(true);
    expect(needsPersonalDayCalendar("ชีวิตช่วงไหนดีที่สุด", "period", DEC)).toBe(false);
    expect(needsPersonalDayCalendar("ควรเซ็นสัญญาเมื่อไหร่", "none", DEC)).toBe(true);
  });

  test("ปีชง/ไหว้ประจำปี", () => {
    expect(asksPlannerWorship("แก้ชงที่ไหนดี", null, DEC)).toBe(true);
    expect(asksPlannerWorship("ปีนี้ปีชงไหม", null, DEC)).toBe(false);
    expect(asksPlannerWorship("ไหว้อะไรดี", null, DEC)).toBe(false);
    expect(asksPlannerWorship("ปีหน้าไหว้อะไรดี", { kind: "year" }, DEC)).toBe(true);
    expect(plannerWorshipText(chartOf("丙辰 戊申 庚辰 辛丑"), "酉", "female")).toContain("ชงตรงกับปี 2570\n");
  });
});

test("แชทส่งเพศเป็นคำไทย ต้องอ่านเป็นเพศเดียวกับหน้าเว็บ", () => {
  const p = { stem: "甲", branch: "子" };
  const state = { dayMaster: "甲", fourPillars: { year: p, month: p, day: p, hour: p } } as never;
  const genderOf = (g: string) => extractChartFacts(state, g).gender;
  expect(["หญิง", "ผู้หญิง", "Female"].map(genderOf)).toEqual(["female", "female", "female"]);
  expect(["ชาย", "ผู้ชาย", "male"].map(genderOf)).toEqual(["male", "male", "male"]);
});
