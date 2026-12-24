/**
 * บทที่ 8 — มิตรแท้และศัตรู
 * มิตร = คู่ธาตุในดวง (รวมดิถีไม่เกิน 2 ตัว = มิตรแท้ · 3 ตัวขึ้นไป = มิตรที่แย่งผลประโยชน์)
 * ศัตรู = ธาตุพิฆาตดิถี · ถ้าไม่มี ใช้ตัวที่ดิถีเจอแล้วได้สภาวะเสีย (ไม่นับตัวที่เป็นมิตรแล้ว)
 */
import { elementIndex, isStem, PHUA_PILLARS, roleOf, stageOf, type YlcChart } from "@/lib/bazi/ylc/chart";
import data from "@/lib/bazi/ylc/content/ylc-friends.json";
import {
  BRANCHES,
  clashesOf,
  cureOf,
  DAY,
  elementOfRole,
  HIDDEN,
  HOUR,
  isYang,
  itemsOf,
  joinAnd,
  MONTH,
  paragraphs,
  PEOPLE,
  phuaOf,
  quality,
  sentence,
  STEMS,
  unique,
  YEAR,
  type Item,
} from "@/lib/bazi/ylc/relations";

type Dict = Record<string, string>;
const { good, risk, enemy, guard, ally } = data as unknown as Record<string, Dict>;

const GROUPS: ReadonlyArray<{ stem: string; branch: string }> = [
  { stem: "เพื่อนรุ่นน้อง ลูกน้อง หรือเพื่อนที่พบกันในวัยบั้นปลาย", branch: "เพื่อนรุ่นน้อง ลูกน้อง หรือเพื่อนที่พบกันในวัยบั้นปลาย" },
  { stem: "", branch: "เพื่อนรุ่นเดียวกัน พี่น้อง หุ้นส่วน หรือคู่ครอง" },
  {
    stem: "เจ้านาย พ่อ พี่น้องในครอบครัว เพื่อนสมัยเรียน เพื่อนที่ทำงาน หรือคนพื้นที่เดียวกัน",
    branch: "แม่ พี่น้องในครอบครัว เพื่อนสมัยเรียน เพื่อนที่ทำงาน หรือคนพื้นที่เดียวกัน",
  },
  {
    stem: "ผู้หลักผู้ใหญ่ ลูกค้า เพื่อนในวัยเด็ก เพื่อนทางไกล หรือคนที่รู้จักกันผ่านสังคมออนไลน์",
    branch: "ผู้หลักผู้ใหญ่ ลูกค้า เพื่อนในวัยเด็ก เพื่อนทางไกล หรือคนที่รู้จักกันผ่านสังคมออนไลน์",
  },
];
const groupOf = (i: Item): string => GROUPS[i.col]![i.kind];
const clearFirst = (items: Item[]): Item[] =>
  [YEAR, MONTH, DAY, HOUR].flatMap((col) => items.filter((i) => i.col === col));

/** คู่ธาตุในดวง (ไม่นับดิถี) เสาที่ชัดก่อน */
export const friendItems = (chart: YlcChart): Item[] =>
  clearFirst(itemsOf(chart, elementIndex(chart[DAY].stem)));
/** รวมดิถีไม่เกิน 2 ตัว = มิตรแท้ */
export const areTrueFriends = (chart: YlcChart): boolean => friendItems(chart).length + 1 <= 2;

const sexOf = (dm: string, c: string): string => (isYang(dm) === isYang(c) ? "เพศเดียวกับคุณ" : "เพศตรงข้าม");

