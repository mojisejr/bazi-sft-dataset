import { describe, expect, test } from "vitest";

import { readerBoxes, resolveChapterBoxes, resolveChapterIntro } from "@/lib/bazi/chapter-newdata-map";
import { CHAPTER_OUTLINE } from "@/lib/bazi/chapter-outline";
import type { ChartFacts } from "@/lib/bazi/newdata-lookup";
import type { YlcChart } from "@/lib/bazi/ylc/chart";
import { avoidDirections, luckyAnimals, luckyDirections } from "@/lib/bazi/ylc/colors";
import { withYlcDefaults } from "@/lib/bazi/ylc/defaults";
import { damagedElements, protectors, wealthDeities, workDeities } from "@/lib/bazi/ylc/deities";
import { periods } from "@/lib/bazi/ylc/lifetime";
import { loveWindows } from "@/lib/bazi/ylc/love";
import { patrons } from "@/lib/bazi/ylc/patron";
import { BRANCHES, STEMS, type LuckItem, type YlcInput } from "@/lib/bazi/ylc/relations";
import { toYlcInput, YLC_INTROS, YLC_SECTIONS } from "@/lib/bazi/ylc/sections";
import { hiddenTalentStems, talentStages, talentStems } from "@/lib/bazi/ylc/talent";
import { jiaziIndex, transferText } from "@/lib/bazi/ylc/transfer";

const NAMES = ["ยาม", "วัน", "เดือน", "ปี"];
/** ยาม วัน เดือน ปี */
const chartOf = (text: string): YlcChart =>
  text.split(" ").map((p, i) => ({ name: NAMES[i]!, stem: p[0]!, branch: p[1]! })) as unknown as YlcChart;

/** วัยจรเดินหน้า/ถอยหลังจากเสาเดือน ตัวละ 5 ปี */
function luckOf(month: string, forward: boolean, start: number, age: number): LuckItem[] {
  const step = forward ? 1 : -1;
  const at = jiaziIndex(month[0]!, month[1]!);
  return Array.from({ length: 16 }, (_, i) => {
    const n = (at + step * (Math.floor(i / 2) + 1) + 60) % 60;
    const startAge = start + i * 5;
    const char = i % 2 ? BRANCHES[n % 12]! : STEMS[n % 10]!;
    return { char, startAge, endAge: startAge + 4, isCurrent: age >= startAge && age <= startAge + 4 };
  });
}

/** ดวงตัวอย่างที่ซินแสอนุมัติในตำรา: ชาย ดิถีอ่อน 3.5/8 */
const SAMPLE: YlcInput = {
  chart: chartOf("戊戌 丙申 丁卯 甲戌"),
  strengthId: "weak",
  strengthScore: 3.5,
  gender: "male",
  birthYear: 1994,
  age: 33,
  luck: luckOf("丁卯", true, 8, 33),
};
const WATER_HORSE: YlcInput = { chart: chartOf("乙巳 壬午 庚子 己亥"), strengthId: "weak", gender: "male", luck: [] };

