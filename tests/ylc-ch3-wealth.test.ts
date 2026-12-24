/**
 * Your Life Code บทที่ 3 — เทียบข้อความกับ 9 ดวงที่ซินแสนุ้ยตรวจแล้ว (ch3-fortune.json, 2026-12-22)
 */
import { describe, expect, test } from "vitest";

import { toYlcChart } from "@/lib/bazi/ylc/chart";
import { YLC_DEFAULTS } from "@/lib/bazi/ylc/defaults";
import { isWealthStrong } from "@/lib/bazi/ylc/elements";
import { wealthChapter, type WealthChapter } from "@/lib/bazi/ylc/wealth";
import reviewed from "./fixtures/ylc-ch3-reviewed.json";

const LEVEL_ID: Record<string, string> = {
  อ่อนเกินไป: "very-weak",
  อ่อนแอ: "weak",
  สมดุล: "balanced",
  แข็งแรง: "strong",
  แข็งแรงเกินไป: "very-strong",
};
const SECTION: Record<keyof WealthChapter, string> = {
  invest: "3.2.1 ",
  fortune: "3.2.2 ",
  business: "3.3 ",
  customers: "3.4 ",
  spending: "3.5 ",
  leaks: "3.6.1 ",
  hits: "3.6.2 ",
  advice: "3.7 ",
};

test("3.1 ภาพรวม", () => {
  expect(YLC_DEFAULTS.ylc_wealth_intro!.ทุกคน!.text).toBe(reviewed[0]!.chapter[0]!.text.normalize("NFC"));
});

describe.each(reviewed)("$name", (c) => {
  const positions = ["hour", "day", "month", "year"];
  const chart = toYlcChart(
    c.pillars_hour_day_month_year.map((p, i) => ({ position: positions[i]!, stem: p[0]!, branch: p[1]! })),
  )!;
  const got = wealthChapter(chart, LEVEL_ID[c.level]!);

  test("ลาภแข็ง/อ่อน", () => expect(isWealthStrong(chart)).toBe(c.wealth_strong));

  test.each(Object.entries(SECTION))("%s", (key, heading) => {
    const expected = c.chapter.find((s) => s.heading.startsWith(heading))!.text;
    expect(got[key as keyof WealthChapter]).toBe(expected.normalize("NFC"));
  });
});
