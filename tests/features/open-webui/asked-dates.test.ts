import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { askedDates, bangkokToday, isoOf } from "@/features/open-webui/asked-dates";
import { fetchGroundedReading, needsPersonalDayCalendar } from "@/features/open-webui/reading-bridge";
import { type RawInputValue } from "@/lib/bazi/schema-types";

const NOW = new Date("2026-12-26T05:00:00Z"); // เที่ยงวันไทย

describe("askedDates", () => {
  test.each([
    ["วันที่ 19 มกราคม 2570 ดีไหม", ["2027-01-19"]],
    ["19 ม.ค. 70 เหมาะไหม", ["2027-01-19"]],
    ["๑๙ มกราคม ๒๕๗๐", ["2027-01-19"]],
    ["19 มกราคม 10 โมง", ["2027-01-19"]],
    ["19/1/2570 กับ 2027-02-03", ["2027-01-19", "2027-02-03"]],
    ["20 ธันวาคม เป็นยังไง", ["2026-12-20"]],
    ["แล้ววันที่ 19 ล่ะ", ["2027-01-19"]],
    ["วันที่ 28 ล่ะ", ["2026-12-28"]],
    ["19-21 มกราคม", ["2027-01-19", "2027-01-20", "2027-01-21"]],
    ["19 หรือ 25 มกราคม", ["2027-01-19", "2027-01-25"]],
    ["จะเกิดอะไรขึ้นวันที่ 19 มค", ["2027-01-19"]],
    // 26 ธ.ค. 2569 เป็นวันเสาร์
    ["วันศุกร์นี้ไปสมัครงานดีไหม", ["2027-01-01"]],
    ["เสาร์นี้", ["2026-12-26"]],
    ["เสาร์หน้า", ["2027-01-02"]],
    ["พุธหน้า", ["2026-12-30"]],
    ["วันอาทิตย์ที่จะถึง", ["2026-12-27"]],
    ["เสาร์อาทิตย์หน้า", ["2027-01-02", "2027-01-03"]],
    ["มะรืนนี้ดีไหม", ["2026-12-28"]],
  ])("%s", (message, expected) => {
    expect(askedDates(message, NOW)).toEqual(expected);
  });

  test.each([
    "เกิดวันที่ 3 มกราคม 2532", "เกิด 3 มกราคม", "วันที่ 31 กุมภาพันธ์ 2570", "เปิด 24/7 ไหม",
    "ปี 2570 เป็นยังไง", "มี 19 คน", "เขียน 5 สคริปต์", "อาทิตย์นี้ดวงเป็นไง", "อาทิตย์หน้าดีไหม", "เล่าเรื่องนิสัยฉันหน่อย", "",
  ])("no date: %s", (message) => {
    expect(askedDates(message, NOW)).toEqual([]);
  });

  test("today is the Thai day while UTC is still on yesterday", () => {
    expect(isoOf(bangkokToday(new Date("2026-12-31T18:30:00Z")))).toBe("2027-01-01");
  });
});

describe("fetchGroundedReading — a named date", () => {
  const person = { birthDate: "1989-01-03", birthTime: "08:45", gender: "ชาย", province: "จันทบุรี" } as RawInputValue;
  // ทุกวันได้ 80% ยกเว้นวันที่ 19 ได้ 40.12% (ไม่มีทางติดวันเด่น)
  const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
    const { month } = JSON.parse(init.body as string) as { month: string };
    const days = Array.from({ length: 28 }, (_, i) => ({
      date: `${month}-${String(i + 1).padStart(2, "0")}`,
      overallPercent: i + 1 === 19 ? 40.12 : 80,
      grade: i + 1 === 19 ? "C-" : "A",
      dayClash: i + 1 === 19,
    }));
    return { ok: true, json: async () => ({ days }) } as unknown as Response;
  });
  const ask = (message: string) =>
    fetchGroundedReading("http://localhost", { topicId: "turning_points", timeframe: "none", rawInput: person, message });

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test("its own score is attached even when it is not a top day", async () => {
    expect(needsPersonalDayCalendar("19 มกราคม 2570 เป็นยังไง", "none")).toBe(true);
    const text = await ask("19 มกราคม 2570 เป็นยังไง");
    expect(text).toMatch(/วันที่ถาม \(19 มกราคม 2570\): เหมาะ 40\.12% เกรด C- · วันชงดิถี/);
    expect(text).toContain("ห้ามบอก %");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("a month outside this and next month is loaded too, without adding its top days", async () => {
    const text = await ask("19 มีนาคม 2570 เหมาะไหม");
    expect(text).toContain("วันที่ถาม (19 มีนาคม 2570): เหมาะ 40.12%");
    expect(text).not.toContain("เดือนมีนาคม 2570");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  test("after midnight in Thailand, today is the Thai day and month", async () => {
    vi.setSystemTime(new Date("2026-12-31T18:30:00Z"));
    const text = await ask("วันไหนดี");
    expect(text).toContain("วันนี้ (1 มกราคม 2570)");
    expect(text).toContain("พรุ่งนี้ (2 มกราคม 2570)");
    expect(text).toContain("เดือนมกราคม 2570 (เดือนนี้)");
    expect(text).toContain("เดือนกุมภาพันธ์ 2570 (เดือนหน้า)");
  });

  test("next month at the end of the year is in the next Buddhist year, and no CE date is sent", async () => {
    vi.setSystemTime(new Date("2026-12-29T06:41:00Z"));
    const text = (await ask("วันไหนดี"))!;
    expect(text).toContain("เดือนมกราคม 2570 (เดือนหน้า)");
    expect(text).not.toMatch(/20\d\d-\d\d|202\d/);
  });

  test("days that have passed are not offered as this month's good days", async () => {
    vi.setSystemTime(new Date("2026-12-20T06:41:00Z"));
    const text = (await ask("เดือนนี้เหลือวันไหนดี"))!;
    const days = [...text.matchAll(/^- (\d+) ธันวาคม 2569/gm)].map((m) => Number(m[1]));
    expect(days.length).toBeGreaterThan(0);
    expect(Math.min(...days)).toBeGreaterThanOrEqual(20);
  });
});
