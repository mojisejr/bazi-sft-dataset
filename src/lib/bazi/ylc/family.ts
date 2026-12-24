/**
 * บทที่ 6 — ครอบครัว
 * ปู่ย่าตายาย = เสาปี · บ้านพ่อแม่ = เสาเดือน · พ่อ = ราศีบนหลักเดือน + ธาตุโชคลาภ · แม่ = ราศีล่างหลักเดือน + ธาตุส่งเสริม
 */
import { elementIndex, isStem, roleOf, stageOf, type YlcChart } from "@/lib/bazi/ylc/chart";
import data from "@/lib/bazi/ylc/content/ylc-family.json";
import {
  clashesOf,
  DAY,
  elementOfRole,
  hasAll,
  he6,
  HOUR,
  isHe6,
  itemsOf,
  joinAnd,
  MONTH,
  pairOf,
  paragraphs,
  phuaOf,
  quality,
  SAM_HENG,
  sentence,
  unique,
  YEAR,
} from "@/lib/bazi/ylc/relations";

type Dict = Record<string, string>;
const { home, person, express, inMind } = data as unknown as Record<string, Dict>;

/** คนที่มาช่วยไกล่เกลี่ยเมื่อเสานั้นฮะกับเสาที่มีเรื่องสะดุด */
const MEDIATOR = ["ลูกหลานหรือคนรุ่นหลัง", "คุณหรือคู่ครอง", "พ่อแม่และพี่น้อง", "ปู่ย่าตายายหรือญาติผู้ใหญ่"];
/** คนประจำเสา เมื่อพูดถึงความสัมพันธ์กับบ้านพ่อแม่ */
const HOUSE = ["ครอบครัวรุ่นลูกหลาน", "ชีวิตคู่ของคุณ", "", "ฝั่งปู่ย่าตายาย"];

const byQuality = (stages: string[]): string[] => {
  const rank = { good: 0, mixed: 1, bad: 2 };
  return unique(stages).sort((x, y) => rank[quality(x)] - rank[quality(y)]);
};

/** สภาวะไขว้ระหว่างสองเสา: ราศีบนของเสาหนึ่งบนราศีล่างของอีกเสา */
export const crossStages = (chart: YlcChart, i: number, j: number): [string, string] => [
  stageOf(chart[i]!.stem, chart[j]!.branch),
  stageOf(chart[j]!.stem, chart[i]!.branch),
];
/** เจ๊าะหรือซวยไขว้กัน = สองบ้านแยกกันอยู่ */
const livesApart = (chart: YlcChart, i: number, j: number): boolean =>
  crossStages(chart, i, j).some((s) => s === "เจ๊าะ" || s === "ซวย");

/** สภาวะของบ้านในเสานั้น */
export function houseStages(chart: YlcChart, col: number): string[] {
  const { stem, branch } = chart[col]!;
  const top = pairOf(chart, col, stem);
  return byQuality([top.a, top.b, pairOf(chart, col, branch).a]);
}

function houseText(chart: YlcChart, col: number, name: string, turned: boolean): string {
  const [first, ...rest] = houseStages(chart, col);
  const phua = phuaOf(chart, col);
  return sentence([
    `${name}เป็นบ้านที่${home![first!]}`,
    ...rest.map((s, i) => `${i ? "และบางช่วงก็เป็นบ้านที่" : "อีกมุมหนึ่งก็เป็นบ้านที่"}${home![s]}`),
    turned &&
      (quality(first!) === "bad"
        ? "แต่ช่วงที่ลำบากกลับเป็นแรงผลักให้คนในบ้านลุกขึ้นมาทำให้ดีกว่าเดิม"
        : "แต่ภาพที่คนนอกเห็นว่าดี ข้างในอาจมีเรื่องไม่ลงรอยกันอยู่บ้าง"),
    phua &&
      (phua.mendedBy === null
        ? "ในบ้านมักมีเรื่องให้สะดุดหรือขาดช่วงอยู่บ้าง จึงต้องอาศัยความเข้าใจและการให้อภัยกัน"
        : `ในบ้านอาจมีเรื่องกระทบกระทั่งกันบ้าง แต่ไม่บ่อยนัก และเมื่อเกิดขึ้นก็ประสานกันได้ โดยมี${MEDIATOR[phua.mendedBy]}คอยเป็นตัวกลาง ไกล่เกลี่ย และเชื่อมทุกคนเข้าหากัน`),
  ]);
}