export function friendsText(chart: YlcChart): string {
  const dm = chart[DAY].stem;
  const items = friendItems(chart);
  if (!items.length) {
    return "ในพื้นดวงของคุณยังไม่มีมิตรแท้ที่เห็นชัด คนที่เข้ามาจึงมักเป็นมิตรตามจังหวะงานและช่วงวัย ควรค่อย ๆ ดูใจกันไป แล้วรักษาคนที่จริงใจไว้";
  }
  const describe = (i: Item) => `มักเป็น${sexOf(dm, i.char)} ${good![stageOf(dm, i.char)]} อยู่ในกลุ่ม${groupOf(i)}`;
  if (areTrueFriends(chart)) return `มิตรแท้ของคุณ${describe(items[0]!)}`;
  return paragraphs([
    "คุณมีเพื่อนฝูงหลายกลุ่มและเข้ากับคนได้ง่าย แต่เมื่อมีผลประโยชน์เข้ามาเกี่ยวข้อง เพื่อนบางคนอาจกลายเป็นคนที่แย่งชิงกัน จึงควรแยกให้ออกว่าใครคบไว้ช่วยเหลือกัน ใครคบไว้เที่ยวเล่น",
    ...unique(items.map((i, n) => `${n ? "อีกกลุ่ม" : "กลุ่มแรก"}${describe(i)}`)),
  ]);
}

export function friendCautionText(chart: YlcChart): string {
  const dm = chart[DAY].stem;
  const items = friendItems(chart);
  if (!items.length) return "";
  const cols = unique(items.map((i) => i.col));
  const stages = unique(items.map((i) => stageOf(dm, i.char)));
  const clashing = unique(
    cols.flatMap((col) =>
      [YEAR, MONTH, DAY, HOUR].filter(
        (j) => j !== col && !cols.includes(j) && clashesOf(chart[col]!.branch, chart[j]!.branch).length > 0,
      ),
    ),
  );
  const broken = cols.map((c) => phuaOf(chart, c)).filter((p) => p !== null);
  const mended = broken.find((p) => p.mendedBy !== null);
  return sentence([
    `สิ่งที่ควรระวังคือ เมื่อคบกันไปนาน ๆ คุณกับ${areTrueFriends(chart) ? "มิตรแท้กลุ่มนี้" : "เพื่อนกลุ่มเหล่านี้"}อาจ${joinAnd(stages.slice(0, 2).map((s) => risk![s]!))}`,
    clashing.length > 0 && `และเรื่องของ${joinAnd(clashing.map((c) => PEOPLE[c]!))}อาจเข้ามาทำให้ผิดใจกันได้`,
    broken.length > 0 &&
      (mended
        ? `บางช่วงอาจมีเรื่องกระทบกระทั่งกันบ้าง แต่ไม่บ่อย และมักคืนดีกันได้ โดยมี${PEOPLE[mended.mendedBy!]}ช่วยเป็นตัวกลางประสาน`
        : "ความสัมพันธ์มักมีจังหวะขาดช่วง จึงต้องเป็นฝ่ายทักทายกันก่อนบ้าง"),
    !areTrueFriends(chart) && "เรื่องเงินและผลประโยชน์ควรตกลงกันให้ชัดเจนก่อนเริ่มทำอะไรร่วมกัน",
    `ข้อเสนอแนะคือ ${unique(stages.slice(0, 2).map(cureOf)).join(" และ")} แล้วความสัมพันธ์จะยืนยาวและเป็นที่พึ่งให้กันได้`,
  ]);
}

/** ศัตรูในพื้นดวง เสาที่ชัดก่อน */
export function enemyItems(chart: YlcChart): Item[] {
  const dm = chart[DAY].stem;
  const controlling = clearFirst(itemsOf(chart, elementOfRole(dm, 3)));
  if (controlling.length) return controlling;
  const others = [0, 1, 2, 3, 4].filter((e) => e !== elementIndex(dm)).flatMap((e) => itemsOf(chart, e));
  return clearFirst(others.filter((i) => quality(stageOf(dm, i.char)) === "bad"));
}

