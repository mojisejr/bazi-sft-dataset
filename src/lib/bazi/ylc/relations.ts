/**
 * Your Life Code — กฎความสัมพันธ์ที่บท 4–15 ใช้ร่วมกัน (ฮะ ชง เฮ้ง ไห่ ผั่ว กุ้ยนั้ง คลังทรัพย์ ธาตุปรับดวง)
 *
 * คู่เชี่ยงแซ A/B: A = ดิถีเจอตัวนั้น · B = ตัวนั้นบนราศีล่างของเสาตัวเอง (ถ้าเป็นราศีล่าง = ราศีบนของเสานั้น)
 */
import {
  elementIndex,
  isPhua,
  isStem,
  roleIndex,
  stageOf,
  type YlcChart,
} from "@/lib/bazi/ylc/chart";

/** ลำดับเสาใน YlcChart */
export const HOUR = 0;
export const DAY = 1;
export const MONTH = 2;
export const YEAR = 3;

export type LuckItem = { char: string; startAge: number; endAge: number; isCurrent: boolean };

/** ทุกอย่างที่บท 4–15 ต้องใช้ */
export type YlcInput = {
  chart: YlcChart;
  strengthId: string;
  /** คะแนนกำลังดิถี เต็ม 8 (ไม่ใส่ = ใช้ค่ากลางของระดับ) */
  strengthScore?: number;
  gender?: "male" | "female";
  /** ค.ศ. */
  birthYear?: number;
  /** วัยจร ตัวละ 5 ปี ราศีบนก่อนราศีล่าง */
  luck: LuckItem[];
  /** อายุจีนปัจจุบัน (ปีเกิดนับเป็น 1) */
  age?: number;
};

export const STEMS = "甲乙丙丁戊己庚辛壬癸";
export const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
export const isYang = (c: string): boolean => (isStem(c) ? STEMS : BRANCHES).indexOf(c) % 2 === 0;
export const YANG_STEM_OF = ["甲", "丙", "戊", "庚", "壬"] as const;

export type Quality = "good" | "bad" | "mixed";
const GOOD = new Set(["เชี่ยงแซ", "กวงตั่ว", "ลิ่มกัว", "ตี้อ๋วง", "หมอ", "ทอ", "เอี๊ยง"]);
const BAD = new Set(["ซวย", "เจ๊าะ", "ซี่"]);
export const quality = (stage: string): Quality => (GOOD.has(stage) ? "good" : BAD.has(stage) ? "bad" : "mixed");

const inPairs = (pairs: string, a: string, b: string): boolean =>
  pairs.split(" ").some((p) => p === a + b || p === b + a);

/** ฮะ 6 คู่ → ธาตุที่ได้ */
const HE6: Record<string, number> = { 子丑: 2, 寅亥: 0, 卯戌: 1, 辰酉: 3, 巳申: 4, 午未: 1 };
/** ธาตุที่ได้จากฮะราศีล่าง (-1 = ไม่ฮะ) */
export const he6 = (a: string, b: string): number => HE6[a + b] ?? HE6[b + a] ?? -1;
export const isHe6 = (a: string, b: string): boolean => he6(a, b) >= 0;
export const isStemHe = (a: string, b: string): boolean => inPairs("甲己 乙庚 丙辛 丁壬 戊癸", a, b);
export const isChong = (a: string, b: string): boolean => inPairs("子午 卯酉 寅申 巳亥 辰戌 丑未", a, b);
export const isHai = (a: string, b: string): boolean => inPairs("子未 丑午 寅巳 卯辰 申亥 酉戌", a, b);
/** a เฮ้ง b (มีทิศ) */
const hengTo = (a: string, b: string): boolean => "子卯 卯子 寅巳 巳申 申寅 丑戌 戌未 未丑".split(" ").includes(a + b);
export const isHeng = (a: string, b: string): boolean => hengTo(a, b) || hengTo(b, a);
/** จื่อเฮ้ง — ต้องมีตัวเดียวกันสองที่ */
export const isSelfHeng = (a: string, b: string): boolean => a === b && "辰午酉亥".includes(a);

