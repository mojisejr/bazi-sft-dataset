/**
 * คะแนน "สากล" ของวัน (คุณภาพวัน — ไม่ขึ้นกับดวงใคร) คู่กับ % เฉพาะบุคคล (man-vs-day)
 * Kittipon 2026-10-20: หน้ารายละเอียดวันโชว์ 2 วง "สากล | เฉพาะบุคคล" แบบปฏิทิน 通勝
 *
 * ตั้งแต่ 15 ธ.ค. 2569: ใช้ "% ของวัน" สูตรใหม่ของซินแสนุ้ย (day-percent.ts) —
 * (เดือน×ปี /540 + วัน×เดือน /530 + วันกับวัน /100) ÷ 1170 × 100 แล้วปัดเป็นจำนวนเต็ม
 * (เดิมใช้กำลังดิถีวัน strength.ratioDay ซึ่งยังคงอยู่สำหรับสูตรคน vs วัน)
 * เกณฑ์คำ (ร่างจากสเกลเดิม รอซินแสตรวจกับสเกลใหม่ — ปี 2570 ค่าอยู่ช่วง 32.9–76.3):
 * ≥80 ดีเยี่ยม · 65–79 ดี · 45–64 พอใช้ · <45 ระวัง
 */
export type UniversalLabel = "ดีเยี่ยม" | "ดี" | "พอใช้" | "ระวัง";
export type UniversalScore = { score: number; label: UniversalLabel };

/** เกณฑ์คำ — ปรับที่นี่ที่เดียว */
export const UNIVERSAL_BANDS: readonly { min: number; label: UniversalLabel }[] = [
  { min: 80, label: "ดีเยี่ยม" },
  { min: 65, label: "ดี" },
  { min: 45, label: "พอใช้" },
  { min: 0, label: "ระวัง" },
];

export function universalLabel(score: number): UniversalLabel {
  return (UNIVERSAL_BANDS.find((b) => score >= b.min) ?? UNIVERSAL_BANDS[UNIVERSAL_BANDS.length - 1]).label;
}

/** pct = % ของวัน (0–100) จาก computeDayPercent */
export function dayUniversalScore(pct: number): UniversalScore {
  const raw = Number.isFinite(pct) ? pct : 0;
  const score = Math.max(0, Math.min(100, Math.round(raw)));
  return { score, label: universalLabel(score) };
}
