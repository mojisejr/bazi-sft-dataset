/**
 * บทที่ 13 — สุขภาพ
 * จุดที่เสีย = เจ๊าะ + ผั่ว (พื้นดวงก่อน แล้ววัยจร) · ธาตุมาก = 3 ตัวขึ้นไปจาก 8 · ธาตุน้อย = ไม่เกิน 1 ตัว
 * เป็นการเตือนให้ดูแลตัวเอง ไม่ใช่การวินิจฉัยโรค
 */
import { elementIndex, ELEMENTS_TH, isPhua, isStem, PHUA_PILLARS, roleOf, stageOf, type YlcChart } from "@/lib/bazi/ylc/chart";
import data from "@/lib/bazi/ylc/content/ylc-health.json";
import {
  adjustElements,
  DAY,
  GUIREN,
  hasAll,
  HOUR,
  joinAnd,
  MONTH,
  paragraphs,
  phuaOf,
  SAM_HENG,
  unique,
  YEAR,
  type LuckItem,
  type YlcInput,
} from "@/lib/bazi/ylc/relations";

type Organ = { name: string; sign: string; care: string };
type ElementNote = Organ & { mind: string };
const organs = data.organs as Record<string, Organ>;
const pillarSigns = data.pillars as Record<string, string[]>;
const { areas } = data;
const excess = data.excess as Record<string, ElementNote>;
const weak = data.weak as Record<string, ElementNote>;
const care = data.care as Record<string, { title: string; food: string; care: string; warn: string }>;

export const HEALTH_NOTE =
  "ข้อมูลนี้เป็นแนวโน้มจากดวงเพื่อการเตรียมตัว ไม่ใช่การวินิจฉัยโรค ควรตรวจสุขภาพประจำปีและปรึกษาแพทย์เมื่อมีอาการ";

/** ชื่ออวัยวะของตัวอักษรทั้งหมด ไม่ซ้ำกัน */
export const organNames = (chars: readonly string[]): string => joinAnd(unique(chars.map((c) => organs[c]!.name)));

export type HealthSpot = { cause: "เจ๊าะ" | "ผั่ว"; chars: string[]; col: number; mended: boolean };

/** จุดเสียในพื้นดวง เรียงเสาที่ชัดก่อน */
export function natalSpots(chart: YlcChart): HealthSpot[] {
  const dm = chart[DAY].stem;
  const spots: HealthSpot[] = [];
  const add = (s: HealthSpot) => {
    if (!spots.some((x) => x.chars.join() === s.chars.join())) spots.push(s);
  };
  for (const col of [YEAR, MONTH, DAY, HOUR]) {
    const p = chart[col]!;
    const phua = phuaOf(chart, col);
    if (stageOf(p.stem, p.branch) === "เจ๊าะ") add({ cause: "เจ๊าะ", chars: [p.stem, p.branch], col, mended: false });
    else if (isPhua(p)) add({ cause: "ผั่ว", chars: [p.stem, p.branch], col, mended: phua?.mendedBy != null });
    for (const c of col === DAY ? [p.branch] : [p.stem, p.branch]) {
      if (stageOf(dm, c) === "เจ๊าะ" && !spots.some((s) => s.col === col && s.chars.includes(c))) {
        add({ cause: "เจ๊าะ", chars: [dm, c], col, mended: false });
      }
    }
  }
  return spots;
}

/** เสาที่รับความเสียแทน เมื่อเสานั้นมีกุ้ยนั้งเชื่อมไปเสาอื่น */
function landsOn(chart: YlcChart, spot: HealthSpot): number {
  if (spot.cause !== "เจ๊าะ") return spot.col;
  const link = [YEAR, MONTH, DAY, HOUR].find(
    (j) => j !== spot.col && GUIREN[chart[spot.col]!.stem]!.includes(chart[j]!.branch),
  );
  return link ?? spot.col;
}

