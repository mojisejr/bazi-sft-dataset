// ช่องถาม bdash: ตัวตรวจคำตอบ. ประโยคใน STOP คือที่เคยพลาดหรือเสี่ยงจากการลองจริง — เพิ่มที่นี่เมื่อเจอแบบใหม่.
import { describe, expect, it } from "vitest";

import type { Figure, Reading } from "@/lib/bdash-ask/figures";
import { checkAnswer } from "@/lib/bdash-ask/guard";

const reading = (ref: string, from: string, to: string, figures: Record<string, Figure>): Reading => ({
  ref, tool: "t", from, to, notes: [], figures: { range: { label: "ช่วงวันที่", value: `${from} ถึง ${to}` }, ...figures },
});
const baht = (value: number, extra: Partial<Figure> = {}): Figure => ({ label: "เงินเข้ารวมในแอป", value, unit: "บาท", ...extra });
const people = (value: number, label = "คนจ่าย"): Figure => ({ label, value, unit: "คน" });

const R: Reading[] = [
  reading("r1", "2026-10-25", "2026-10-31", { total: baht(1858), payers: people(13), code: { label: "ชื่อโค้ด", value: "NEWYEAR20" }, few: people(3), few2: people(2, "คนซื้อซ้ำ") }),
  reading("r2", "2026-10-12", "2026-10-18", { total: baht(1689), payers: people(0) }),
  reading("r3", "2026-11-01", "2026-11-30", { total: baht(9000) }),
  reading("r4", "2026-10-01", "2026-10-30", { chat: { ...people(400, "คำถาม"), partial: true }, seen: { ...people(500), label: "สมาชิกสะสมถึง 30 ต.ค. 69" } }),
  reading("r5", "2026-11-30", "2026-12-29", { chat: people(600, "คำถาม"), seen: { ...people(700), label: "สมาชิกสะสมถึง 29 ธ.ค. 69" } }),
  reading("r6", "2026-12-01", "2026-12-29", {
    baht_avg: { label: "เงินเข้าเฉลี่ยต่อวัน", value: 300, unit: "บาท/วัน" },
    "baht_2026-12-25": { label: "เงินเข้า วันศุกร์", value: 900, unit: "บาท" },
    baht_best: { label: "เงินเข้ารายวันสูงสุด", value: 1200, unit: "บาท" },
    baht_best_day: { label: "วันที่เงินเข้าสูงสุด", value: "5 ธ.ค. 69" },
    baht_worst: { label: "เงินเข้ารายวันต่ำสุด", value: 0, unit: "บาท" },
  }),
];
const problems = (a: string) => checkAnswer(a, R).problems;
const text = (a: string) => {
  const out = checkAnswer(a, R);
  expect(out.problems).toEqual([]);
  return out.text;
};

describe("stops", () => {
  const STOP: [string, string][] = [
    ["a figure that was not read", "ยอด [[r9.total]]"],
    ["a key that does not exist", "ยอด [[r1.constructor]]"],
    ["a typed number", "ยอด 4404 บาท"],
    ["a typed Thai numeral", "ยอด ๔๔๐ บาท"],
    ["a typed count beside a day count", "มีคนซื้อ 3 คน ใน 7 วัน"],
    ["a code name nobody returned", "ใช้โค้ด FREE100 ได้"],
    ["not higher, typed", "ปลายเดือนได้ [[r1.total]] ซึ่งไม่ได้สูงกว่าช่วงกลางเดือนนั้น"],
    ["ranking by hand", "ถัดมาคือแชต"],
    ["a rank", "แชตคนใช้เยอะสุด"],
    ["a trend", "ยอดกำลังร่วง"],
    ["about the same", "สองช่วงพอๆ กัน"],
    ["most of them", "ส่วนใหญ่เป็นผู้หญิง"],
    ["has not fallen", "ยอดไม่ได้ตกค่ะ"],
    ["not few, typed", "ยอดขายไม่ได้น้อยเมื่อเทียบกับแพ็กอื่น"],
    ["doubt first, claim after", "บอกไม่ได้ว่าทำไม\nแต่ยอดลดลง"],
    ["highest beside the lowest figure", "สูงสุด [[r6.baht_worst]]"],
    ["the old period first", "[[move:r2.total,r1.total]]"],
    ["totals of unequal periods", "[[move:r3.total,r1.total]]"],
    ["different units", "[[cmp:r1.total,r1.payers]]"],
    ["a sum of different units", "[[sum:r1.total,r1.payers]]"],
    ["arithmetic on words", "[[diff:r1.code,r1.total]]"],
    ["an unclosed reference", "ยอด [[r1.total"],
    ["an email", "ส่งไปที่ someone@example.com"],
  ];
  it.each(STOP)("%s", (_, answer) => expect(problems(answer)).not.toEqual([]));
});