export function grandparentsText(chart: YlcChart): string {
  const month = chart[MONTH].branch;
  const year = chart[YEAR].branch;
  const clash = clashesOf(month, year).some((c) => c === "ชง" || c === "เฮ้ง");
  const together = he6(month, year);
  const dm = chart[DAY].stem;
  const supports = together === elementIndex(dm) || together === elementOfRole(dm, 4);

  const relation =
    together >= 0
      ? sentence([
          "ครอบครัวของพ่อแม่กับฝั่งปู่ย่าตายายเข้ากันได้ดี",
          supports &&
            "เมื่อรวมตัวกันจะเป็นครอบครัวที่อบอุ่นและเป็นกำลังหนุนให้คุณเติบโต ทุกครั้งที่ได้อยู่พร้อมหน้ากัน คุณจะรู้สึกมีพลังและมั่นใจในตัวเองมากขึ้น",
        ])
      : clash
        ? "ครอบครัวของพ่อแม่กับฝั่งปู่ย่าตายายมักคิดเห็นไม่ตรงกัน เรื่องเล็กจึงกลายเป็นเรื่องใหญ่ได้ง่าย การพูดคุยกันด้วยใจเย็นจะช่วยได้มาก"
        : livesApart(chart, MONTH, YEAR)
          ? "ครอบครัวของพ่อแม่กับฝั่งปู่ย่าตายายมักแยกกันอยู่ หรือไม่ค่อยได้รวมตัวกัน"
          : "ครอบครัวของพ่อแม่กับฝั่งปู่ย่าตายายไม่มีเรื่องบาดหมางกันโดยตรง ต่างฝ่ายต่างดูแลกันตามหน้าที่";
  return paragraphs([houseText(chart, YEAR, "ครอบครัวฝั่งปู่ย่าตายายของคุณ", clash), relation]);
}

export function parentsHomeText(chart: YlcChart): string {
  const day = chart[DAY].branch;
  const month = chart[MONTH].branch;
  const clash = clashesOf(day, month).some((c) => c !== "ไห่");
  const relation = isHe6(day, month)
    ? "คุณกับครอบครัวพ่อแม่เข้ากันได้ดี และเมื่อมีคู่ครองหรือครอบครัวของตัวเอง ทั้งสองฝ่ายก็ไปมาหาสู่กันได้อย่างสบายใจ"
    : clash
      ? "ตัวคุณหรือคู่ครองกับครอบครัวพ่อแม่มักเห็นไม่ตรงกันเป็นบางเรื่อง การมีพื้นที่ของตัวเองและคุยกันด้วยเหตุผลจะช่วยให้อยู่ร่วมกันได้ดีขึ้น"
      : livesApart(chart, DAY, MONTH)
        ? "เมื่อโตขึ้นหรือมีครอบครัวของตัวเอง คุณมักแยกออกมาใช้ชีวิตของตัวเอง จึงควรหาเวลากลับไปหาคนที่บ้านอยู่เสมอ"
        : "ตัวคุณกับครอบครัวพ่อแม่ไม่มีเรื่องบาดหมางกันโดยตรง คุณอยู่กับครอบครัวเดิมได้อย่างสบายใจ และเมื่อมีคู่ครองหรือครอบครัวของตัวเอง ทั้งสองฝ่ายก็เข้ากันได้";
  return paragraphs([houseText(chart, MONTH, "ครอบครัวที่คุณเติบโตมา", false), relation]);
}

/** สภาวะที่ราศีบน stem ถ่ายเทไปหาตัวที่มีจริงในดวง (รวมดิถี) */
export function expressionStages(chart: YlcChart, stem: string): string[] {
  const out = (elementIndex(stem) + 1) % 5;
  const targets = chart.flatMap((p) => [
    ...(elementIndex(p.stem) === out ? [stageOf(stem, p.stem), stageOf(p.stem, p.branch)] : []),
    ...(elementIndex(p.branch) === out ? [stageOf(stem, p.branch)] : []),
  ]);
  return unique(targets);
}

export type ParentReading = { nature: string[]; manner: string[] };
/** ตำแหน่งในเสาเดือน + ธาตุประจำตัวของพ่อหรือแม่ */
export function parentStages(chart: YlcChart, who: "father" | "mother"): ParentReading {
  const { stem, branch } = chart[MONTH];
  const dm = chart[DAY].stem;
  const seat = who === "father" ? stem : branch;
  const items = itemsOf(chart, elementOfRole(dm, who === "father" ? 2 : 4));
  const nature = [pairOf(chart, MONTH, seat), ...items.map((i) => pairOf(chart, i.col, i.char))];
  const speakers = unique([seat, ...items.map((i) => i.char)].filter(isStem));
  return {
    nature: unique(nature.flatMap((p) => [p.a, p.b])),
    manner: unique(speakers.flatMap((s) => expressionStages(chart, s))),
  };
}

