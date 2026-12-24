import { describe, expect, test } from "vitest";

import { careerElementsTh } from "@/lib/bazi/constants/career-finance-table";

import reviewed from "./fixtures/ylc-ch2-reviewed.json";

const LEVEL: Record<string, string> = {
  อ่อนเกินไป: "very-weak", อ่อนแอ: "weak", สมดุล: "balanced", แข็งแรง: "strong", แข็งแรงเกินไป: "very-strong",
};

// 12 ดวงที่ซินแสนุ้ยตรวจแล้ว (Your Life Code บทที่ 2)
describe("อาชีพถูกดวง/ไม่ถูกดวง ตรงดวงที่ซินแสตรวจ", () => {
  test.each(reviewed.map((t) => [Object.values(t.chart).join(" "), t] as const))("%s", (_label, t) => {
    const pillars = Object.entries(t.chart).map(([position, gz]) => ({ position, stem: gz[0]!, branch: gz[1]! }));
    const items = t.items as Array<{ heading: string; element?: string; side_job?: string }>;
    const pick = (prefix: string) =>
      items.filter((i) => i.element && i.heading.startsWith(prefix)).map((i) => i.element!.replace("ธาตุ", ""));

    const got = careerElementsTh(pillars, LEVEL[t.level]!)!;
    expect(got.do).toEqual(pick("อาชีพ/ธุรกิจ อันดับ"));
    expect(got.avoid).toEqual(pick("อาชีพไม่ถูกดวง"));
    expect(got.side).toBe(items.find((i) => i.side_job)?.element?.replace("ธาตุ", "") ?? null);
  });
});
