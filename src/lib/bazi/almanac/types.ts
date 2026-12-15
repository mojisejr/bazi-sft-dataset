/**
 * Types สำหรับฟีเจอร์ "ปฏิทินโหราศาสตร์" (ManvsDay almanac)
 *
 * ดู memory: manvsday-almanac-decode — แกะสูตรจาก knownlage/ManvsDay/ปฏิทิน 2569.xlsx
 * เกือบทุกชั้นต่อวัน = lookup ตามคีย์ (เสาวัน × month-branch); day-pillar-table เป็น fallback.
 */

import type { ThaiLunarInfo } from "@/lib/bazi/thai-lunar";
import type { SpecialDay } from "@/lib/bazi/almanac/special-days";

export type { ThaiLunarInfo };
export type { SpecialDay };

export type GanZhi = string; // เช่น "乙亥"

export type LuckyHour = {
  /** โค้ดคุณภาพยาม B1–B8 ในไฟล์ต้นฉบับ */
  code: string;
  /** ช่วงเวลา เช่น "1:00-2:59" */
  range: string;
  /** กิ่งของยาม (時辰) เช่น 午 */
  branch: string;
  /** ชื่อเทพยาม (黃道) เช่น แชเล้ง */
  god: string;
  /** ความหมายสั้น เช่น ก้าวหน้ารุ่งเรือง */
  meaning: string;
};

export type GateInfo = {
  /** ชื่อประตู 八門 (開/休/生/傷/杜/景/死/驚) */
  name: string;
  /** ทิศของประตูในวันนั้น */
  direction: string;
  /** ความหมายไทยของประตู (เปิด/พักผ่อน/…) */
  meaning: string | null;
  /** คีย์เวิร์ดของประตู 八門 (เหมือน spirit keywords ของ 十神) — โชว์เป็นลิสต์ "8 ประตู · คีย์เวิร์ด" ใน FE */
  keywords: string[];
  /** ชื่อเทพ 十神 ที่อยู่ช่องทิศเดียวกับประตูนี้ (จากคี้มึ้ง) — FE โชว์ชื่อเทพในช่องตาราง; undefined เมื่อไม่มีข้อมูล */
  deity?: string;
  // ── เนื้อหาเอกสารซินแส (gate-info.json) — single source of truth ให้ทั้งปฏิทิน engine และ FE ────────
  /** คำอ่านแต้จิ๋ว (ไค/ฮิว/แซ/เซีย/โต๋ว/เก้ง/ซี่/เกีย) */
  reading?: string;
  /** keyword สั้น (เริ่มต้นสิ่งใหม่/พักผ่อน/การเงิน/…) — บันทัด 2 ของลิสต์ */
  keyword?: string;
  /** ความหมาย (ลิสต์) — บันทัด 3 ของลิสต์ */
  meanings?: string[];
  /** ธาตุของประตู (ไม้/ไฟ/ดิน/ทอง/น้ำ) — ใช้กำหนดสี */
  element?: string;
};

export type SpiritInfo = {
  /** ชื่อเทพ 八神 (陳/雀/地/天/符/蛇/陰/合) */
  name: string;
  /** คีย์เวิร์ดธุรกิจ 4 คำของเทพนั้น */
  keywords: string[];
  /** ทิศของเทพในวันนั้น (จากคี้มึ้ง 8 ประตู 8 เทพ) — undefined เมื่อไม่มีข้อมูล */
  direction?: string;
  // ── เนื้อหาเอกสารซินแส (spirit-info.json) — single source of truth ────────
  /** คำอ่านแต้จิ๋ว (ฮู้/ที/ตี่/…) */
  reading?: string;
  /** keyword สั้น (ผู้นำ/จัดฉาก/กลยุทธ์/…) — บันทัด 2 */
  keyword?: string;
  /** ความหมาย (ลิสต์) — บันทัด 3 */
  meanings?: string[];
  /** ธาตุของเทพ (ไม้/ไฟ/ดิน/ทอง/น้ำ) — ใช้กำหนดสี */
  element?: string;
};

export type ColorInfo = {
  /** ธาตุ (ไม้/ไฟ/ดิน/ทอง/น้ำ) */
  element: string;
  /** สีมงคล (ข้อความ) */
  colors: string;
};

export type PatronInfo = {
  /** กิ่งนักษัตร (干支 branch) */
  branch: string;
  /** เลขกำกับในไฟล์ต้นฉบับ */
  number: number | null;
  /** คำไทย เช่น "คนเกิดปีวอก" */
  zodiac: string;
};

