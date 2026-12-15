import { describe, expect, test } from "vitest";

import { buildAlmanacDay } from "@/lib/bazi/almanac/almanac-engine";
import { computeDayPercent, roundHalfEven1 } from "@/lib/bazi/almanac/day-percent";

import fixture from "./fixtures/day-percent-2570.json";

type Row = { date: string; y: string; m: string; d: string; pct: number; parts: [number, number, number]; hours: number[] };
const ROWS = fixture as Row[];

// สูตร % ของวันชุดใหม่ (ซินแสนุ้ย 15 ธ.ค. 2569) — เทียบกับ ปฏิทินมูเมท2570_สำหรับDev.xlsx ทั้งปี
describe("day percent (สูตรปฏิทินมูเมท 2570)", () => {
  test("ปัดครึ่งเข้าหาเลขคู่", () => {
    expect(roundHalfEven1(61.25)).toBe(61.2);
    expect(roundHalfEven1(63.75)).toBe(63.8);
    expect(roundHalfEven1(56.837)).toBe(56.8);
  });

  test("สูตรตรง Excel ครบ 365 วัน + 4,380 ยาม (จากเสาใน Excel)", () => {
    expect(ROWS.length).toBe(365);
    for (const r of ROWS) {
      const p = computeDayPercent(r.y, r.m, r.d);
      expect([p.monthYear, p.dayMonth, p.dayDay], r.date).toEqual(r.parts);
      expect(p.pct, r.date).toBe(r.pct);
      expect(p.hours.map((h) => h.pct), r.date).toEqual(r.hours);
    }
  });

  test("engine: dayPercent + universal ของทุกวันปี 2570 ตรง Excel (รวมวันเข้าสารท)", () => {
    for (const r of ROWS) {
      const [y, m, d] = r.date.split("-").map(Number);
      const day = buildAlmanacDay(y, m, d);
      expect(day.dayPercent.pct, r.date).toBe(r.pct);
      expect(day.universal.score, r.date).toBe(Math.round(r.pct));
    }
  });
});