/** ช่วงวัยจรที่ร่างกายต้องดูแล: เจ๊าะกับดิถี · ราศีบนในดวงเจ๊าะบนราศีล่างวัยจร · เสาวัยจรผั่ว */
export function luckSpots({ chart, luck }: YlcInput): { from: number; to: number; chars: string[] }[] {
  const dm = chart[DAY].stem;
  const out: { from: number; to: number; chars: string[] }[] = [];
  const pairs: [LuckItem | undefined, LuckItem | undefined][] = [];
  for (let i = 0; i < luck.length; i += 1) {
    const l = luck[i]!;
    if (isStem(l.char)) {
      const next = luck[i + 1];
      const branch = next && !isStem(next.char) ? next : undefined;
      pairs.push([l, branch]);
      if (branch) i += 1;
    } else pairs.push([undefined, l]);
  }
  for (const [stem, branch] of pairs) {
    if (stem && branch && PHUA_PILLARS.has(stem.char + branch.char)) {
      out.push({ from: stem.startAge, to: branch.endAge, chars: [stem.char, branch.char] });
      continue;
    }
    for (const l of [stem, branch]) {
      if (!l) continue;
      const hit = isStem(l.char)
        ? []
        : unique([HOUR, MONTH, YEAR].map((c) => chart[c]!.stem).filter((s) => stageOf(s, l.char) === "เจ๊าะ"));
      const self = stageOf(dm, l.char) === "เจ๊าะ";
      if (self || hit.length) out.push({ from: l.startAge, to: l.endAge, chars: [...(self ? [dm] : []), l.char, ...hit] });
    }
  }
  return out;
}

const signsOf = (chars: string[]): string => unique(chars.map((c) => organs[c]!.sign)).join(" ");
const careOf = (chars: string[]): string => unique(chars.map((c) => organs[c]!.care)).slice(0, 2).join(" ");

export function healthSpotsText(input: YlcInput): string {
  const { chart } = input;
  const dm = chart[DAY].stem;
  const natal = natalSpots(chart);
  const luck = luckSpots(input).filter((l) => l.to >= 13);
  let n = 0;
  const branches = chart.map((p) => p.branch);
  const hasEarthTrio = hasAll(branches, SAM_HENG.earth);

  return paragraphs([
    "**จุดที่ควรดูแลตั้งแต่กำเนิด**",
    natal.length === 0 && "พื้นดวงของคุณไม่มีอวัยวะที่ถูกกระทบหนักมาแต่กำเนิด ดูแลสุขภาพพื้นฐานให้สม่ำเสมอก็เพียงพอ",
    ...natal.map((s) => {
      const extra = pillarSigns[s.chars.join("")]?.[s.col];
      const tired = s.chars[0] === dm && roleOf(dm, s.chars[1]!) === "resource";
      return [
        `**${++n}. ${organNames(s.chars)}**`,
        `• อาการ: ${tired ? "พลังที่คอยหล่อเลี้ยงร่างกายส่งมาไม่เต็มที่ จึงอ่อนล้าและฟื้นตัวช้า " : ""}${signsOf(s.chars)}${extra ? ` ${extra}` : ""} บริเวณที่มักแสดงอาการคือ${areas[landsOn(chart, s)]}`,
        `• ควรดูแล: ${s.mended ? "ดวงมีตัวช่วยประคองไว้ ถ้าดูแลต่อเนื่องอาการมักไม่หนัก " : ""}${careOf(s.chars)}`,
      ].join("\n");
    }),
    hasEarthTrio &&
      `**${++n}. การตรวจคัดกรอง**\n• ควรดูแล: ดวงของคุณมีแรงกดทับสะสมในร่างกาย จึงควรตรวจสุขภาพและตรวจคัดกรองมะเร็งตามวัยอย่างสม่ำเสมอ เพื่อให้รู้ก่อนและดูแลได้ทัน`,
    luck.length > 0 && "**ช่วงวัยที่ควรระวังสุขภาพเป็นพิเศษ**",
    ...luck.map((l) =>
      [
        `**${++n}. อายุ ${l.from}–${l.to} ปี**`,
        `• อาการ: ${organNames(l.chars)} อาจทำงานได้ไม่เต็มที่`,
        `• ควรดูแล: ${careOf(l.chars)}${l.from >= 58 ? " รวมถึงระวังการหกล้มและอุบัติเหตุ" : ""}`,
      ].join("\n"),
    ),
    HEALTH_NOTE,
  ]);
}

/** จำนวนธาตุใน 8 ตัว (ไม้ ไฟ ดิน ทอง น้ำ) */
export function elementCounts(chart: YlcChart): number[] {
  const out = [0, 0, 0, 0, 0];
  for (const p of chart) for (const c of [p.stem, p.branch]) out[elementIndex(c)]! += 1;
  return out;
}

/** น้ำกับไฟใกล้เคียงกันและอยู่ติดกันที่เสาเดือนหรือเสาปี */
export function hasPressureSign(chart: YlcChart): boolean {
  const counts = elementCounts(chart);
  if (!counts[1] || !counts[4] || Math.abs(counts[1] - counts[4]) > 1) return false;
  const [m, y] = [chart[MONTH], chart[YEAR]];
  const touches = (a: string, b: string) => [elementIndex(a), elementIndex(b)].sort().join() === "1,4";
  return touches(m.stem, m.branch) || touches(y.stem, y.branch) || touches(m.stem, y.stem) || touches(m.branch, y.branch);
}