export function enemiesText(chart: YlcChart): string {
  const dm = chart[DAY].stem;
  const items = enemyItems(chart);
  if (!items.length) {
    return "ในพื้นดวงของคุณไม่มีศัตรูที่เด่นชัด เรื่องขัดแย้งที่เกิดขึ้นมักเป็นเรื่องชั่วคราวตามสถานการณ์มากกว่าความตั้งใจร้าย";
  }
  const manner = { good: "เป็นคนมีฝีมือและมีพลังไม่น้อย จึงไม่ควรปะทะตรง ๆ", mixed: "อารมณ์ขึ้นลง เดาใจยาก", bad: "มักลงมือตอนที่คุณไม่ทันตั้งตัว" };
  return paragraphs(
    unique(
      items.map((i, n) =>
        sentence([
          `${n ? "อีกกลุ่ม" : "ศัตรูของคุณ"}มักเป็น${sexOf(dm, i.char)} มาในรูปแบบของ${groupOf(i)}`,
          `ลักษณะคือ ${enemy![roleOf(dm, i.char)]}`,
          roleOf(dm, i.char) === "power" && manner[quality(stageOf(dm, i.char))],
        ]),
      ),
    ),
  );
}

/** ราศีล่างที่ราศีบนนั้นได้สภาวะ stage */
const branchWhere = (stem: string, stage: string): string =>
  [...BRANCHES].find((b) => stageOf(stem, b) === stage)!;

/**
 * ตัวแก้ศัตรู ลองตามลำดับ: ทำให้ศัตรูหมดแรง (ซี่) → ธาตุที่ปะทะกั้นไว้ → เก็บศัตรูเข้าคลัง (หมอ)
 * ตัดตัวที่ให้สภาวะเสียกับดิถี หรือผั่วกับตัวอื่นในดวง
 */
export function enemyFixers(chart: YlcChart, foe: string): string[] {
  const dm = chart[DAY].stem;
  const foeStem = isStem(foe) ? foe : HIDDEN[foe]![0]!;
  const breaks = (c: string) =>
    chart.some((p) => (isStem(c) ? PHUA_PILLARS.has(c + p.branch) : p.stem !== foe && PHUA_PILLARS.has(p.stem + c)));
  const usable = (c: string) => quality(stageOf(dm, c)) !== "bad" && !breaks(c);

  const weak = branchWhere(foeStem, "ซี่");
  const control = (elementIndex(foe) + 3) % 5;
  const options = [
    [...[...STEMS].filter((s) => stageOf(s, weak) === "เชี่ยงแซ"), weak],
    [...STEMS, ...BRANCHES].filter((c) => elementIndex(c) === control),
    [branchWhere(foeStem, "หมอ")],
  ];
  return options.map((o) => o.filter(usable)).find((o) => o.length > 0) ?? [];
}

export function enemyCautionText(chart: YlcChart): string {
  const dm = chart[DAY].stem;
  const [main, ...rest] = enemyItems(chart);
  if (!main) return "";
  const fixers = enemyFixers(chart, main.char);
  const helpers = unique(fixers.map((c) => roleOf(dm, c))).slice(0, 2);
  const traitOf = (role: string) => good![stageOf(dm, fixers.find((c) => roleOf(dm, c) === role)!)]!;
  return sentence([
    `สิ่งที่ควรระวังคือ ${unique([main, ...rest].map((i) => guard![roleOf(dm, i.char)]!)).join(" และ")}`,
    helpers.length > 0
      ? `ข้อเสนอแนะคือ ให้คุณสร้างความมั่นใจและยืนหยัดในจุดยืนของตัวเอง พร้อมมีคนที่ช่วยคุณได้อยู่ข้างกาย ${helpers
          .map((r, i) => `${helpers.length > 1 ? (i ? "กลุ่มที่สองคือ" : "กลุ่มแรกคือ") : "ได้แก่ "}${ally![r]} โดยเฉพาะคนที่${traitOf(r)}`)
          .join(" ")} เมื่อมีคนเหล่านี้อยู่ด้วย แรงของศัตรูก็จะเบาลงไปเอง`
      : "ข้อเสนอแนะคือ เว้นระยะห่าง ไม่ตอบโต้ด้วยอารมณ์ และเก็บหลักฐานทุกอย่างไว้ให้ชัดเจน แล้วแรงของศัตรูจะเบาลงไปเอง",
  ]);
}
