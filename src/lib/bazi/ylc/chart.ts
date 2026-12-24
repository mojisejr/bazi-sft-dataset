/**
 * Your Life Code (ซินแสนุ้ย ธ.ค. 2026) — ตัวช่วยอ่านผังดวงที่ทุกบทใช้ร่วมกัน
 * ลำดับเสาในตำราเล่มนี้คือ ยาม → วัน → เดือน → ปี เสมอ (ข้อความในบทเรียงตามนี้)
 */
import { BRANCH_TO_ELEMENT, STEM_TO_ELEMENT } from "@/lib/bazi/symbolic-engine.constants";
import { resolveDisplayStemPairStage, resolveDisplayTwelveQiStage } from "@/lib/bazi/pillar-display";

export type PillarTh = "ยาม" | "วัน" | "เดือน" | "ปี";
export type YlcPillar = { name: PillarTh; stem: string; branch: string };
/** เรียง ยาม วัน เดือน ปี */
export type YlcChart = readonly [YlcPillar, YlcPillar, YlcPillar, YlcPillar];

export const PILLARS_TH: readonly PillarTh[] = ["ยาม", "วัน", "เดือน", "ปี"];
export const ELEMENTS_TH = ["ไม้", "ไฟ", "ดิน", "ทอง", "น้ำ"] as const;
export type YlcElement = (typeof ELEMENTS_TH)[number];
export type Role = "same" | "output" | "wealth" | "power" | "resource";
const ROLES: readonly Role[] = ["same", "output", "wealth", "power", "resource"];

const INDEX_OF_EN: Record<string, number> = { wood: 0, fire: 1, earth: 2, metal: 3, water: 4 };

const POSITION_TH: Record<string, PillarTh> = { hour: "ยาม", day: "วัน", month: "เดือน", year: "ปี" };

/** คืน null ถ้าเสาไม่ครบ 4 (เช่น ไม่ทราบเวลาเกิด) */
export function toYlcChart(
  pillars: ReadonlyArray<{ position: string; stem: string; branch: string }>,
): YlcChart | null {
  const found = PILLARS_TH.map((name) => {
    const p = pillars.find((x) => POSITION_TH[x.position] === name);
    return p?.stem && p.branch ? { name, stem: p.stem, branch: p.branch } : null;
  });
  return found.every(Boolean) ? (found as unknown as YlcChart) : null;
}

export const isStem = (c: string): boolean => c in STEM_TO_ELEMENT;

/** ธาตุของราศีบน/ราศีล่าง เป็นเลข 0 ไม้ · 1 ไฟ · 2 ดิน · 3 ทอง · 4 น้ำ */
export function elementIndex(c: string): number {
  const en =
    STEM_TO_ELEMENT[c as keyof typeof STEM_TO_ELEMENT] ?? BRANCH_TO_ELEMENT[c as keyof typeof BRANCH_TO_ELEMENT];
  return en === undefined ? -1 : INDEX_OF_EN[en]!;
}

/** 0 คู่ธาตุ · 1 ถ่ายเท · 2 โชคลาภ · 3 พิฆาตดิถี · 4 ส่งเสริม */
export const roleIndex = (dm: string, c: string): number => (elementIndex(c) - elementIndex(dm) + 5) % 5;

/** บทบาทของตัวอักษร c ต่อดิถี */
export function roleOf(dm: string, c: string): Role {
  return ROLES[roleIndex(dm, c)]!;
}

/** 12 เชี่ยงแซที่ดิถีเจอตัวอักษร c — ราศีบนเทียบผ่านราศีล่างที่ราศีบนนั้นเป็นเชี่ยงแซ (สะกดตามตำราเล่มนี้: เอี๊ยง) */
export function stageOf(dm: string, c: string): string {
  const s = isStem(c) ? resolveDisplayStemPairStage(dm, c) : resolveDisplayTwelveQiStage(dm, c);
  return s === "เอี้ยง" ? "เอี๊ยง" : s;
}

/** 12 เสาผั่ว */
export const PHUA_PILLARS = new Set("丁卯 丙辰 乙巳 壬申 己丑 己亥 庚子 庚戌 戊寅 甲午 癸未 辛酉".split(" "));
export const isPhua = (p: { stem: string; branch: string }): boolean => PHUA_PILLARS.has(p.stem + p.branch);

/** ธาตุส่งเสริมล้น (ไม้ลอยน้ำ ฯลฯ): ธาตุแม่ ≥ 4 ใน 7 ตัว และคู่ธาตุ ≤ 1 */
export function isMotherFlooded(chart: YlcChart): boolean {
  const dm = chart[1].stem;
  const roles = chart.flatMap((p) => (p.name === "วัน" ? [p.branch] : [p.stem, p.branch])).map((c) => roleOf(dm, c));
  return roles.filter((r) => r === "resource").length >= 4 && roles.filter((r) => r === "same").length <= 1;
}
