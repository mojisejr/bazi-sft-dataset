/**
 * สูตรคะแนนชุด "Mumate Planner Ver1" (ซินแสนุ้ย 25 ธ.ค. 2569) — ชุดเดียวกับที่ใช้พิมพ์เล่ม Planner
 * ใช้กับหน้าเว็บด้วยตั้งแต่ 28 ธ.ค. 2569 เพื่อให้เว็บ แชต และเล่มแสดงเลขเดียวกัน
 *
 *   % รายวันของแต่ละคน = เฉลี่ยระหว่าง "% ของวัน" (day-percent.ts) กับแรงของวันต่อเสาเจ้าของ
 *     แรงต่อเสา = (A(ก้านเรา+กิ่งวัน) + A(ก้านวัน+กิ่งเรา) + B(กิ่งวัน→กิ่งเรา)) ÷ 320
 *     น้ำหนักเสา เดือน 50 · วัน 30 · ปี 10 · ยาม 10
 *   4 สกิล = คู่เสา (A + A + B) ÷ 300: ตัวท็อป วัน×เดือน · อินฟลู วัน×ปี · เรียนรู้ วัน×ยาม · ทรัพย์ เสาวัน/เดือน × เสาที่มีลาภ
 *   คะแนนวัยจร = เสาวันกับตัววัยจรแต่ละ 5 ปี ÷ 300
 *
 * ค่าที่ซินแสอาจแก้ใน Ver2 รวมไว้ที่ VER1. ไม่ทราบเวลาเกิด = ไม่ส่ง hour มา สูตรจะตัดเสายามออกเอง
 */
import { scoreA, scoreB } from "@/lib/bazi/almanac/day-percent";
import type { DayPillar } from "@/lib/bazi/pair-types";

export const VER1 = {
  /** น้ำหนักเสาใน % รายวัน */
  dayWeights: { month: 0.5, day: 0.3, year: 0.1, hour: 0.1 },
  /** % ตั้งแต่นี้ขึ้นไป = วันดาว */
  star: 60,
  /** % ต่ำกว่านี้ (หรือวันชงดิถี) = วันระวัง */
  warn: 40,
  /** กำลังดวง % ต่ำกว่านี้ = ฝั่งอ่อน (หักคะแนนวัยจรที่ถ่ายเท/โชคลาภ) */
  weakBelow: 50,
} as const;

/** สี่เสาของเจ้าของ — hour เว้นได้เมื่อไม่ทราบเวลาเกิด */
export type Ver1Chart = { year: DayPillar; month: DayPillar; day: DayPillar; hour?: DayPillar | null };
type Pos = keyof typeof VER1.dayWeights;
const POSITIONS: readonly Pos[] = ["year", "month", "day", "hour"];

const STEMS = [..."甲乙丙丁戊己庚辛壬癸"];
const BRANCHES = [..."子丑寅卯辰巳午未申酉戌亥"];
const mod = (n: number, m: number) => ((n % m) + m) % m;
const isStem = (x: string) => STEMS.includes(x);

// ธาตุ 0 ไม้ 1 ไฟ 2 ดิน 3 ทอง 4 น้ำ
const ELEMENT: Record<string, number> = {
  甲: 0, 乙: 0, 丙: 1, 丁: 1, 戊: 2, 己: 2, 庚: 3, 辛: 3, 壬: 4, 癸: 4,
  寅: 0, 卯: 0, 巳: 1, 午: 1, 辰: 2, 戌: 2, 丑: 2, 未: 2, 申: 3, 酉: 3, 亥: 4, 子: 4,
};
type Role = "same" | "output" | "wealth" | "power" | "resource";
const ROLES: readonly Role[] = ["same", "output", "wealth", "power", "resource"];
/** บทบาทของ x ต่อดิถี (คู่ธาตุ/ถ่ายเท/โชคลาภ/พิฆาตดิถี/ส่งเสริม) */
const roleOf = (dayStem: string, x: string): Role => ROLES[mod(ELEMENT[x] - ELEMENT[dayStem], 5)];

/** ดวงจาก DB/lunar-javascript บางตัวเป็นอักษร compatibility → แปลงเป็นตัวปกติก่อนเปิดตาราง */
const norm = (p: DayPillar): DayPillar => ({
  stem: p.stem.normalize("NFKC").trim(),
  branch: p.branch.normalize("NFKC").trim(),
});
function normChart(chart: Ver1Chart): Ver1Chart {
  return { year: norm(chart.year), month: norm(chart.month), day: norm(chart.day), hour: chart.hour ? norm(chart.hour) : null };
}
const own = (chart: Ver1Chart) =>
  POSITIONS.flatMap((pos) => {
    const p = chart[pos];
    return p ? [{ pos, p }] : [];
  });

// ── % รายวันของแต่ละคน ───────────────────────────────────────────────────────

