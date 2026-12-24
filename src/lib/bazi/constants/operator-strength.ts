import { z } from "zod";

import type { SupportedElement } from "@/lib/bazi/symbolic-engine.types";

type OperatorStrengthClassBand =
  | {
      id: string;
      label: string;
      displayLabel: string;
      minInclusive: number;
      maxInclusive: number;
    }
  | {
      id: string;
      label: string;
      displayLabel: string;
      minExclusive: number;
      maxInclusive: number;
    };

function hasMinInclusive(
  candidate: OperatorStrengthClassBand,
): candidate is Extract<OperatorStrengthClassBand, { minInclusive: number }> {
  return Object.prototype.hasOwnProperty.call(candidate, "minInclusive");
}

// เกณฑ์ 5 ระดับ (ซินแสนุ้ย · Your Life Code บทที่ 1 ข้อ 8.1, 2026-12):
//   <2 อ่อนเกินไป · 2–3.75 อ่อน · 4–5.5 สมดุล · 5.75–6.75 แข็ง · 7 ขึ้นไป แข็งเกินไป
// คะแนนเป็นทวีคูณ 0.25 เสมอ → จุดตัดกึ่งกลางกริด (.875/.625) ให้ทุกคะแนนมีระดับ ไม่ตกช่องว่าง
// คะแนน 2 และ 7 พอดี ตำราไม่ได้ระบุ — ไฟล์บทที่ 1 ใส่ 2 = อ่อน และ 7 = แข็งเกินไป ไว้ก่อน (รอซินแสยืนยัน)
export const OPERATOR_STRENGTH_CLASS_BANDS = [
  {
    id: "very-weak",
    label: "อ่อนเกินไป",
    displayLabel: "ดิถีอ่อนเกินไป",
    minExclusive: Number.NEGATIVE_INFINITY,
    maxInclusive: 1.875, // < 2
  },
  {
    id: "weak",
    label: "ดวงอ่อน",
    displayLabel: "ดิถีอ่อน",
    minExclusive: 1.875,
    maxInclusive: 3.875, // 2–3.75
  },
  {
    id: "balanced",
    label: "สมดุล",
    displayLabel: "ดิถีสมดุล",
    minExclusive: 3.875,
    maxInclusive: 5.625, // 4–5.5
  },
  {
    id: "strong",
    label: "ดวงแข็ง",
    displayLabel: "ดิถีแข็ง",
    minExclusive: 5.625,
    maxInclusive: 6.875, // 5.75–6.75
  },
  {
    id: "very-strong",
    label: "แข็งเกินไป",
    displayLabel: "ดิถีแข็งเกินไป",
    minExclusive: 6.875,
    maxInclusive: Number.POSITIVE_INFINITY, // 7 ขึ้นไป
  },
] as const satisfies readonly OperatorStrengthClassBand[];

export const OperatorStrengthClassSchema = z.enum([
  "อ่อนเกินไป",
  "ดวงอ่อน",
  "สมดุล",
  "ดวงแข็ง",
  "แข็งเกินไป",
]);

export type OperatorStrengthClass = z.infer<typeof OperatorStrengthClassSchema>;

export const OPERATOR_STRENGTH_POSITION_WEIGHTS = {
  monthBranch: 1.75,
  dayBranch: 1.5,
  monthStem: 1.25,
  hourStem: 1,
  hourBranch: 1,
  yearStem: 0.75,
  yearBranch: 0.75,
} as const;

export const OPERATOR_SAME_ELEMENT_STEMS = {
  wood: ["甲", "乙"],
  fire: ["丙", "丁"],
  earth: ["戊", "己"],
  metal: ["庚", "辛"],
  water: ["壬", "癸"],
} as const satisfies Record<SupportedElement, readonly string[]>;

export const OPERATOR_SUPPORTING_STEMS = {
  wood: ["壬", "癸"],
  fire: ["甲", "乙"],
  earth: ["丙", "丁"],
  metal: ["戊", "己"],
  water: ["庚", "辛"],
} as const satisfies Record<SupportedElement, readonly string[]>;

