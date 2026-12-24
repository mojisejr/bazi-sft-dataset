/**
 * บทที่ 5 — พรสวรรค์: ธาตุถ่ายเทของดิถีเทียบกับเสายาม
 * ชั้นนอก = ราศีบนเสาปี เดือน ยาม · ชั้นใน = ราศีแฝงของทั้ง 4 เสา · ไม่มีตัวถ่ายเท = ไม่มีกล่องนั้น
 */
import { elementIndex, ELEMENTS_TH, stageOf, type YlcChart } from "@/lib/bazi/ylc/chart";
import data from "@/lib/bazi/ylc/content/ylc-talent.json";
import { DAY, elementOfRole, HIDDEN, HOUR, isYang, MONTH, paragraphs, unique, YEAR } from "@/lib/bazi/ylc/relations";

const stages = data.stages as Record<string, { main: string; lines: Record<string, string> }>;

const outputOf = (chart: YlcChart): number => elementOfRole(chart[DAY].stem, 1);

/** ธาตุถ่ายเทที่เป็นราศีบน */
export const talentStems = (chart: YlcChart): string[] =>
  [YEAR, MONTH, HOUR].map((col) => chart[col]!.stem).filter((s) => elementIndex(s) === outputOf(chart));

/** ธาตุถ่ายเทที่แฝงในราศีล่าง (ตัวหยางก่อน) */
export function hiddenTalentStems(chart: YlcChart): string[] {
  const hidden = unique([...chart].reverse().flatMap((p) => [...HIDDEN[p.branch]!]));
  return hidden
    .filter((s) => elementIndex(s) === outputOf(chart))
    .sort((a, b) => Number(isYang(b)) - Number(isYang(a)));
}

/** สภาวะของตัวถ่ายเทเมื่อเทียบราศีบนและราศีล่างหลักยาม */
export const talentStages = (chart: YlcChart, stem: string): [string, string] => [
  stageOf(stem, chart[HOUR].stem),
  stageOf(stem, chart[HOUR].branch),
];

function describe(chart: YlcChart, stem: string, texts: { first: (m: string, l: string) => string; second: (m: string, l: string) => string }): string[] {
  const element = ELEMENTS_TH[elementIndex(stem)]!;
  const [outer, inner] = talentStages(chart, stem);
  const at = (stage: string) => [stages[stage]!.main, stages[stage]!.lines[element]!] as const;
  return outer === inner ? [texts.first(...at(outer))] : [texts.first(...at(outer)), texts.second(...at(inner))];
}

export function talentText(chart: YlcChart): string {
  return paragraphs(
    unique(
      unique(talentStems(chart)).flatMap((s, i) =>
        describe(chart, s, {
          first: (main, line) =>
            `${i ? "คุณยังมีพรสวรรค์อีกอย่างหนึ่ง" : "พรสวรรค์ที่ติดตัวคุณมาตั้งแต่เกิด"} มีลักษณะของ${main} โดยแสดงออกเด่นในเรื่อง${line}`,
          second: (main, line) => `ลึกลงไปอีกชั้น พรสวรรค์นี้ยังมีลักษณะของ${main} โดยเฉพาะเรื่อง${line}`,
        }),
      ),
    ),
  );
}

export function hiddenTalentText(chart: YlcChart): string {
  return paragraphs(
    unique(
      hiddenTalentStems(chart).flatMap((s, i) =>
        describe(chart, s, {
          first: (main, line) =>
            i
              ? `นอกจากนี้ยังมีพรสวรรค์แบบ${main} โดยเฉพาะเรื่อง${line}`
              : `ลึก ๆ แล้ว คุณยังมีพรสวรรค์อีกชั้นซ่อนอยู่ในตัว ซึ่งบางครั้งคุณเองก็ไม่รู้ตัว หรือยังไม่ได้หยิบมาใช้เต็มที่ เป็นพรสวรรค์แบบ${main} โดยเฉพาะเรื่อง${line}`,
          second: (main, line) =>
            `อีกด้านหนึ่ง คุณยังมีฝีมือแบบ${main} โดยเฉพาะเรื่อง${line} ถ้าลองหยิบมาใช้อย่างจริงจัง จะพบว่าเป็นเรื่องที่ถนัดโดยธรรมชาติ`,
        }),
      ),
    ),
  );
}