describe("Your Life Code บท 4–15 — ดวงตัวอย่างในตำรา", () => {
  test("บท 4 นับผู้ใหญ่เฉพาะตัวที่ได้สภาวะดี", () => {
    // 丙 → 甲 และ 卯 เป็นธาตุส่งเสริม แต่ไม่ได้สภาวะดี จึงไปอ่านจากวัยจรแทน
    expect(patrons(SAMPLE)).toEqual([]);
    expect(YLC_SECTIONS["patron.people"](SAMPLE)).toContain("ช่วงอายุ 78–82 ปี");
    const other = patrons({ ...SAMPLE, chart: chartOf("甲子 甲午 壬申 癸亥") });
    expect(other.length).toBeGreaterThan(0);
    expect(other.every((p) => p.role === "resource" || p.guiren)).toBe(true);
  });

  test("บท 5 ธาตุถ่ายเทของ 丙 = ดิน: ราศีบน 戊 ที่ยาม", () => {
    expect(talentStems(SAMPLE.chart)).toEqual(["戊"]);
    expect(hiddenTalentStems(SAMPLE.chart)).toContain("戊");
    expect(talentStages(SAMPLE.chart, "戊")).toHaveLength(2);
  });

  test("บท 7 ช่วงที่ 巳 ฮะและเฮ้งฐานคู่พร้อมกัน นับเป็นฮะ", () => {
    expect(loveWindows(SAMPLE).some((w) => w.char === "巳")).toBe(true);
  });

  test("บท 12 ช่วงวัยที่ดีและช่วงที่ควรระวังตรงกับที่ซินแสสรุป", () => {
    const all = periods(SAMPLE);
    expect(all.filter((p) => p.good).map((p) => p.startAge)).toEqual([23, 33, 78]);
    expect(all.filter((p) => p.caution).map((p) => p.startAge)).toEqual([18, 43, 48, 58, 63, 68, 83]);
  });

  test("บท 14 ทิศและสัตว์มงคล", () => {
    expect([...luckyDirections(SAMPLE)].sort()).toEqual(["乙", "巳", "巽"].sort());
    expect(luckyAnimals(SAMPLE).map((a) => a.branch)).toEqual(["丑", "酉"]);
    for (const d of avoidDirections(SAMPLE)) expect(luckyDirections(SAMPLE)).not.toContain(d);
  });

  test("บท 15 องค์เทพและศีล", () => {
    expect(protectors(SAMPLE)).toEqual(expect.arrayContaining(["乙", "巽"]));
    expect(workDeities(SAMPLE.chart)).toEqual(expect.arrayContaining(["戊", "戌"]));
    expect(JSON.stringify(wealthDeities(SAMPLE.chart))).toMatch(/庚.*辛.*酉/);
    expect(JSON.stringify(damagedElements(SAMPLE.chart))).toBeTruthy();
    expect(workDeities(WATER_HORSE.chart)).toContain("甲");
    expect(JSON.stringify(wealthDeities(WATER_HORSE.chart))).toContain("午");
    expect([...luckyDirections(WATER_HORSE)].sort()).toEqual(["乾", "申"].sort());
  });
});

describe("บท 1 ดิถีถ่ายเท", () => {
  test("ลำดับ 60 กะจื่อ", () => {
    expect(jiaziIndex("甲", "子")).toBe(0);
    expect(jiaziIndex("丙", "申")).toBe(32);
    expect(jiaziIndex("癸", "亥")).toBe(59);
    expect(jiaziIndex("甲", "丑")).toBe(-1);
  });

  test("ย่อหน้าเดียวกันไม่แสดงซ้ำ", () => {
    for (let i = 0; i < 60; i += 1) {
      const p = STEMS[i % 10]! + BRANCHES[i % 12]!;
      const body = transferText(chartOf(`${p} ${p} ${p} ${p}`)).split(/\n+/).filter((l) => !l.startsWith("**"));
      expect(new Set(body).size, p).toBe(body.length);
    }
  });
});