export type Ver1DayScore = {
  /** % ของวันสำหรับคนนี้ (จำนวนเต็ม ตรงกับเล่ม Planner) */
  percent: number;
  /** แรงของวันต่อแต่ละเสา 0–100 (null = ไม่ทราบเวลาเกิด) */
  byPillar: Record<Pos, number | null>;
};

/** @param universalPercent "% ของวัน" จาก computeDayPercent (ทศนิยม 1 ตำแหน่ง) */
export function personalDayScore(chart: Ver1Chart, dayPillar: DayPillar, universalPercent: number): Ver1DayScore {
  const t = norm(dayPillar);
  const byPillar: Record<Pos, number | null> = { year: null, month: null, day: null, hour: null };
  const c = normChart(chart);
  // ลำดับบวกตามต้นฉบับ — กันเศษ float ต่างกันตรงขอบปัด .5
  const used = (["month", "day", "year", "hour"] as const).filter((pos) => c[pos]);
  let sum = 0;
  for (const pos of used) {
    const p = c[pos] as DayPillar;
    const s = ((scoreA(p.stem + t.branch) + scoreA(t.stem + p.branch) + scoreB(t.branch, p.branch)) / 320) * 100;
    byPillar[pos] = s;
    sum += s * VER1.dayWeights[pos];
  }
  const weight = c.hour ? 1 : used.reduce((w, pos) => w + VER1.dayWeights[pos], 0);
  return { percent: Math.floor((universalPercent + sum / weight) / 2 + 0.5), byPillar };
}

// ── 4 สกิล ───────────────────────────────────────────────────────────────────

/** คู่เสา 0–1 */
const pair = (x: DayPillar, y: DayPillar) =>
  (scoreA(y.stem + x.branch) + scoreA(x.stem + y.branch) + scoreB(x.branch, y.branch)) / 300;

// กิ่งที่ก้านแต่ละตัว "เชี่ยงแซ" (長生)
const BIRTH_BRANCH: Record<string, string> = Object.fromEntries(STEMS.map((s, i) => [s, "亥午寅酉寅酉巳子申卯"[i]]));

/** สกิลเรียกทรัพย์ 0–1 · null = ดวงไม่มีลาภให้คำนวณ (ราว 2%). ซินแสแจ้งว่าอาจเปลี่ยนทั้งสูตร จึงแยกไว้ต่างหาก */
function wealth(chart: Ver1Chart): { value: number; basis: string[] } | null {
  const dm = chart.day.stem;
  const isWealth = (x: string) => roleOf(dm, x) === "wealth";
  const real = new Set([...STEMS, ...BRANCHES].filter(isWealth));
  // ก้านวันคือตัวเจ้าของเอง จึงไม่นับเป็นตำแหน่งลาภ
  const find = (set: Set<string>) =>
    own(chart).filter(({ pos, p }) => (pos !== "day" && set.has(p.stem)) || set.has(p.branch));
  let found = find(real);
  if (!found.length) {
    // ไม่มีลาภแท้ → ลาภแฝง
    const hidden = new Set([
      ...STEMS.filter((s) => real.has(BIRTH_BRANCH[s]) && !real.has(s)),
      ...STEMS.filter((s) => real.has(s)).map((s) => BIRTH_BRANCH[s]).filter((b) => !real.has(b)),
    ]);
    if (isWealth("戊")) { hidden.add("丙"); hidden.add("丁"); }
    if (isWealth("丙")) hidden.add("己");
    found = find(hidden);
  }
  if (!found.length) return null;

  const { day, month } = chart;
  const parts = new Map<string, number>();
  const put = (key: string, value: () => number) => { if (!parts.has(key)) parts.set(key, value()); };
  for (const { pos, p } of found) {
    for (const base of ["day", "month"] as const) {
      if (pos === base) {
        if (pos === "day") put("day", () => (scoreA(day.stem + day.branch) + scoreB(day.branch, day.branch)) / 200);
      } else if ((pos === "day" || pos === "month")) {
        put("day|month", () => pair(day, month)); // วันเจอเดือน นับครั้งเดียว
      } else {
        put(`${base}|${pos}`, () => pair(chart[base], p));
      }
    }
  }
  const values = [...parts.values()];
  return { value: values.reduce((a, b) => a + b, 0) / values.length, basis: [...parts.keys()] };
}

export type Ver1Skill = { value: number; percent: number; basis: string[] } | null;
export type Ver1Skills = { wealth: Ver1Skill; career: Ver1Skill; friends: Ver1Skill; learning: Ver1Skill };

