/**
 * บทที่ 15 — องค์เทพ
 * หลักใหญ่: ขอพรกับสิ่งที่ยังไม่มีในดวง ดวงจึงจะเปลี่ยน ไม่มีตัวผ่านเกณฑ์จึงใช้ตัวในดวงที่ได้สภาวะดี
 */
import { elementIndex, ELEMENTS_TH, isPhua, stageOf, type YlcChart } from "@/lib/bazi/ylc/chart";
import { charsOf, clashCount, defects, diagonalOf, harmsNatal, inChart, isUsable } from "@/lib/bazi/ylc/candidates";
import data from "@/lib/bazi/ylc/content/ylc-deities.json";
import {
  adjustElements,
  allChars,
  DAY,
  elementOfRole,
  GUIREN,
  isHeng,
  joinAnd,
  paragraphs,
  quality,
  treasury,
  unique,
  type YlcInput,
} from "@/lib/bazi/ylc/relations";

const names = data.names as Record<string, string[]>;
const merit = data.merit as Record<string, { text: string; items: string[] }>;
const precepts = data.precepts as Record<string, string>;
const work = data.work as Record<string, string>;
const wealth = data.wealth as Record<string, string>;

const nameOf = (c: string): string => joinAnd(names[c]!).replace(/ และ/, " และ");

const byDefects = (chart: YlcChart, list: string[]): string[] =>
  list.sort((a, b) => defects(chart, a) - defects(chart, b));
/** ตัวในดวงที่ได้สภาวะดีอยู่แล้ว */
const natal = (chart: YlcChart, elements: readonly number[]): string[] =>
  unique(allChars(chart)).filter(
    (c) => c !== chart[DAY].stem && elements.includes(elementIndex(c)) && quality(stageOf(chart[DAY].stem, c)) === "good",
  );

/** องค์คุ้มครอง = ตัวที่ดีที่สุดของธาตุปรับดวง + ทิศเฉียงของธาตุนั้น */
export function protectors(input: YlcInput): string[] {
  const adjust = adjustElements(input);
  const chars = adjust.flatMap(charsOf).filter((c) => !inChart(input.chart, c) && isUsable(input.chart, c));
  const best = byDefects(input.chart, chars.filter((c) => clashCount(input.chart, c) <= 1))[0] ?? natal(input.chart, adjust)[0];
  return [...(best ? [best] : []), diagonalOf(input.chart, adjust)];
}

export function protectorText(input: YlcInput): string {
  const who = joinAnd(protectors(input).map((c) => `**${nameOf(c)}**`)).replace(/ และ(?=\*\*)/, " และ ");
  return `${who} เป็นองค์เทพคุ้มครองดวงชะตาของคุณ ไหว้ขอพรให้แคล้วคลาดปลอดภัย สุขภาพแข็งแรง มีผู้ใหญ่และคนรอบข้างคอยช่วยเหลือ และชีวิตเติบโตก้าวหน้าอย่างราบรื่น`;
}

/** องค์เทพเรื่องงาน = ธาตุถ่ายเทที่ได้สภาวะดี ไม่รวมตัวที่ทำคลังทรัพย์แตก ไม่มีใช้ทิศเฉียง */
export function workDeities(chart: YlcChart): string[] {
  const dm = chart[DAY].stem;
  const { full, semi } = treasury(dm);
  const element = elementOfRole(dm, 1);
  const safe = (list: string[]) => list.filter((c) => c !== full && c !== semi);
  const usable = charsOf(element).filter(
    (c) => !inChart(chart, c) && quality(stageOf(dm, c)) === "good" && !harmsNatal(chart, c) && clashCount(chart, c) <= 1,
  );
  const found = byDefects(chart, safe(usable));
  const list = found.length ? found : safe(natal(chart, [element]));
  return list.length ? list.slice(0, 2) : [diagonalOf(chart, [element])];
}

export function workDeityText({ chart }: YlcInput): string {
  const dm = chart[DAY].stem;
  const lines = workDeities(chart).map((c) => {
    const key = "乾坤巽艮".includes(c) ? "ทิศ" : stageOf(dm, c);
    return `• **${nameOf(c)}** ขอพรให้${work[key]}`;
  });
  return `**ขอพรเรื่องเจรจา ทำงาน ลงทุน และเดินทาง**\n${lines.join("\n")}`;
}

/** องค์เทพเรื่องโชคลาภ = ธาตุโชคลาภที่ได้สภาวะดี (ซี่ใช้ได้ถ้าเป็นกุ้ยนั้ง) */
export function wealthDeities(chart: YlcChart): string[] {
  const dm = chart[DAY].stem;
  const ok = (c: string) => {
    const stage = stageOf(dm, c);
    return quality(stage) === "good" || (stage === "ซี่" && GUIREN[dm]!.includes(c));
  };
  const all = charsOf(elementOfRole(dm, 2)).filter(ok);
  const absent = all.filter((c) => !inChart(chart, c));
  return (absent.length ? absent : all).slice(0, 3);
}

export function wealthDeityText({ chart }: YlcInput): string {
  const dm = chart[DAY].stem;
  const list = wealthDeities(chart);
  return paragraphs([
    list.length > 0 &&
      `**ขอพรเรื่องโชคลาภและรายได้**\n${list
        .map((c) => `• **${nameOf(c)}** ${wealth[GUIREN[dm]!.includes(c) ? "กุ้ยนั้ง" : stageOf(dm, c)]}`)
        .join("\n")}`,
    `**ขอพรเรื่องเงินเก็บ**\n• **${nameOf(treasury(dm).store)}** ${data.save}`,
  ]);
}

export const meritText = (input: YlcInput): string =>
  paragraphs(
    adjustElements(input).map((e) => {
      const m = merit[ELEMENTS_TH[e]!]!;
      return [`**ทำบุญ ธาตุ${ELEMENTS_TH[e]}**`, m.text, ...m.items.map((i) => `• ${i}`)].filter(Boolean).join("\n");
    }),
  );

/** ธาตุที่เสียในดวง: เจ๊าะ ซวย ซี่ ผั่ว เฮ้ง เรียงตามศีลข้อ 1–5 */
export function damagedElements(chart: YlcChart): number[] {
  const dm = chart[DAY].stem;
  const branches = chart.map((p) => p.branch);
  const chars = [
    ...allChars(chart).filter((c) => quality(stageOf(dm, c)) === "bad"),
    ...chart.filter(isPhua).flatMap((p) => [p.stem, p.branch]),
    ...branches.filter((a, i) => branches.some((b, j) => i !== j && isHeng(a, b))),
  ];
  const hit = unique(chars.map(elementIndex));
  return [2, 3, 4, 0, 1].filter((e) => hit.includes(e));
}

export function preceptText({ chart }: YlcInput): string {
  const hit = damagedElements(chart);
  return hit.length
    ? paragraphs(hit.map((e) => precepts[ELEMENTS_TH[e]!]!))
    : "ดวงของคุณไม่มีธาตุที่เสียหายชัดเจน รักษาศีล 5 เท่าที่ทำได้อย่างสม่ำเสมอ ก็ช่วยให้สิ่งดี ๆ ในดวงอยู่กับคุณไปนาน ๆ";
}
