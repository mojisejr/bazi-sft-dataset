/**
 * บทที่ 12 — วัยจร ตัวละ 5 ปี (ราศีบนก่อนราศีล่าง)
 * ✅ = ด้านดีของช่วงนั้น · ❌ = เริ่มจากเรื่องที่หนักที่สุดก่อน
 */
import { annualGanzhi } from "@/lib/bazi/annual-ganzhi";
import { isStem, PHUA_PILLARS, roleIndex, stageOf } from "@/lib/bazi/ylc/chart";
import data from "@/lib/bazi/ylc/content/ylc-lifetime.json";
import { HEALTH_NOTE, organNames } from "@/lib/bazi/ylc/health";
import {
  clashesOf,
  DAY,
  GUIREN,
  hasAll,
  HOUR,
  isHe6,
  isHeng,
  isSelfHeng,
  joinAnd,
  MONTH,
  paragraphs,
  quality,
  SAM_HENG,
  sentence,
  treasury,
  unique,
  YEAR,
  type YlcInput,
} from "@/lib/bazi/ylc/relations";

type Phase = "early" | "learn" | "work" | "senior";
type Line = { do: string; dont: string };
const banks = data.banks as Record<Phase, Record<string, Line>>;

/** จุดตัดอายุ: เล็ก ≤7 · เรียน ≤22 · ทำงาน ≤62 · สูงอายุ */
export const phaseOf = (startAge: number): Phase =>
  startAge <= 6 ? "early" : startAge <= 22 ? "learn" : startAge <= 62 ? "work" : "senior";

const PEOPLE_BY_PHASE: Record<Phase, readonly string[]> = {
  early: ["พี่น้อง", "คนใกล้ตัว", "คนในบ้าน", "ผู้ใหญ่"],
  learn: ["เพื่อนรุ่นน้อง", "เพื่อนสนิท", "ครอบครัว", "ครูและโรงเรียน"],
  work: ["ลูกน้อง", "คู่ครองและหุ้นส่วน", "งานและครอบครัว", "ลูกค้าและผู้ใหญ่"],
  senior: ["ลูกหลาน", "คู่ครอง", "คนในบ้าน", "คนรู้จักในสังคม"],
};

const SCORE_OF_LEVEL: Record<string, number> = { "very-weak": 1.5, weak: 3, balanced: 4.75, strong: 6.25, "very-strong": 7.25 };
/** แต้มที่วัยจรเพิ่ม/ลดกำลังดวง: [สภาวะดี, สภาวะเสีย/ปนกัน] ตามบทบาท */
const POINTS: readonly (readonly [number, number])[] = [[1, 0.5], [-0.5, -1], [-0.5, -1], [-1.5, -2], [1, 0.5]];

export type Heavy = "leak" | "half-leak" | "accident" | "chronic" | "broken" | "earth-trio" | "travel-trio" | "fame-trio" | "self";
export type Period = {
  startAge: number;
  endAge: number;
  isCurrent: boolean;
  char: string;
  stage: string;
  /** กำลังดวงหลังเจอวัยจร 0–1 */
  power: number;
  heavy: Heavy[];
  good: boolean;
  caution: boolean;
};

const baseScore = (i: YlcInput): number => i.strengthScore ?? SCORE_OF_LEVEL[i.strengthId] ?? 4;

/** เรื่องหนักที่ตัวอักษร x พามา (partner = อีกตัวในเสาเดียวกัน · extra = ราศีล่างอื่นที่กำลังทำงานอยู่ เช่น วัยจร) */
function heavyOf({ chart }: YlcInput, x: string, partner: string | undefined, extra: readonly string[] = []): Heavy[] {
  const dm = chart[DAY].stem;
  const { full, semi } = treasury(dm);
  const stage = stageOf(dm, x);
  const natal = chart.map((p) => p.branch);
  const out: Heavy[] = [];
  if (x === full) out.push("leak");
  if (x === semi) out.push("half-leak");
  if (stage === "เจ๊าะ") out.push("accident");
  if (stage === "ซวย") out.push("chronic");
  if (partner && PHUA_PILLARS.has(isStem(x) ? x + partner : partner + x)) out.push("broken");
  if (!isStem(x)) {
    if (natal.some((b) => isHeng(x, b))) out.push("accident");
    const all = [...natal, x];
    if (SAM_HENG.earth.includes(x) && hasAll(all, SAM_HENG.earth)) out.push("earth-trio");
    if (SAM_HENG.travel.includes(x) && hasAll(all, SAM_HENG.travel)) out.push("travel-trio");
    if ("子午卯酉".includes(x) && hasAll(all, "子午卯酉")) out.push("fame-trio");
    if ([...natal, ...extra].some((b) => isSelfHeng(x, b))) out.push("self");
  }
  return unique(out);
}

