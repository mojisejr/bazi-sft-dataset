import { describe, expect, test } from "vitest";

import { adviceParagraphs } from "@/lib/bazi/ylc/advice";
import { cautionParagraphs } from "@/lib/bazi/ylc/cautions";
import type { YlcChart } from "@/lib/bazi/ylc/chart";
import { elementStoryKey, judgeElements } from "@/lib/bazi/ylc/elements";
import { readStars } from "@/lib/bazi/ylc/stars";

import reviewed from "./fixtures/ylc-ch1-reviewed.json";

const chartOf = (gz: readonly string[]): YlcChart =>
  (["ยาม", "วัน", "เดือน", "ปี"] as const).map((name, i) => ({
    name, stem: gz[i]![0]!, branch: gz[i]![1]!,
  })) as unknown as YlcChart;

const LEVEL: Record<string, string> = {
  อ่อนเกินไป: "very-weak", อ่อนแอ: "weak", สมดุล: "balanced", แข็งแรง: "strong", แข็งแรงเกินไป: "very-strong",
};

// ดวงทดสอบของซินแสนุ้ย (Your Life Code บทที่ 1)
describe("ข้อ 8 ธาตุแข็ง/อ่อน", () => {
  // ลำดับผล: ไม้ ไฟ ดิน ทอง น้ำ
  test.each([
    ["甲午 丙辰 戊寅 庚午", "WSSWW"],
    ["壬辰 丁酉 丁卯 庚戌", "WSSSW"],
    ["甲辰 辛巳 壬子 戊午", "WWSWS"],
    ["甲申 乙酉 丙辰 辛丑", "WWSSS"],
    ["丙子 甲戌 己亥 己酉", "SWSSS"],
    ["己未 己酉 丁卯 丁未", "WSSSW"],
    ["癸亥 壬子 甲寅 己卯", "SSWWS"],
    ["丁卯 庚子 乙亥 壬午", "SSWWS"],
  ])("%s", (gz, want) => {
    expect(judgeElements(chartOf(gz.split(" "))).map((s) => (s ? "S" : "W")).join("")).toBe(want);
  });

  test("ธาตุดิถีเปลี่ยนเป็นด้านมืดเมื่อแข็ง/อ่อนเกินไป และเมื่อธาตุแม่ล้น", () => {
    const c = chartOf(["甲午", "丙辰", "戊寅", "庚午"]);
    expect(elementStoryKey(c, "strong")).toBe("丙|WSSWW");
    expect(elementStoryKey(c, "very-strong")).toBe("丙|WHSWW");
    expect(elementStoryKey(c, "very-weak")).toBe("丙|WLSWW");
    expect(elementStoryKey(chartOf(["壬子", "乙亥", "癸亥", "壬子"]), "very-strong")).toMatch(/^乙\|L/);
  });
});

describe("ข้อ 9 ดาวพิเศษ", () => {
  test.each(reviewed.stars.map((t) => [t.name, t] as const))("%s", (_n, t) => {
    const gender = t.sex === "ชาย" ? "male" : t.sex === "หญิง" ? "female" : undefined;
    const got = readStars(chartOf(t.chart_hour_day_month_year), gender);
    const key = (s: string, w: string) => `${s} ${w}`;
    expect(got.hits.map((h) => key(h.star, h.where)).sort()).toEqual(t.result.map(([s, w]) => key(s!, w!)).sort());
    expect(got.readings.every((r) => r.text.length > 20 && !/undefined|\{/.test(r.text))).toBe(true);
  });
});

describe("ข้อ 10 สิ่งพึงระวัง", () => {
  test.each(reviewed.cautions.map((t) => [t.name, t] as const))("%s", (_n, t) => {
    expect(cautionParagraphs(chartOf(t.chart_hour_day_month_year))).toEqual(t.paragraphs);
  });
});

describe("ข้อ 11 ข้อเสนอแนะ", () => {
  test.each(reviewed.advice.map((t) => [t.name, t] as const))("%s", (_n, t) => {
    expect(adviceParagraphs(chartOf(t.chart_hour_day_month_year), LEVEL[t.level]!)).toEqual(t.paragraphs);
  });
});
