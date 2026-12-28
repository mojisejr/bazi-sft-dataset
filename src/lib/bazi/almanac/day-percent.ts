/**
 * % ของวัน + % รายยาม (ฤกษ์ยามเคี้ยงคุง) — สูตรชุดใหม่ของซินแสนุ้ย 15 ธ.ค. 2569
 * ที่มา: สูตรปฏิทินมูเมท.py (class Score) + ปฏิทินมูเมท2570_สำหรับDev.xlsx (ชีต สูตร ข้อ 17)
 *
 *   เดือน×ปี  (/540) = A(ปี) + A(เดือน) + A(ก้านปี+กิ่งเดือน) + A(ก้านเดือน+กิ่งปี) + B(กิ่งปี→กิ่งเดือน)
 *   วัน×เดือน (/530) = A(วัน) + A(ก้านเดือน+กิ่งวัน) + A(ก้านวัน+กิ่งเดือน) + B(กิ่งเดือน→กิ่งวัน) + C(กิ่งเดือน→กิ่งวัน)
 *   วันกับวัน (/100) = B(กิ่งวัน→กิ่งวัน)
 *   % ของวัน  = (สามกลุ่มรวมกัน) ÷ 1170 × 100
 *   วัน×ยาม   (/430) = A(ก้านวัน+กิ่งยาม) + A(ก้านยาม+กิ่งวัน) + B(กิ่งวัน→กิ่งยาม) + A(เสายาม)
 *   % ของยาม  = (สามกลุ่ม + วัน×ยาม) ÷ 1600 × 100
 *
 * คะแนน A เป็นค่า "ใช้จริง" รายคู่ ก้าน+กิ่ง 120 คู่ (ไม่ใช่คะแนนตาม stage 12 ตัว) — อย่าแทนด้วย stage-legend
 * ปัดทศนิยม 1 ตำแหน่งแบบครึ่งเข้าหาเลขคู่ (61.25 → 61.2 · 63.75 → 63.8)
 */
import abcJson from "@/lib/bazi/data/almanac/day-percent-abc.json";

const ABC = abcJson as { A: Record<string, number>; B: number[]; C: number[] };

const STEMS = "甲乙丙丁戊己庚辛壬癸";
const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
// 青龍 (B1) เริ่มที่กิ่งใด ตามกิ่งฐาน
const QINGLONG_START: Record<string, string> = {
  子: "申", 午: "申", 丑: "戌", 未: "戌", 寅: "子", 申: "子",
  卯: "寅", 酉: "寅", 辰: "辰", 戌: "辰", 巳: "午", 亥: "午",
};

export const DAY_PERCENT_MAX = { monthYear: 540, dayMonth: 530, dayDay: 100, dayHour: 430, day: 1170, hour: 1600 } as const;

export type DayPercentHour = { branch: string; ganzhi: string; pct: number };
export type DayPercent = {
  /** % ของวัน (ทศนิยม 1 ตำแหน่ง) */
  pct: number;
  /** เดือน×ปี (เต็ม 540) */
  monthYear: number;
  /** วัน×เดือน (เต็ม 530) */
  dayMonth: number;
  /** วันกับวัน (เต็ม 100) */
  dayDay: number;
  /** % ของ 12 ยาม เรียง 子→亥 (ยาม子 ใช้ก้านวันเดียวกัน) */
  hours: DayPercentHour[];
};

const mod = (n: number, m: number) => ((n % m) + m) % m;

export function scoreA(pair: string): number {
  const v = ABC.A[pair];
  if (v == null) throw new Error(`day-percent: ไม่มีคะแนน A ของคู่ ${pair}`);
  return v;
}
export function scoreB(base: string, target: string): number {
  return ABC.B[mod(BRANCHES.indexOf(target) - BRANCHES.indexOf(QINGLONG_START[base]), 12)];
}
function c(monthBranch: string, dayBranch: string): number {
  return ABC.C[mod(BRANCHES.indexOf(dayBranch) - BRANCHES.indexOf(monthBranch), 12)];
}

/** ปัด 1 ตำแหน่ง ครึ่งเข้าหาเลขคู่ — คิดจากค่าที่ปัด 9 ตำแหน่งแล้ว (กัน float เพี้ยน) */
export function roundHalfEven1(x: number): number {
  const t = Number((x * 10).toFixed(8));
  const f = Math.floor(t);
  const diff = t - f;
  const r = Math.abs(diff - 0.5) < 1e-7 ? (f % 2 === 0 ? f : f + 1) : Math.round(t);
  return r / 10;
}

/** เสายามที่ k (0=子 … 11=亥) จากก้านวัน — 五鼠遁 */
function hourPillar(dayStem: string, k: number): string {
  return STEMS[((STEMS.indexOf(dayStem) % 5) * 2 + k) % 10] + BRANCHES[k];
}

/** คำนวณ % ของวันและ 12 ยาม จากเสาปี/เดือน/วัน (กะจื่อ 2 ตัวอักษร) */
export function computeDayPercent(yearGz: string, monthGz: string, dayGz: string): DayPercent {
  const [ys, yb] = yearGz;
  const [ms, mb] = monthGz;
  const [ds, db] = dayGz;
  const monthYear = scoreA(yearGz) + scoreA(monthGz) + scoreA(ys + mb) + scoreA(ms + yb) + scoreB(yb, mb);
  const dayMonth = scoreA(dayGz) + scoreA(ms + db) + scoreA(ds + mb) + scoreB(mb, db) + c(mb, db);
  const dayDay = scoreB(db, db);
  const base = monthYear + dayMonth + dayDay;
  const hours: DayPercentHour[] = [];
  for (let k = 0; k < 12; k += 1) {
    const hp = hourPillar(ds, k);
    const dayHour = scoreA(ds + hp[1]) + scoreA(hp[0] + db) + scoreB(db, hp[1]) + scoreA(hp);
    hours.push({ branch: hp[1], ganzhi: hp, pct: roundHalfEven1(((base + dayHour) / DAY_PERCENT_MAX.hour) * 100) });
  }
  return { pct: roundHalfEven1((base / DAY_PERCENT_MAX.day) * 100), monthYear, dayMonth, dayDay, hours };
}
