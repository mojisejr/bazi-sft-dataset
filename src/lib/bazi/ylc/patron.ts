/**
 * บทที่ 4 — ผู้อุปถัมภ์: ธาตุส่งเสริม + กุ้ยนั้ง ในเสาปี เดือน ยาม
 * นับเฉพาะตัวที่ได้สภาวะดี ถ้าพื้นดวงไม่มีเลย ใช้วัยจรที่ผ่านเกณฑ์เดียวกันแล้วบอกช่วงอายุ
 */
import { roleOf, stageOf, type Role } from "@/lib/bazi/ylc/chart";
import data from "@/lib/bazi/ylc/content/ylc-patron.json";
import {
  DAY,
  GUIREN_WITH_STEMS,
  HOUR,
  isYang,
  MONTH,
  pairOf,
  paragraphs,
  phuaOf,
  quality,
  sentence,
  YEAR,
  type LuckItem,
  type YlcInput,
} from "@/lib/bazi/ylc/relations";

type Dict = Record<string, string>;
const { stages, modifiers, people, mender, headings, helpers } = data as unknown as Record<string, Dict>;

export type Patron = {
  col: number;
  char: string;
  kind: "stem" | "branch";
  a: string;
  b: string;
  role: Role;
  guiren: boolean;
  sameSex: boolean;
};

export function patrons({ chart }: YlcInput): Patron[] {
  const dm = chart[DAY].stem;
  return [YEAR, MONTH, HOUR].flatMap((col) =>
    (["stem", "branch"] as const).flatMap((kind) => {
      const char = chart[col]![kind];
      const role = roleOf(dm, char);
      const guiren = GUIREN_WITH_STEMS[dm]!.includes(char);
      const { a, b } = pairOf(chart, col, char);
      if ((role !== "resource" && !guiren) || quality(a) !== "good") return [];
      return [{ col, char, kind, a, b, role, guiren, sameSex: isYang(char) === isYang(dm) }];
    }),
  );
}

export function patronText(input: YlcInput): string {
  const { chart } = input;
  const found = patrons(input);
  if (!found.length) return patronsFromLuck(input);

  const peopleOf = (p: Patron): string => {
    const place = `${chart[p.col]!.name}|${p.kind}`;
    return (p.sameSex && people![`${place}|same`]) || people![`${place}|other`]!;
  };
  /** ใส่หัวข้อเฉพาะตัวแรกของแต่ละเสา */
  const block = (list: Patron[], i: number, body: string) =>
    list[i - 1]?.col === list[i]!.col ? body : `**${headings![chart[list[i]!.col]!.name]}**\n${body}`;

  const byResource = found
    .filter((p) => p.role === "resource")
    .map((p, i, list) => {
      const phua = phuaOf(chart, p.col);
      return block(
        list,
        i,
        sentence([
          `${i ? "ผู้อุปถัมภ์อีกกลุ่ม" : "ผู้อุปถัมภ์ของคุณกลุ่มแรก"}${p.sameSex ? "เป็นเพศเดียวกับคุณ" : "เป็นคนต่างเพศ"}`,
          `มักเป็น${peopleOf(p)}`,
          stages![p.a],
          p.b !== p.a && modifiers![p.b],
          phua &&
            (phua.mendedBy === null
              ? data.unsteady
              : data.mended.replace("{who}", mender![chart[phua.mendedBy]!.name]!)),
        ]),
      );
    });

  const byGuiren = found
    .filter((p) => p.guiren)
    .map((p, i, list) =>
      block(
        list,
        i,
        p.role === "resource"
          ? `ผู้ใหญ่กลุ่มเดียวกันนี้เป็นกุ้ยนั้งของคุณด้วย คุณจึงมักมี${peopleOf(p)} โผล่มาช่วยแบบบังเอิญ ${data.unexpected}`
          : sentence([
              `คุณมี${helpers![p.role]}`,
              `${p.sameSex ? "เป็นเพศเดียวกับคุณ" : "เป็นคนต่างเพศ"}`,
              `มักเป็น${peopleOf(p)}`,
              stages![p.a],
              data.unexpected,
            ]),
      ),
    );

  return paragraphs([
    byResource.length > 0 && "**ผู้ใหญ่แบบที่ 1: ธาตุส่งเสริม**",
    ...byResource,
    byGuiren.length > 0 && `**ผู้ใหญ่แบบที่ ${byResource.length ? 2 : 1}: กุ้ยนั้ง**`,
    ...byGuiren,
  ]);
}

/** วัยจรที่เป็นธาตุส่งเสริมหรือกุ้ยนั้งและได้สภาวะดี */
export function patronLuck({ chart, luck }: YlcInput): Array<LuckItem & { stage: string }> {
  const dm = chart[DAY].stem;
  return luck
    .filter((l) => roleOf(dm, l.char) === "resource" || GUIREN_WITH_STEMS[dm]!.includes(l.char))
    .map((l) => ({ ...l, stage: stageOf(dm, l.char) }))
    .filter((l) => quality(l.stage) === "good");
}

function patronsFromLuck(input: YlcInput): string {
  const all = patronLuck(input);
  if (!all.length) {
    return "ในพื้นดวงและวัยจรของคุณไม่มีผู้ใหญ่ที่คอยหนุนอย่างเด่นชัด หลายเรื่องคุณจึงต้องเริ่มและพึ่งตัวเองเป็นหลัก";
  }
  const ahead = all.filter((l) => l.endAge >= (input.age ?? 0));
  const shown = (ahead.length ? ahead : all.slice(-3)).slice(0, 3);
  return paragraphs([
    "ในพื้นดวงของคุณไม่มีผู้ใหญ่ที่คอยหนุนอย่างเด่นชัด หลายเรื่องคุณจึงต้องเริ่มด้วยตัวเองก่อน แต่ในบางช่วงวัยจะมีผู้ใหญ่ที่ดีเข้ามาในชีวิต",
    ...shown.map((l) => `**ช่วงอายุ ${l.startAge}–${l.endAge} ปี**\n${stages![l.stage]}`),
  ]);
}