export function parentText(chart: YlcChart, who: "father" | "mother"): string {
  const name = who === "father" ? "พ่อ" : "แม่";
  const { nature, manner } = parentStages(chart, who);
  const [n1, n2, n3] = nature;
  const shown = manner.slice(0, 3);
  const toChild = who === "mother" ? stageOf(chart[DAY].stem, chart[MONTH].branch) : null;
  return paragraphs([
    sentence([
      `${name}ของคุณเป็นคน${person![n1!]}`,
      n2 && `แต่ลึก ๆ แล้วก็เป็นคน${person![n2]}`,
      n3 && `ในบางช่วงของชีวิต ${name}ยังเป็นคน${person![n3]}ด้วย`,
    ]),
    sentence([
      shown.length > 0 && `เวลา${name}แสดงความรู้สึก ${name}มัก${express![shown[0]!]}`,
      ...shown.slice(1).map((s, i) => `${i ? "และบางเวลาก็" : "กับคนใกล้ชิดจะ"}${express![s]}`),
      toChild && `ส่วนเวลาพูดกับคุณ แม่มัก${express![toChild]}`,
    ]),
  ]);
}

export type InnerThought = { who: "พ่อ" | "แม่" | "ปู่ย่าตายาย"; think: string; kindWords: boolean };
/** ความคิดในใจ (ตัวถ่ายเทของดิถีเทียบคนนั้น) กับคำพูดจริง (ราศีล่างใต้ตัวถ่ายเท) */
export function innerThoughts(chart: YlcChart): InnerThought[] {
  const dm = chart[DAY].stem;
  const people = [
    ["พ่อ", chart[MONTH].stem],
    ["แม่", chart[MONTH].branch],
    ["ปู่ย่าตายาย", chart[YEAR].stem],
  ] as const;
  return [HOUR, MONTH, YEAR]
    .filter((col) => roleOf(dm, chart[col]!.stem) === "output")
    .flatMap((col) => {
      const { stem, branch } = chart[col]!;
      return people.map(([who, char]) => {
        const spoken = [stageOf(stem, branch), ...(isStem(char) ? [stageOf(char, branch)] : [])];
        return {
          who,
          think: stageOf(stem, char),
          kindWords: (!isStem(char) && isHe6(branch, char)) || spoken.every((s) => quality(s) !== "bad"),
        };
      });
    });
}

export function familyCautionText(chart: YlcChart): string {
  const month = chart[MONTH].branch;
  const others = [YEAR, DAY, HOUR];
  const clashing = others.filter((c) => clashesOf(month, chart[c]!.branch).some((x) => x !== "ไห่"));
  const apart = others.filter((c) => !clashing.includes(c) && livesApart(chart, MONTH, c));
  const branches = chart.map((p) => p.branch);
  const threefold = Object.values(SAM_HENG).some((g) => g.includes(month) && hasAll(branches, g));

  const thoughts = innerThoughts(chart);
  const seen = new Set<string>();
  const notes = thoughts.flatMap(({ who, think, kindWords }) => {
    const feeling = inMind![think];
    if (!feeling || seen.has(who)) return [];
    seen.add(who);
    return [{ who, feeling, kindWords }];
  });
  /** "กับพ่อ ลึก ๆ คุณมัก… กับแม่มัก… และกับปู่ย่าตายายมัก…" */
  const inside = (list: typeof notes) =>
    list
      .map(({ who, feeling }, i) =>
        i ? `${i === list.length - 1 ? "และ" : ""}กับ${who}มัก${feeling}` : `กับ${who} ลึก ๆ คุณมัก${feeling}`,
      )
      .join(" ");
  const kind = inside(notes.filter((n) => n.kindWords));
  const harsh = inside(notes.filter((n) => !n.kindWords));

  return sentence([
    clashing.length
      ? `จุดที่ควรระวังในครอบครัวคือความเห็นที่ไม่ตรงกันระหว่างบ้านพ่อแม่กับ${joinAnd(clashing.map((c) => HOUSE[c]!))} เมื่อมีเรื่องควรให้เวลาใจเย็นก่อนแล้วค่อยคุยกัน`
      : "ครอบครัวของคุณไม่มีเรื่องปะทะหรือแตกหักรุนแรง",
    threefold && "เรื่องในบ้านมักเกี่ยวพันกันหลายฝ่าย จึงไม่ควรเลือกข้างหรือรับเรื่องไว้คนเดียว",
    apart.length > 0 && `บ้านพ่อแม่กับ${joinAnd(apart.map((c) => HOUSE[c]!))}มักห่างกัน ควรหาโอกาสให้ได้พบปะกันบ้าง`,
    notes.length > 0 && "สิ่งที่ควรระวังคือความคิดในใจที่ไม่ตรงกับคำพูด",
    kind && `${kind} แต่เวลาอยู่ต่อหน้ากลับพูดดีและดูแลเอาใจใส่`,
    harsh && `${harsh} และบางครั้งก็หลุดออกมาเป็นคำพูดที่กระทบใจกัน`,
    notes.length > 0
      ? "จึงไม่ควรเก็บความรู้สึกไว้จนสะสม ควรหาจังหวะเปิดใจคุยกับท่านตรง ๆ และใช้เวลากับผู้ใหญ่ในบ้านตอนที่ยังมีโอกาส"
      : "ควรหมั่นพูดคุยและใช้เวลากับผู้ใหญ่ในบ้านตอนที่ยังมีโอกาส",
  ]);
}