export function skillScores(input: Ver1Chart): Ver1Skills {
  const c = normChart(input);
  const skill = (value: number, basis: string[]): Ver1Skill => ({
    value: Math.min(1, value),
    percent: Math.min(100, Math.floor(value * 100 + 0.5)),
    basis,
  });
  const w = wealth(c);
  return {
    wealth: w && skill(w.value, w.basis),
    career: skill(pair(c.day, c.month), ["day|month"]),
    friends: skill(pair(c.day, c.year), ["day|year"]),
    learning: c.hour ? skill(pair(c.day, c.hour), ["day|hour"]) : null,
  };
}

// ── คะแนนวัยจร (เส้นทางชีวิต) ────────────────────────────────────────────────

/** คะแนน 12 เชี่ยงแซ เรียง เชี่ยงแซ หมกยก กวงตั่ว ลิ่มกัว ตี้อ๋วง ซวย แป่ ซี่ หมอ เจ๊าะ ทอ เอี้ยง */
const STAGE_SCORE = [80, 40, 90, 100, 110, 30, 20, 10, 50, 0, 60, 70];
const GUIREN: Record<string, string> = {
  甲: "未丑", 戊: "未丑", 庚: "丑未", 乙: "申子", 己: "子申", 丙: "酉亥", 丁: "亥酉", 辛: "寅午", 壬: "卯巳", 癸: "巳卯",
};
const LU_BRANCH: Record<string, string> = Object.fromEntries(STEMS.map((s, i) => [s, "巳午申酉申酉亥子寅卯"[i]]));
const SEAT_PENALTY: Partial<Record<Role, number>> = { output: 2.5, wealth: 2.5, power: 5 };

/** ลำดับเชี่ยงแซ 0–11 ของ target (ก้านหรือกิ่ง) เมื่อเทียบก้าน */
function stageIndex(stem: string, target: string): number {
  const start = BRANCHES.indexOf(BIRTH_BRANCH[stem]);
  const at = BRANCHES.indexOf(isStem(target) ? BIRTH_BRANCH[target] : target);
  return mod(STEMS.indexOf(stem) % 2 === 0 ? at - start : start - at, 12);
}
/** คะแนนเชี่ยงแซของ target เทียบก้าน (0–110) */
export const stageScore = (stem: string, target: string): number => STAGE_SCORE[stageIndex(stem, target)];

function stemAgainst(stem: string, target: string, opts: { seat?: boolean; weak?: boolean } = {}): number {
  const base = stageScore(stem, target);
  if (!base) return 0;
  const role = roleOf(stem, target);
  let score = base;
  if (opts.weak && (role === "output" || role === "wealth")) score -= base * 0.05;
  const penalty = SEAT_PENALTY[role];
  if (opts.seat && penalty) score = Math.max(0, score - penalty);
  if (role === "same" || role === "resource") score += 2.5;
  if (!isStem(target) && GUIREN[stem].includes(target)) score += 2.5;
  if (target === LU_BRANCH[stem]) score += 2.5;
  return score;
}

const STRENGTH_WEIGHTS: ReadonlyArray<[Pos, "stem" | "branch", number]> = [
  ["month", "branch", 1.75], ["day", "branch", 1.5], ["month", "stem", 1.25], ["hour", "stem", 1],
  ["hour", "branch", 1], ["year", "stem", 0.75], ["year", "branch", 0.75],
];
/** ดวงอยู่ฝั่งอ่อนตามสูตรเล่ม Planner — ใช้เฉพาะในคะแนนวัยจร ไม่ใช่กำลังดวงที่หน้าอื่นแสดง */
function isWeak(chart: Ver1Chart): boolean {
  let got = 0;
  let all = 0;
  for (const [pos, part, w] of STRENGTH_WEIGHTS) {
    const p = chart[pos];
    if (!p) continue;
    all += w;
    const role = roleOf(chart.day.stem, p[part]);
    if (role === "same" || role === "resource") got += w;
  }
  return (got / all) * 100 < VER1.weakBelow;
}

/** ปัดจำนวนเต็ม ครึ่งเข้าหาเลขคู่ (ตามต้นฉบับ) */
function roundHalfEven(x: number): number {
  const f = Math.floor(x);
  const r = x - f;
  return r > 0.5 || (r === 0.5 && f % 2 === 1) ? f + 1 : f;
}

/** คะแนนของตัววัยจร 1 ตัว (ก้านหรือกิ่ง = 5 ปี) สำหรับดวงนี้ */
export function luckScorer(input: Ver1Chart): (symbol: string) => number {
  const chart = normChart(input);
  const weak = isWeak(chart);
  const { stem, branch } = chart.day;
  const seat = stemAgainst(stem, branch, { seat: true });
  return (symbol) => {
    const s = symbol.normalize("NFKC").trim();
    const meet = isStem(s) ? stemAgainst(s, branch) : scoreB(s, branch);
    return roundHalfEven(((seat + stemAgainst(stem, s, { weak }) + meet) / 300) * 100);
  };
}