describe("passes and writes", () => {
  it("fills in values with their units", () => {
    expect(text("เงินเข้า [[r1.total]] จาก [[r1.payers]]")).toBe("เงินเข้า 1,858 บาท จาก 13 คน");
    expect(text("[[say:r1.total]]")).toBe("เงินเข้ารวมในแอป: 1,858 บาท");
  });
  it("writes a comparison with both values and both periods", () => {
    expect(text("[[cmp:r2.total,r1.total]]")).toBe("เงินเข้ารวมในแอป: 1,689 บาท (2026-10-12 ถึง 2026-10-18) น้อยกว่า 1,858 บาท (2026-10-25 ถึง 2026-10-31)");
    expect(text("[[move:r1.total,r2.total]]")).toBe("เงินเข้ารวมในแอป: เพิ่มขึ้น 10% จาก 1,689 บาท (2026-10-12 ถึง 2026-10-18) เป็น 1,858 บาท (2026-10-25 ถึง 2026-10-31)");
    expect(text("[[top:r1.total,r2.total]]")).toContain("มากที่สุดใน 2 อย่างที่เทียบคือ");
  });
  it("ranks figures of one period", () => {
    expect(text("[[rank:r1.few2,r1.payers,r1.few]]")).toBe("เรียงจากมากไปน้อย: คนจ่าย 13 คน · คนจ่าย 3 คน · คนซื้อซ้ำ 2 คน");
    expect(problems("[[rank:r1.total,r2.total]]")).not.toEqual([]);
  });
  it("compares the same running total on two dates", () => expect(text("[[move:r5.seen,r4.seen]]")).toContain("เพิ่มขึ้น 40%"));
  it("compares averages over different numbers of days", () => {
    const average = (days: number, value: number): Figure => ({ label: `สมัครใหม่เฉลี่ยต่อวัน (${days} วัน)`, value, unit: "คน/วัน" });
    const readings = [reading("r1", "2026-12-23", "2026-12-29", { a: average(6, 12) }), reading("r2", "2026-11-23", "2026-12-22", { a: average(30, 10) })];
    expect(checkAnswer("[[move:r1.a,r2.a]]", readings)).toMatchObject({ problems: [], text: expect.stringContaining("เพิ่มขึ้น 20%") });
  });
  it("counts the whole period, not one day, before calling an average too few", () => {
    const average = (days: number, value: number): Figure => ({ label: `จ่ายสำเร็จเฉลี่ยต่อวัน (${days} วัน)`, value, unit: "ครั้ง/วัน" });
    const two = (value: number) => [reading("r1", "2026-12-01", "2026-12-28", { a: average(28, value) }), reading("r2", "2026-11-01", "2026-11-28", { a: average(28, value + 0.1) })];
    expect(checkAnswer("[[cmp:r1.a,r2.a]]", two(4.2)).text).not.toContain("จำนวนน้อย");
    expect(checkAnswer("[[cmp:r1.a,r2.a]]", two(0.2)).text).toContain("จำนวนน้อย");
  });
  it("drops a unit typed again after the figure", () => {
    expect(checkAnswer("รวม [[r1.payers]] คน และ [[r1.few]] คน", R).text).toBe("รวม 13 คน และ 3 คน");
  });
  it("says when a total still includes today", () => {
    const today = { ...R[0], open: true };
    expect(checkAnswer("[[cmp:r1.total,r2.total]]", [today, R[1]]).text).toContain("ยังไม่จบวัน");
    expect(checkAnswer("[[cmp:r1.total,r2.total]]", R).text).not.toContain("ยังไม่จบวัน");
  });
  it("compares one day with a daily average", () => expect(text("[[cmp:r6.baht_2026-12-25,r6.baht_avg]]")).toContain("มากกว่า"));
  it("refuses to compare a period that is not fully recorded", () => expect(text("[[move:r5.chat,r4.chat]]")).toBe("เทียบไม่ได้ เพราะข้อมูลไม่ครบช่วง"));
  it("warns when both numbers are small", () => expect(text("[[cmp:r1.few,r1.few2]]")).toContain("(จำนวนน้อย ยังสรุปไม่ได้)"));
  it("does not divide by zero", () => expect(text("[[pct:r1.payers,r2.payers]]")).toBe("คำนวณไม่ได้"));
  it.each([
    "วันสูงสุด [[r6.baht_best_day]] ได้ [[r6.baht_best]]",
    "ช่วง 7 วันล่าสุด วันที่ 25 กับ 26 ธ.ค.",
    "1) ความรัก\n2) งาน",
    "โค้ด NEWYEAR20 ใช้กับรายปี",
    "บอกไม่ได้ว่าเพิ่มขึ้นหรือลดลง เพราะไม่มีข้อมูล",
  ])("%s", (answer) => void text(answer));
});