export const OPERATOR_SAME_ELEMENT_BRANCHES = {
  wood: ["寅", "卯"],
  fire: ["巳", "午"],
  earth: ["丑", "辰", "未", "戌"],
  metal: ["申", "酉"],
  water: ["子", "亥"],
} as const satisfies Record<SupportedElement, readonly string[]>;

export const OPERATOR_SUPPORTING_BRANCHES = {
  wood: ["子", "亥"],
  fire: ["寅", "卯"],
  earth: ["巳", "午"],
  metal: ["丑", "辰", "未", "戌"],
  water: ["申", "酉"],
} as const satisfies Record<SupportedElement, readonly string[]>;

export const OPERATOR_FAVORABLE_STEMS = Object.fromEntries(
  Object.entries(OPERATOR_SAME_ELEMENT_STEMS).map(([element, stems]) => [
    element,
    [...stems, ...OPERATOR_SUPPORTING_STEMS[element as SupportedElement]],
  ]),
) as Readonly<Record<SupportedElement, string[]>>;

export const OPERATOR_FAVORABLE_BRANCHES = Object.fromEntries(
  Object.entries(OPERATOR_SAME_ELEMENT_BRANCHES).map(([element, branches]) => [
    element,
    [...branches, ...OPERATOR_SUPPORTING_BRANCHES[element as SupportedElement]],
  ]),
) as Readonly<Record<SupportedElement, string[]>>;

export const OPERATOR_GOOD_QI_LABELS = ["เชี่ยงแซ", "กวงตั่ว", "ลิ่มกัว", "ตี้อ๋วง", "ทอ", "เอี้ยง"] as const;

export const OPERATOR_BAD_QI_LABELS = ["หมกยก", "ซวย", "แป่", "ซี่", "เจ๊าะ"] as const;

export const OPERATOR_GOOD_QI_BONUSES = {
  dayMonthBranchZone: 0.25,
  hourMonthStemZone: 0.25,
  yearZone: 0.25,
} as const;

export const OPERATOR_BAD_QI_PENALTIES = {
  dayMonthBranchZone: 0.25,
  hourZone: 0.25,
  yearZone: 0.25,
} as const;

export const OPERATOR_RELATION_PENALTIES = {
  dayBranchVsDayMasterPo: 0.25,
  monthBranchVsDayMasterPo: 0.25,
  monthBranchVsDayBranchConflict: 0.25,
  dayBranchVsHourBranchConflict: 0.25,
} as const;

// การผั่ว (破) ตามตำราเคี้ยงคุง = ความสัมพันธ์ "ราศีบน(ก้าน) × ราศีล่าง(กิ่ง)" เฉพาะคู่
// (ไม่ใช่กิ่ง-กิ่ง) ใช้ตรวจ "ดิถีผั่วกับราศีล่างหลักวัน/หลักเดือน" เพื่อหักคะแนนกำลังดิถี
export const OPERATOR_PO_STEM_BRANCH: Record<string, readonly string[]> = {
  甲: ["午"],
  乙: ["巳"],
  丙: ["辰"],
  丁: ["卯"],
  戊: ["寅"],
  己: ["丑", "亥"],
  庚: ["子", "戌"],
  辛: ["酉"],
  壬: ["申"],
  癸: ["未"],
} as const;

/** เฮ้ง 12 คู่ตามตำรา Your Life Code บทที่ 1 (ตัวแรกทำให้ตัวหลังเสีย) */
export const OPERATOR_HENG_PAIRS: ReadonlySet<string> = new Set([
  "寅|亥", "午|卯", "戌|未", "卯|子", "未|辰", "亥|申",
  "辰|丑", "申|巳", "子|酉", "巳|寅", "酉|午", "丑|戌",
]);

export function classifyOperatorStrengthScore(score: number) {
  const band = OPERATOR_STRENGTH_CLASS_BANDS.find((candidate) => {
    const lowerPass = hasMinInclusive(candidate)
      ? score >= candidate.minInclusive
      : score > candidate.minExclusive;
    const upperPass = score <= candidate.maxInclusive;

    return lowerPass && upperPass;
  });

  if (!band) {
    throw new Error(`Unsupported operator strength score: ${score}`);
  }

  return band;
}