/** ข้อความที่ลูกค้าต้องไม่เห็น: ตัวจีน เปอร์เซ็นต์ ศัพท์วิธีคิด และร่องรอยโค้ดพัง */
const FORBIDDEN =
  /[\u3400-\u9fff\uf900-\ufaff]|%|undefined|NaN|null|\[object|เชี่ยงแซ|หมกยก|กวงตั่ว|ลิ่มกัว|ตี้อ๋วง|เจ๊าะ|ผั่ว|ดิถี|\*\*\*\*/;
/** หัวข้อ "กุ้ยนั้ง" เป็นคำที่ซินแสอนุมัติให้แสดงในบท 4 */

describe("ข้อความถึงผู้อ่าน", () => {
  test("ทุกบท ทุกหลักวัน ทุกระดับกำลังดวง ไม่มีคำต้องห้าม", () => {
    const levels = [["very-weak", 1.5], ["weak", 3], ["balanced", 4.75], ["strong", 6.25], ["very-strong", 7.25]] as const;
    const pillar = (n: number) => STEMS[n % 10]! + BRANCHES[n % 12]!;
    for (let k = 0; k < 600; k += 1) {
      const [strengthId, strengthScore] = levels[k % 5]!;
      const month = pillar(k * 17 + 3);
      const age = 6 + ((k * 7) % 80);
      const chart = `${pillar(k * 13 + 5)} ${pillar(k)} ${month} ${pillar(k * 29 + 11)}`;
      const input: YlcInput = {
        chart: chartOf(chart),
        strengthId,
        strengthScore,
        gender: k % 2 ? "male" : "female",
        birthYear: 2027 - age,
        age,
        luck: luckOf(month, k % 3 === 0, 1 + (k % 10), age),
      };
      for (const [name, section] of Object.entries(YLC_SECTIONS)) {
        const hit = FORBIDDEN.exec(section(input));
        expect(hit?.[0], `${name} · ${chart}`).toBeUndefined();
      }
    }
    for (const [id, text] of Object.entries(YLC_INTROS)) expect(text.length, id).toBeGreaterThan(50);
  });
});

describe("ต่อเข้าหน้าอ่านดวง", () => {
  const pillar = (position: "year" | "month" | "day" | "hour", text: string) => ({
    position, stem: text[0]!, branch: text[1]!, state: null, upperState: null,
  });
  const facts = {
    dayMaster: "丙",
    strengthScore: 3.5,
    gender: "male",
    birthYear: 1994,
    pillars: [pillar("year", "甲戌"), pillar("month", "丁卯"), pillar("day", "丙申"), pillar("hour", "戊戌")],
    daYun: [
      {
        startAge: 28, endAge: 37, stem: "庚", branch: "午", isCurrent: true, upperState: null, lowerState: null,
        phases: [
          { source: "stem", symbol: "庚", startAge: 28, endAge: 32, qi: null, isCurrent: false },
          { source: "branch", symbol: "午", startAge: 33, endAge: 37, qi: null, isCurrent: true },
        ],
      },
    ],
    elementNisai: [],
  } as unknown as ChartFacts;
  const map = withYlcDefaults({});

  test("แปลงผังดวงของระบบเป็นข้อมูลของบท", () => {
    const input = toYlcInput(facts, 2026)!;
    expect(input.chart.map((p) => p.stem + p.branch)).toEqual(["戊戌", "丙申", "丁卯", "甲戌"]);
    expect(input).toMatchObject({ strengthId: "weak", gender: "male", age: 33 });
    expect(input.luck.map((l) => l.char)).toEqual(["庚", "午"]);
    expect(toYlcInput({ ...facts, pillars: facts.pillars.slice(0, 3) })).toBeNull();
  });

  test("ทุกบทมีภาพรวมและเนื้อหา · กล่องว่างไม่แสดง", () => {
    for (const [id, outline] of Object.entries(CHAPTER_OUTLINE)) {
      const resolved = resolveChapterBoxes(id, facts, map);
      if (!resolved.defined) continue;
      expect(resolved.boxes.map((b) => b.title), id).toEqual(outline.bullets);
      const shown = readerBoxes(id, resolved, map);
      expect(shown[0], id).toEqual({ title: "ภาพรวม", body: resolveChapterIntro(id, map) });
      expect(shown.length, id).toBeGreaterThan(1);
      expect(shown.every((b) => b.body.trim().length > 0), id).toBe(true);
    }
  });

  test("บทนำที่ซินแสแก้ใน DB ชนะข้อความตั้งต้น", () => {
    const edited = withYlcDefaults({ ylc_health_intro: { ทุกคน: { text: "บทนำฉบับแก้", label: "" } } });
    expect(resolveChapterIntro("health", edited)).toBe("บทนำฉบับแก้");
  });

  test("ไม่รู้เพศ ไม่ทายลักษณะคู่และจังหวะมีคู่", () => {
    const boxes = resolveChapterBoxes("love_partner", { ...facts, gender: undefined }, map).boxes;
    expect(boxes[0]!.body).not.toBe("");
    expect([boxes[1]!.body, boxes[2]!.body]).toEqual(["", ""]);
  });
});