export type Clash = "ชง" | "เฮ้ง" | "จื่อเฮ้ง" | "ไห่";
export function clashesOf(a: string, b: string): Clash[] {
  const out: Clash[] = [];
  if (isChong(a, b)) out.push("ชง");
  if (isHeng(a, b)) out.push("เฮ้ง");
  if (isSelfHeng(a, b)) out.push("จื่อเฮ้ง");
  if (isHai(a, b)) out.push("ไห่");
  return out;
}

/** ซำเฮ้งครบชุด: 寅巳申 พาหะ · 丑戌未 ดิน */
export const SAM_HENG = { travel: "寅巳申", earth: "丑戌未" } as const;
export const hasAll = (branches: readonly string[], group: string): boolean =>
  [...group].every((b) => branches.includes(b));

/** ราศีแฝง */
export const HIDDEN: Record<string, string> = {
  子: "癸", 丑: "己癸辛", 寅: "甲丙戊", 卯: "乙", 辰: "戊乙癸", 巳: "丙戊庚",
  午: "丁己", 未: "己丁乙", 申: "庚壬戊", 酉: "辛", 戌: "戊辛丁", 亥: "壬甲",
};

/** กุ้ยนั้งราศีล่างประจำดิถี */
export const GUIREN: Record<string, string> = {
  甲: "丑未", 乙: "子申", 丙: "酉亥", 丁: "酉亥", 戊: "丑未", 己: "子申", 庚: "丑未", 辛: "寅午", 壬: "卯巳", 癸: "卯巳",
};
/** กุ้ยนั้งแบบเต็มของบทผู้อุปถัมภ์ (รวมราศีบนที่อยู่ในกุ้ยนั้ง) */
export const GUIREN_WITH_STEMS: Record<string, string> = {
  甲: "丑未", 乙: "子申辛壬", 丙: "酉亥甲", 丁: "酉亥", 戊: "未丑", 己: "申子壬", 庚: "未丑", 辛: "午寅乙丙戊", 壬: "卯巳庚癸", 癸: "卯巳庚癸",
};

/** คลังทรัพย์ประจำดิถี และตัวที่ทำให้คลังแตก (full 100% · semi 80%) */
const CHAIKHO: Record<string, readonly [store: string, full: string, semi: string]> = {
  甲: ["辰", "丙", "辛"], 乙: ["辰", "丙", "辛"], 丙: ["丑", "己", "甲"], 丁: ["丑", "己", "甲"], 戊: ["辰", "丙", "辛"],
  己: ["辰", "丙", "辛"], 庚: ["未", "癸", "戊"], 辛: ["未", "癸", "戊"], 壬: ["戌", "庚", "乙"], 癸: ["戌", "庚", "乙"],
};
export const treasury = (dm: string) => {
  const [store, full, semi] = CHAIKHO[dm]!;
  return { store, full, semi };
};