export type AsuraDirections = {
  /** ทิศอสูรวัน (三煞 ตาม branch เสาวัน) */
  day: string;
  /** ทิศอสูรเดือน */
  month: string;
  /** ทิศอสูรปี */
  year: string;
};

export type DeityStar = {
  /** ชื่อดาว เช่น วันธงชัย / วันแตกวัน */
  name: string;
  /** กิจกรรมที่เหมาะ (ดี) หรือควรเลี่ยง (ร้าย) */
  activity: string | null;
};

/** ดาวประจำวันชุดใหม่ (day-stars) — มี polarity ดี/ร้าย */
export type DayStar = {
  name: string;
  activity: string | null;
  polarity: "good" | "bad";
};

export type MonthInfo = {
  /** เสาเดือนเต็ม (干支 เช่น 丁酉) — ราศีบน(ก้าน)+ล่าง(กิ่ง) */
  pillar?: string | null;
  /** เทพประจำเดือน */
  deity: string | null;
  /** ทิศไฉ่ซิ้ง (เทพโชคลาภ) ประจำเดือน */
  caishenDir: string | null;
  /** ทิศลาภเดือน */
  lapDir: string | null;
  /** ทิศอสูรเดือน (三煞 ตามกิ่งเดือน) = "ทิศร้าย" ประจำเดือน */
  asuraDir: string | null;
  /** ทิศ 八神 ระดับเดือน [ตัวอักษร, ทิศ] (สกัดจากปฏิทินจริง) */
  spiritDirs: [string, string][] | null;
  /** คี้มึ้งเดือน (奇門) = ก้านสวรรค์ของเสาเดือน เช่น 丙/丁 (จากเอกสารซินแส) */
  kimeng?: string | null;
  /** ตาราง 8 ประตูประจำเดือน (奇門) → ทิศ + เทพ (จากคี้มึ้งเดือน) — โชว์เป็นกริดในการ์ด "ดวงประจำเดือน" */
  gates?: GateInfo[] | null;
};

export type YearInfo = {
  /** เสาปี (干支) เช่น 丙午 */
  pillar: string;
  /** ทิศอสูรปี (三煞 ตามกิ่งปี) */
  asuraDir: string | null;
  /** ทิศไฉ่ซิ้งปี (เทพโชคลาภ) */
  caishenDir: string | null;
  /** ทิศโชคลาภปี */
  lapDir: string | null;
  /** เทพประจำปี */
  deity: string | null;
  /** ทิศ 八神 ระดับปี [ตัวอักษร, ทิศ] (สกัดจากปฏิทินจริง) */
  spiritDirs: [string, string][] | null;
  /** คี้มึ้งปี (奇門) = ก้านสวรรค์ของเสาปี เช่น 丙 (จากเอกสารซินแส) */
  kimeng?: string | null;
  /** ตาราง 8 ประตูประจำปี (奇門) → ทิศ + เทพ (จากคี้มึ้งปี) — โชว์เป็นกริดในการ์ด "ดวงประจำปี" */
  gates?: GateInfo[] | null;
};

/** ขอบสารทของวัน (จากปฏิทิน 150 ปี) — major=สารทใหญ่/เปลี่ยนเดือน, minor=สารทเล็ก */
export type SolarTermInfo = {
  kind: "major" | "minor";
  /** ชื่อสารทจีน เช่น 立秋 */
  name: string;
  /** ชื่อไทย/ทับศัพท์ */
  nameTh: string;
  /** เวลา HH:MM ที่สารทตก */
  time: string;
  /** true = วันเปลี่ยนเดือน BaZi (節) */
  isMonthChange: boolean;
};

/** เรคคอร์ดในตาราง lookup (สกัดจากไฟล์ต้นฉบับ) — ใช้ทั้ง day-pillar และ day×month-branch */
export type AlmanacRecord = {
  officer: string | null;
  officer_desc: string | null;
  deity_key: string | null;
  deity: string | null;
  deities?: string[] | null;
  color_primary: [string | null, string | null] | null;
  color_secondary: [string | null, string | null] | null;
  lucky_dir: string | null;
  asura_dir: string | null;
  patrons: [string | null, number | null, string | null][] | null;
  gates: [string | null, string | null][] | null;
  spirits: (string | null)[] | null;
  lucky_hours: [string | null, string | null][] | null;
  scores: number[];
  max: number[];
  holy_day?: boolean;
};