/** ช่วงอายุที่วัยจรเป็นธาตุนั้น รวมช่วงที่ติดกัน */
function agesOf({ luck, chart }: YlcInput, element: number, skipJao: boolean): string {
  const dm = chart[DAY].stem;
  const ranges: [number, number][] = [];
  for (const l of luck) {
    if (elementIndex(l.char) !== element || (skipJao && stageOf(dm, l.char) === "เจ๊าะ")) continue;
    const last = ranges.at(-1);
    if (last && last[1] + 1 === l.startAge) last[1] = l.endAge;
    else ranges.push([l.startAge, l.endAge]);
  }
  const text = ranges.map(([a, b]) => `${a}–${b}`);
  return text.length < 2 ? (text[0] ?? "") : `${text.slice(0, -1).join(", ")} และ ${text.at(-1)}`;
}

export function excessElements(chart: YlcChart): number[] {
  return elementCounts(chart).flatMap((n, e) => (n >= 3 ? [e] : []));
}
/** น้อย = ไม่เกิน 1 ตัว เรียงจากน้อยที่สุด แล้วตัวที่ถูกดึงหรือถูกข่มมากกว่า (ไม่เกิน 3 ธาตุ) */
export function weakElements(chart: YlcChart): number[] {
  const counts = elementCounts(chart);
  const load = (e: number) => counts[(e + 1) % 5]! + counts[(e + 3) % 5]!;
  return [0, 1, 2, 3, 4]
    .filter((e) => counts[e]! <= 1)
    .sort((a, b) => counts[a]! - counts[b]! || load(b) - load(a))
    .slice(0, 3);
}

export function healthElementsText(input: YlcInput): string {
  const { chart } = input;
  const [many, few] = [excessElements(chart), weakElements(chart)];
  let n = 0;
  const item = (note: ElementNote, ages: string, label: string) =>
    [
      `**${++n}. ${note.name}**`,
      `• ร่างกาย: ${note.sign}`,
      `• จิตใจ: ${note.mind}`,
      ages && `• ${label}: อายุ ${ages} ปี`,
    ]
      .filter(Boolean)
      .join("\n");
  return paragraphs([
    many.length > 0 && "**ธาตุที่มากเกินไป**",
    ...many.map((e) => item(excess[ELEMENTS_TH[e]!]!, agesOf(input, e, false), "ช่วงวัยที่ชัดขึ้น")),
    few.length > 0 && "**ธาตุที่น้อยเกินไป**",
    ...few.map((e) => item(weak[ELEMENTS_TH[e]!]!, agesOf(input, e, true), "ช่วงวัยที่ดีขึ้น")),
    many.length + few.length === 0 && "ธาตุทั้งห้าในดวงของคุณกระจายตัวค่อนข้างสมดุล ไม่มีธาตุใดมากหรือน้อยจนกระทบสุขภาพชัดเจน",
    hasPressureSign(chart) &&
      `**${++n}. ความดันโลหิต**\n• ร่างกาย: พลังร้อนกับพลังเย็นในดวงดันกันอยู่ ความดันจึงแกว่งได้ง่าย\n• ควรดูแล: ลดเค็ม นอนให้พอ และวัดความดันเป็นประจำ`,
    HEALTH_NOTE,
  ]);
}

export function healthAdviceText(input: YlcInput): string {
  const adjust = adjustElements(input);
  const many = excessElements(input.chart);
  return paragraphs([
    data.advice,
    `ธาตุที่ช่วยปรับสมดุลร่างกายของคุณคือ ${joinAnd(adjust.map((e) => `ธาตุ${ELEMENTS_TH[e]}`))}`,
    ...adjust.map((e, i) => {
      const c = care[ELEMENTS_TH[e]!]!;
      return `**${i + 1}. ธาตุ${ELEMENTS_TH[e]} ${c.title}**\n• อาหาร: ${c.food}\n• การดูแล: ${c.care}\n• ข้อควรระวัง: ${c.warn}`;
    }),
    ...many
      .filter((e) => !adjust.includes(e))
      .map((e) => `**เมื่อ${excess[ELEMENTS_TH[e]!]!.name}เกินไป**\n• การดูแล: ${excess[ELEMENTS_TH[e]!]!.care}`),
    "ผู้ที่มีโรคประจำตัวหรือกินยาประจำ ควรปรึกษาแพทย์ก่อนเปลี่ยนอาหารหรือใช้สมุนไพรและอาหารเสริม",
  ]);
}