/** ธาตุที่ช่วยปรับดวงและได้สภาวะดี = ช่วงดี · สภาวะเสียหรือธาตุพิฆาต = ช่วงควรระวัง */
export function periods(input: YlcInput): Period[] {
  const dm = input.chart[DAY].stem;
  const base = baseScore(input);
  return input.luck.map((l, i) => {
    const role = roleIndex(dm, l.char);
    const stage = stageOf(dm, l.char);
    const good = quality(stage) === "good";
    const mate = isStem(l.char) ? input.luck[i + 1] : input.luck[i - 1];
    const partner = mate && isStem(mate.char) !== isStem(l.char) ? mate.char : undefined;
    const helpful = base / 8 < 0.5 ? [0, 4] : [1, 2];
    return {
      startAge: l.startAge,
      endAge: l.endAge,
      isCurrent: l.isCurrent,
      char: l.char,
      stage,
      power: (base + (stage === "เจ๊าะ" ? 0 : POINTS[role]![good ? 0 : 1])) / 8,
      heavy: heavyOf(input, l.char, partner),
      good: good && helpful.includes(role),
      caution: quality(stage) === "bad" || role === 3,
    };
  });
}

const moodOf = (power: number): string =>
  power < 0.2 ? "ช่วงเฝ้าระวัง" : power < 0.5 ? "ช่วงที่ต้องอาศัยคนช่วย" : power < 0.85 ? "ช่วงที่ดวงมีกำลัง" : "ช่วงที่กำลังล้น ควรผ่อนแรง";

/** เรื่องหนัก → ข้อความ (organs = อวัยวะที่เกี่ยวข้อง) */
function heavyText(kind: Heavy, phase: Phase, organs: string): string {
  const young = phase === "early" || phase === "learn";
  switch (kind) {
    case "leak":
      return young
        ? "ช่วงนี้ครอบครัวควรระวังเรื่องค่าใช้จ่าย เงินเก็บรั่วไหลง่าย"
        : "ช่วงนี้ต้องระวังเรื่องการเงินเป็นพิเศษ เก็บเงินไม่ค่อยอยู่ ไม่ควรค้ำประกันหรือให้ใครยืมเงินก้อนใหญ่";
    case "half-leak":
      return young ? "ช่วงนี้มีค่าใช้จ่ายเกินจำเป็นได้ง่าย" : "ช่วงนี้ต้องระวังเงินรั่วไหลและการใช้จ่ายเกินตัว";
    case "accident":
      return `ช่วงนี้ต้องระวังสุขภาพและอุบัติเหตุเป็นพิเศษ${young || !organs ? "" : ` โดยเฉพาะ${organs}`}`;
    case "chronic":
      return young ? "ช่วงนี้มักป่วยซ้ำหรือมีปัญหาเดิมวนกลับมา" : `ช่วงนี้ต้องระวังปัญหาเรื้อรังที่สะสมมานาน${organs && ` โดยเฉพาะ${organs}`}`;
    case "broken":
      return young ? "มักทำแล้วหยุด ไม่ต่อเนื่อง" : "งานมักทำแล้วหยุด ไม่ต่อเนื่อง จึงควรวางแผนให้ชัดก่อนลงมือ";
    case "earth-trio":
      return "ช่วงนี้มีแรงกดดันเรื่องเงินและทรัพย์สิน ไม่ควรลงทุนเสี่ยงหรือเซ็นเอกสารโดยไม่ตรวจ";
    case "travel-trio":
      return "ช่วงนี้ต้องระวังการเดินทางเป็นพิเศษ ควรตรวจรถและไม่เร่งรีบ";
    case "fame-trio":
      return "ช่วงนี้ต้องระวังเรื่องชื่อเสียง ไม่ควรพูดหรือโพสต์ด้วยอารมณ์";
    case "self":
      return "มักคิดมากและกดดันตัวเอง จึงควรมีคนให้ระบาย";
  }
}

/** เรื่องหนักสูงสุด 3 เรื่อง บอกอวัยวะครั้งเดียว */
function heavyLines(input: YlcInput, x: string, phase: Phase, heavy: readonly Heavy[]): string[] {
  const organs = organNames([input.chart[DAY].stem, x]);
  const withOrgans = heavy.find((h) => h === "accident" || h === "chronic");
  return heavy.slice(0, 3).map((h) => heavyText(h, phase, h === withOrgans ? organs : ""));
}