export type StrengthScore = {
  /** [T,T, D,D,D,D, DM,DM, M,M, Y,Y] */
  values: number[];
  max: number[];
  /** K = Σvalues / Σmax (กำลังรวม) */
  ratioTotal: number;
  /** E = กลุ่ม D / max(D) (กำลังดิถีวัน — ตัวเลขเด่นในไฟล์ต้นฉบับ) */
  ratioDay: number;
  /** true = สกัดตรงจากไฟล์ต้นฉบับ; false = ประมาณจากโมเดลฤดู (เดือน autumn 申酉戌亥) */
  exact: boolean;
};

export type Pillar = {
  stem: string;
  branch: string;
  ganzhi: GanZhi;
  /** ธาตุของก้าน (天干) */
  element: string;
};

export type AlmanacDay = {
  /** ค.ศ. ISO date "YYYY-MM-DD" */
  date: string;
  /** พ.ศ. */
  yearBE: number;
  /** วันในสัปดาห์ (ไทย) */
  weekday: string;
  dayPillar: Pillar;
  monthPillar: Pillar;
  yearPillar: Pillar;
  officer: string | null;
  officerDesc: string | null;
  /** 建除 (jianchu) ของวัน — ชื่อ + ความหมาย (คำนวณจากกิ่งเดือน → กิ่งวัน) */
  jianchu: { name: string; meaning: string } | null;
  /** 黃道 (รหัส B — เทพประจำวัน) ของวัน — ชื่อเทพ + ความหมาย + ดี/ร้าย (คำนวณจากกิ่งเดือน → กิ่งวัน, มีทุกวัน) */
  huangdao: { god: string; meaning: string; good: boolean } | null;
  /** กิจกรรมพิเศษแนะนำของวัน (Calendar#3) — ***ไม่ใช่ฤกษ์ยาม*** ใช้ร่วม % วันดีกับดวง; โหมด Advance */
  recommendedActivities: { key: string; title: string; dayLabel: string; desc: string }[];
  /** เทพประจำวัน (อาจมี 1–2 องค์) */
  deities: string[];
  deity: string | null;
  deityKey: string | null;
  colors: ColorInfo[];
  luckyDirection: string | null;
  asura: AsuraDirections;
  patrons: PatronInfo[];
  gates: GateInfo[];
  spirits: SpiritInfo[];
  luckyHours: LuckyHour[];
  monthInfo: MonthInfo;
  yearInfo: YearInfo;
  /** ดาวประจำวัน (ชุดใหม่) ที่เข้าเกณฑ์ของวัน */
  dayStars: DayStar[];
  /** ขอบสารทของวัน (null = ไม่ใช่วันสารท) */
  solarTerm: SolarTermInfo | null;
  /** ข้อมูลจันทรคติไทย (ขึ้น/แรม ค่ำ เดือน + วันพระ) */
  thaiLunar: ThaiLunarInfo;
  /** วันสำคัญ (ศาสนา/ราชการ/เทศกาลไทย/จีน/วันพระจีน) */
  specialDays: SpecialDay[];
  /** ไหว้องค์เทพประจำวัน (ตาม day-ganzhi 60 — เอกสารซินแส) */
  worshipDeities: string[];
  /** สีเสื้อประจำวัน (納音 + โทนสี — ตาม day-ganzhi 60) */
  shirtColors: { navin: string; colors: string[] } | null;
  /** ทิศประจำวัน: ทิศโชคลาภ / ผู้อุปถัมภ์(องศา+ปีนักษัตร) / ทิศร้าย (ตาม day-ganzhi 60) */
  dayDirections: { fortune: string; patrons: { degree: string; zodiac: string }[]; bad: string } | null;
  /** หมายเหตุที่ผู้ใช้แก้รายวัน (override) — null ถ้าไม่มี */
  note: string | null;
  strength: StrengthScore;
  /** % ของวัน + % 12 ยาม สูตรใหม่ (เดือน×ปี + วัน×เดือน + วันกับวัน)/1170 — day-percent.ts */
  dayPercent: import("@/lib/bazi/almanac/day-percent").DayPercent;
  /** คะแนนสากล (คุณภาพวัน ไม่ขึ้นกับดวงใคร) = % ของวันสูตรใหม่ ปัดเป็นจำนวนเต็ม — universal-score.ts */
  universal: { score: number; label: "ดีเยี่ยม" | "ดี" | "พอใช้" | "ระวัง" };
};

export type AlmanacMonth = {
  yearBE: number;
  /** เดือนปฏิทินสากล 1–12 */
  month: number;
  days: AlmanacDay[];
};

export type AlmanacYear = {
  yearBE: number;
  months: AlmanacMonth[];
};
