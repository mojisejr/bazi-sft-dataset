/**
 * กฎคัดตัวเลือก (บท 14 ทิศและสัตว์มงคล · บท 15 องค์เทพ)
 * ห้ามใช้ราศีบนตัวเดียวกับดิถี · ห้ามทำให้ตัวในดวงตกเจ๊าะ/ซวย · ห้ามผั่วกับตัวในดวง
 */
import { elementIndex, isStem, PHUA_PILLARS, stageOf, type YlcChart } from "@/lib/bazi/ylc/chart";
import { allChars, BRANCHES, clashesOf, controllingElement, DAY, quality, STEMS, YEAR } from "@/lib/bazi/ylc/relations";

/** ผั่วเมื่อจับกับราศีบน/ล่างตัวใดตัวหนึ่งในดวง (ไม่นับดิถี — ดวง 壬午 ในตำราใช้ 申 ได้) */
export const breaksWith = (chart: YlcChart, c: string): boolean =>
  chart.some((p, col) => (isStem(c) ? PHUA_PILLARS.has(c + p.branch) : col !== DAY && PHUA_PILLARS.has(p.stem + c)));

/** ทำให้ราศีบนในดวง (ไม่นับดิถี) ตกเจ๊าะหรือซวย */
export const harmsNatal = (chart: YlcChart, c: string): boolean =>
  chart.some((p, col) => col !== DAY && ["เจ๊าะ", "ซวย"].includes(stageOf(p.stem, c)));

/** จำนวน ชง เฮ้ง ไห่ กับราศีล่างในดวง */
export const clashCount = (chart: YlcChart, c: string): number =>
  isStem(c) ? 0 : chart.reduce((n, p) => n + clashesOf(c, p.branch).length, 0);
/** จำนวนข้อเสีย: ตัวในดวงที่ตกซี่/แป่ + ชง เฮ้ง ไห่ */
export const defects = (chart: YlcChart, c: string): number =>
  chart.filter((p, col) => col !== DAY && ["ซี่", "แป่"].includes(stageOf(p.stem, c))).length + clashCount(chart, c);

/** ผ่านเกณฑ์พื้นฐาน: ดิถีได้สภาวะดี และไม่ทำให้ดวงเสีย */
export function isUsable(chart: YlcChart, c: string): boolean {
  const dm = chart[DAY].stem;
  return c !== dm && quality(stageOf(dm, c)) === "good" && !harmsNatal(chart, c) && !breaksWith(chart, c);
}

/** ตัวอักษรทั้งหมดของธาตุ (ราศีบนก่อนราศีล่าง) */
export const charsOf = (element: number): string[] => [...STEMS + BRANCHES].filter((c) => elementIndex(c) === element);
export const inChart = (chart: YlcChart, c: string): boolean => c === chart[DAY].stem || allChars(chart).includes(c);
export const clashesYear = (chart: YlcChart, c: string): boolean => clashesOf(c, chart[YEAR].branch).includes("ชง");

/** ทิศเฉียง → ธาตุ */
export const DIAGONALS: Record<string, readonly [number, number]> = { 乾: [3, 4], 坤: [2, 3], 巽: [0, 1], 艮: [0, 2] };
/** ทิศเฉียงของธาตุที่ต้องใช้: ได้ครบทั้งสองธาตุก่อน ไม่มีก็ได้ธาตุแรก โดยไม่มีธาตุพิฆาตดิถี */
export function diagonalOf(chart: YlcChart, elements: readonly number[]): string {
  const bad = controllingElement(chart[DAY].stem);
  const all = Object.keys(DIAGONALS);
  const has = (d: string, e: number) => DIAGONALS[d]!.includes(e);
  const safe = all.filter((d) => !has(d, bad));
  return (
    all.find((d) => elements.length > 1 && elements.every((e) => has(d, e))) ??
    safe.find((d) => has(d, elements[0]!)) ??
    all.find((d) => has(d, elements[0]!)) ??
    safe[0]!
  );
}