/** คนที่มาช่วย/มากระทบ จากราศีล่าง x (ไม่ซ้ำกับเรื่องหนัก) */
function peopleText({ chart }: YlcInput, x: string, phase: Phase): { help: string | false; harm: string | false } {
  if (isStem(x)) return { help: false, harm: false };
  const cols = [YEAR, MONTH, DAY, HOUR];
  const who = PEOPLE_BY_PHASE[phase];
  const name = (list: number[]) => joinAnd(unique(list.map((c) => who[c]!)));
  const kinds = (c: number) => clashesOf(x, chart[c]!.branch);
  const he = cols.filter((c) => isHe6(x, chart[c]!.branch));
  const chong = cols.filter((c) => kinds(c).includes("ชง"));
  const press = cols.filter((c) => kinds(c).includes("เฮ้ง") && !chong.includes(c));
  const hai = cols.filter((c) => kinds(c).includes("ไห่"));
  return {
    help: sentence([
      he.length > 0 && `${name(he)}ช่วยหนุน`,
      GUIREN[chart[DAY].stem]!.includes(x) && "มีคนมีบุญคอยช่วยในยามจำเป็น",
    ]),
    harm: sentence([
      chong.length > 0 && `เรื่องของ${name(chong)}มีการเปลี่ยนแปลงกะทันหัน`,
      press.length > 0 && `มีแรงกดดันจาก${name(press)}`,
      hai.length > 0 && `ระวังความเข้าใจผิดลับหลังจาก${name(hai)}`,
    ]),
  };
}

function doDont(input: YlcInput, x: string, phase: Phase, stage: string, heavy: Heavy[], strong: boolean): string {
  const line = banks[phase][stage]!;
  const { help, harm } = peopleText(input, x, phase);
  return [
    `✅ **ควรทำ** ${sentence([strong && phase === "work" && "ดวงมีกำลัง ควรเดินหน้าเต็มที่", line.do, help])}`,
    `❌ **ไม่ควรทำ** ${sentence([...heavyLines(input, x, phase, heavy), line.dont, harm])}`,
  ].join("\n");
}

const LIFETIME_OPENING: Record<string, string> = {
  "very-weak": "ดวงของคุณมีพื้นฐานกำลังน้อย จังหวะชีวิตจึงขึ้นกับแต่ละช่วงวัยมาก ช่วงที่ดีควรรุก ส่วนช่วงที่อ่อนควรตั้งรับ ทำเฉพาะสิ่งที่ถนัด และหาคนช่วย",
  weak: "ดวงของคุณมีพื้นฐานกำลังไม่มาก จังหวะชีวิตจึงขึ้นกับแต่ละช่วงวัยค่อนข้างชัด ช่วงที่ดีควรรุกเต็มที่ ส่วนช่วงที่อ่อนควรตั้งรับ ทำเฉพาะสิ่งที่ถนัด และหาคนช่วย",
  balanced: "ดวงของคุณมีพื้นฐานกำลังสมดุล จึงปรับตัวกับแต่ละช่วงวัยได้ดี ช่วงที่ดีควรขยาย ส่วนช่วงที่ควรระวังให้เน้นความรอบคอบ",
  strong: "ดวงของคุณมีพื้นฐานกำลังดี ช่วงที่ได้ใช้ความสามารถและสร้างรายได้จะเด่นเป็นพิเศษ ส่วนช่วงที่กำลังล้นควรผ่อนแรงและไม่ใจร้อน",
  "very-strong": "ดวงของคุณมีพื้นฐานกำลังสูงมาก ช่วงที่ได้ระบายออกเป็นผลงานจะดีที่สุด ส่วนช่วงที่กำลังล้นควรผ่อนแรง ฟังคนอื่น และไม่ใจร้อน",
};

/** ช่วงวัยจรหนึ่งช่วง: หัวข้อ + ควรทำ/ไม่ควรทำ */
function periodText(input: YlcInput, p: Period): string {
  const born = input.birthYear;
  const be = born ? ` (พ.ศ. ${born + 543 + p.startAge - 1}–${born + 543 + p.endAge - 1})` : "";
  const head = `**อายุ ${p.startAge}–${p.endAge} ปี${be} · ${moodOf(p.power)}${p.isCurrent ? " (ช่วงปัจจุบัน)" : ""}**`;
  const strong = p.power >= 0.5 && p.good;
  return `${head}\n${doDont(input, p.char, phaseOf(p.startAge), p.stage, p.heavy, strong)}`;
}

export function lifetimeText(input: YlcInput): string {
  return paragraphs([LIFETIME_OPENING[input.strengthId], ...periods(input).map((p) => periodText(input, p)), HEALTH_NOTE]);
}