/** ทางแก้ของแต่ละสภาวะ: ด้านบวก · ด้านลบ · สภาวะที่มาแก้ (ตัวแรกคือตัวหลัก) */
export const REMEDY: Record<string, { plus: string; minus: string; by: string[] }> = {
  เชี่ยงแซ: { plus: "การเริ่มต้นสิ่งใหม่", minus: "ความคิดปรุงแต่ง", by: ["ซี่"] },
  หมกยก: { plus: "ความหลงใหลในสิ่งที่ทำ", minus: "การหมกมุ่นมากเกินไป", by: ["ซี่"] },
  กวงตั่ว: { plus: "การใช้วิชาความรู้", minus: "ความเข้าใจผิด", by: ["ซวย"] },
  ลิ่มกัว: { plus: "คุณงามความดี", minus: "ความถือตัว", by: ["เจ๊าะ"] },
  ตี้อ๋วง: { plus: "อำนาจวาสนา", minus: "การใช้อำนาจผิดทาง", by: ["เอี๊ยง"] },
  ซวย: { plus: "ความรู้เก่าที่ผ่านการพิสูจน์แล้ว", minus: "ความล้าสมัย", by: ["กวงตั่ว"] },
  แป่: { plus: "ความขยันและการปรับเปลี่ยน", minus: "ความฟุ้งซ่าน", by: ["ซี่"] },
  ซี่: { plus: "สมาธิและจิตใจที่สงบ", minus: "ความเบื่อหน่ายและเฉื่อยชา", by: ["เชี่ยงแซ", "หมกยก", "แป่"] },
  หมอ: { plus: "ความเอาใจใส่และการสะสม", minus: "การปิดกั้นไม่บอกกล่าว", by: ["ทอ"] },
  เจ๊าะ: { plus: "โอกาสได้ทิ้งสิ่งเก่าที่ไม่ดีออกไป", minus: "การทำลายล้าง", by: ["ลิ่มกัว"] },
  ทอ: { plus: "การริเริ่ม", minus: "ความเปราะบางที่ต้องคอยดูแล", by: ["หมอ"] },
  เอี๊ยง: { plus: "ความเอาใจใส่", minus: "ความเป็นเด็กที่ต้องคอยดูแล", by: ["ตี้อ๋วง"] },
};

/** สิ่งที่ต้องทำเมื่อใช้สภาวะนั้นเป็นตัวแก้ */
const CURE: Record<string, string> = {
  เชี่ยงแซ: "ชวนกันเริ่มสิ่งใหม่ ๆ ให้ชีวิตมีชีวิตชีวา",
  กวงตั่ว: "ชวนกันเรียนรู้สิ่งใหม่ แล้วใช้ความรู้และเหตุผลแก้ปัญหา",
  ลิ่มกัว: "ยึดความดีและความถูกต้องเป็นหลัก ทำดีต่อกันอย่างจริงใจ",
  ตี้อ๋วง: "กล้าตัดสินใจและเป็นหลักให้กันมากขึ้น",
  ซวย: "ทบทวนประสบการณ์เก่าและฟังคนที่ผ่านมาก่อน แล้วค่อยตัดสินใจ",
  ซี่: "ฝึกใจให้นิ่ง และโฟกัสกับสิ่งตรงหน้าทีละเรื่อง",
  หมอ: "เอาใจใส่กันอย่างสม่ำเสมอ และค่อย ๆ สะสมความมั่นคง",
  เจ๊าะ: "ลดความถือตัว แล้วปล่อยวางเรื่องเล็กน้อย",
  ทอ: "ค่อย ๆ เปิดใจเล่าเรื่องที่เก็บไว้ทีละเรื่อง",
  เอี๊ยง: "ลดความแข็งลง แล้วหันมาเอาใจใส่ดูแลกัน",
};
export const cureOf = (stage: string): string => CURE[REMEDY[stage]!.by[0]!]!;

/** คนประจำเสา เรียงยาม วัน เดือน ปี */
export const PEOPLE = ["ลูกหลานและบริวาร", "คู่ครอง", "ครอบครัวและที่ทำงาน", "ผู้ใหญ่และสังคมภายนอก"] as const;

/** A/B ของตัวอักษร char ในเสา col */
export function pairOf(chart: YlcChart, col: number, char: string): { a: string; b: string } {
  const { stem, branch } = chart[col]!;
  return { a: stageOf(chart[DAY].stem, char), b: isStem(char) ? stageOf(char, branch) : stageOf(stem, branch) };
}

export type Item = { col: number; char: string; kind: "stem" | "branch" };
/** ตัวอักษรในดวงที่เป็นธาตุนั้น เรียงเสายาม → ปี (ไม่นับดิถี) */
export function itemsOf(chart: YlcChart, element: number): Item[] {
  return chart.flatMap((p, col) => {
    const out: Item[] = [];
    if (col !== DAY && elementIndex(p.stem) === element) out.push({ col, char: p.stem, kind: "stem" });
    if (elementIndex(p.branch) === element) out.push({ col, char: p.branch, kind: "branch" });
    return out;
  });
}
/** ธาตุที่มีบทบาท role (0 คู่ธาตุ … 4 ส่งเสริม) ต่อดิถี */
export const elementOfRole = (dm: string, role: number): number => (elementIndex(dm) + role) % 5;

/** ทุกตัวในดวงยกเว้นดิถี */
export const allChars = (chart: YlcChart): string[] =>
  chart.flatMap((p, col) => (col === DAY ? [p.branch] : [p.stem, p.branch]));

/** เสาที่มาฮะราศีล่างของเสา col (เสาที่ชัดกว่าก่อน: ปี → ยาม) */
export const heMates = (chart: YlcChart, col: number): number[] =>
  [YEAR, MONTH, DAY, HOUR].filter((j) => j !== col && isHe6(chart[col]!.branch, chart[j]!.branch));

/** ผั่วของเสา: null = ไม่ผั่ว · mendedBy = เสาที่มาฮะแล้วช่วยประสาน */
export function phuaOf(chart: YlcChart, col: number): { mendedBy: number | null } | null {
  return isPhua(chart[col]!) ? { mendedBy: heMates(chart, col)[0] ?? null } : null;
}

/** คลังทรัพย์แตกในพื้นดวงหรือไม่ — ต้องมีทั้งคลังและตัวทำลายอยู่ในดวง */
export function treasuryDamage(chart: YlcChart): "full" | "semi" | null {
  const { store, full, semi } = treasury(chart[DAY].stem);
  const chars = allChars(chart);
  if (!chars.includes(store)) return null;
  return chars.includes(full) ? "full" : chars.includes(semi) ? "semi" : null;
}

export const isWeak = (id: string): boolean => id === "weak" || id === "very-weak";

/**
 * ธาตุปรับดวง (เรียงตามลำดับที่ใช้ก่อน)
 * แข็งเกิน = ถ่ายเท · แข็ง = ถ่ายเท/โชคลาภ · อ่อน = ส่งเสริม/คู่ธาตุ · อ่อนเกิน = คู่ธาตุ/ส่งเสริม
 * สมดุล = ดูวัยจรปัจจุบันว่าดันดวงไปทางไหน แล้วใช้ธาตุฝั่งตรงข้ามมาคาน
 */
export function adjustElements({ chart, strengthId, luck }: YlcInput): number[] {
  const dm = chart[DAY].stem;
  const roles = ((): number[] => {
    if (strengthId === "very-strong") return [1];
    if (strengthId === "strong") return [1, 2];
    if (strengthId === "weak") return [4, 0];
    if (strengthId === "very-weak") return [0, 4];
    const now = luck.find((l) => l.isCurrent);
    const role = now ? roleIndex(dm, now.char) : 0;
    if (role === 0 || role === 4) return [1, 2];
    return role === 3 ? [4, 0] : [0, 4];
  })();
  return roles.map((r) => elementOfRole(dm, r));
}

/** ธาตุที่พิฆาตดิถี */
export const controllingElement = (dm: string): number => elementOfRole(dm, 3);

export const joinAnd = (parts: readonly string[]): string =>
  parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(" ")} และ${parts.at(-1)}`;
export const unique = <T>(list: readonly T[]): T[] => [...new Set(list)];
export const paragraphs = (parts: ReadonlyArray<string | false | null | undefined>): string =>
  parts.filter(Boolean).join("\n\n");
export const sentence = (parts: ReadonlyArray<string | false | null | undefined>): string =>
  parts.filter(Boolean).join(" ");