/** ช่วงวัยจรที่ครองปี ค.ศ. นั้น ("" = ไม่ทราบปีเกิดหรืออยู่นอกตาราง) */
export function periodTextOfYear(input: YlcInput, year: number): string {
  if (!input.birthYear) return "";
  const age = year - input.birthYear + 1;
  const p = periods(input).find((x) => x.startAge <= age && age <= x.endAge);
  return p ? periodText(input, p) : "";
}

export type YearReading = { year: number; age: number; stem: string; branch: string; stages: [string, string]; heavy: Heavy[] };
/** 5 ปีต่อจากนี้ (นับปีปัจจุบันเป็นปีแรก) */
export function nextYears(input: YlcInput): YearReading[] {
  const { birthYear, age } = input;
  if (!birthYear || !age) return [];
  const dm = input.chart[DAY].stem;
  return [0, 1, 2, 3, 4].map((k) => {
    const year = birthYear + age - 1 + k;
    const { stem, branch } = annualGanzhi(year);
    const now = input.luck.find((l) => l.startAge <= age + k && l.endAge >= age + k);
    const extra = now && !isStem(now.char) ? [now.char] : [];
    const heavy = unique([...heavyOf(input, stem, branch), ...heavyOf(input, branch, undefined, extra)]);
    return { year, age: age + k, stem, branch, stages: [stageOf(dm, stem), stageOf(dm, branch)], heavy };
  });
}

/** สรุปหนึ่งบรรทัดของช่วง ใช้ประโยคแรกของคลังข้อความ */
const shortLine = (p: Period, side: keyof Line): string => banks[phaseOf(p.startAge)][p.stage]![side];

/** ปีจรหนึ่งปี: ควรทำ/ไม่ควรทำ */
function yearText(input: YlcInput, y: YearReading): string {
  const phase = phaseOf(y.age);
  const [a, b] = y.stages;
  const lines = unique([a, b]).map((s) => banks[phase][s]!);
  const { help, harm } = peopleText(input, y.branch, phase);
  const heavy = heavyLines(input, y.branch, phase, y.heavy).map((t) => t.replaceAll("ช่วงนี้", "ปีนี้"));
  return [
    `**พ.ศ. ${y.year + 543} (อายุ ${y.age} ปี)**`,
    `✅ **ควรทำ** ${sentence([...lines.map((l) => l.do), help])}`,
    `❌ **ไม่ควรทำ** ${sentence([...heavy, ...lines.map((l) => l.dont), harm])}`,
  ].join("\n");
}

export function lifetimeSummaryText(input: YlcInput): string {
  const all = periods(input);
  const good = all.filter((p) => p.good);
  const caution = all.filter((p) => p.caution);
  const bullet = (p: Period, side: keyof Line) =>
    `• อายุ ${p.startAge}–${p.endAge} ปี${p.isCurrent ? " (ช่วงปัจจุบัน)" : ""} ${
      side === "dont" && p.heavy[0] ? heavyLines(input, p.char, phaseOf(p.startAge), p.heavy)[0] : shortLine(p, side)
    }`;
  const years = nextYears(input);
  return paragraphs([
    good.length > 0 && `**ช่วงวัยที่ดี** ช่วงที่เหมาะจะรุก\n${good.map((p) => bullet(p, "do")).join("\n")}`,
    caution.length > 0 &&
      `**ช่วงวัยที่ควรระมัดระวัง** ช่วงที่ควรตั้งรับ ดูแลสุขภาพ และไม่ลงทุนเสี่ยง\n${caution.map((p) => bullet(p, "dont")).join("\n")}`,
    years.length > 0 && `**5 ปีต่อจากนี้ (พ.ศ. ${years[0]!.year + 543}–${years.at(-1)!.year + 543})**`,
    ...years.map((y) => yearText(input, y)),
  ]);
}

/** ฉบับย่อสำหรับแชท: ช่วงนี้กับอีกสองช่วงถัดไป ช่วงอายุที่ดี/ควรระวัง และ 5 ปีข้างหน้า */
export function lifetimeChatText(input: YlcInput): string {
  const all = periods(input);
  const now = Math.max(0, all.findIndex((p) => p.isCurrent));
  const ages = (list: Period[]) => list.map((p) => `${p.startAge}–${p.endAge}`).join(", ");
  const good = all.filter((p) => p.good);
  const caution = all.filter((p) => p.caution);
  return paragraphs([
    LIFETIME_OPENING[input.strengthId],
    ...all.slice(now, now + 3).map((p) => periodText(input, p)),
    good.length > 0 && `**ช่วงอายุที่เหมาะจะรุก** ${ages(good)} ปี`,
    caution.length > 0 && `**ช่วงอายุที่ควรตั้งรับ** ${ages(caution)} ปี`,
    ...nextYears(input).map((y) => yearText(input, y)),
  ]);
}
