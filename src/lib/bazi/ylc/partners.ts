/**
 * บทที่ 9 หุ้นส่วน (ฐานหุ้นส่วน = ราศีล่างหลักวัน) และบทที่ 10 ลูกน้องบริวาร (เสายาม)
 */
import { elementIndex, isPhua, stageOf, type YlcChart } from "@/lib/bazi/ylc/chart";
import coworkers from "@/lib/bazi/ylc/content/ylc-coworkers.json";
import partners from "@/lib/bazi/ylc/content/ylc-partners.json";
import subordinates from "@/lib/bazi/ylc/content/ylc-subordinates.json";
import {
  clashesOf,
  DAY,
  elementOfRole,
  HIDDEN,
  HOUR,
  isChong,
  isHe6,
  isHeng,
  isStemHe,
  itemsOf,
  joinAnd,
  MONTH,
  paragraphs,
  phuaOf,
  quality,
  sentence,
  treasury,
  unique,
  YANG_STEM_OF,
  YEAR,
} from "@/lib/bazi/ylc/relations";

type Dict = Record<string, string>;
type Role = Record<string, { type: string; trait: string; manage: string }>;
const { relate, earn, keep } = coworkers as unknown as Record<string, Dict>;
const partnerStages = partners.stages as Role;
const partnerDays = partners.day as Dict;
const helperStages = subordinates.stages as Role;

/** คนรอบตัวในเรื่องงาน เรียงยาม วัน เดือน ปี */
const WORK_PEOPLE = ["ทีมงาน", "หุ้นส่วน", "ธุรกิจของคุณ", "ลูกค้า"];
const SOURCE = ["คนรุ่นน้องหรือลูกน้อง", "", "ครอบครัว เพื่อน หรือที่ทำงาน", "ลูกค้า ผู้ใหญ่ คนต่างถิ่น หรือคนที่รู้จักผ่านสังคมออนไลน์"];

type Pair = readonly [a: string, b: string];
/** stem เทียบเสา col: ราศีบน / ราศีล่าง */
const against = (chart: YlcChart, stem: string, col: number): Pair => [
  stageOf(stem, chart[col]!.stem),
  stageOf(stem, chart[col]!.branch),
];

function getsAlong([a, b]: Pair): string {
  const [x, y] = [quality(a), quality(b)];
  const level =
    x === "good" && y === "good"
      ? "เข้ากันได้ดีมาก"
      : x !== "good" && y !== "good"
        ? "เข้ากันได้ไม่ค่อยดีนัก"
        : "เข้ากันได้พอสมควร";
  const [first, second] = unique([a, b]).map((s) => relate![s]!);
  return second ? `${level} ${first} ${(x === "good") === (y === "good") ? "และ" : "แต่"}${second}` : `${level} ${first}`;
}

// ───────────────────────── บทที่ 9 หุ้นส่วน ─────────────────────────

const seatStem = (chart: YlcChart): string => YANG_STEM_OF[elementIndex(chart[DAY].branch)]!;

export type PartnerStages = { seat: string; others: { col: number; stage: string; hidden: boolean }[]; year: Pair; month: Pair; hour: Pair };
export function partnerStagesOf(chart: YlcChart): PartnerStages {
  const { stem: dm, branch: seat } = chart[DAY];
  const element = elementIndex(seat);
  const cols = [YEAR, MONTH, HOUR];
  const shown = cols.flatMap((col) =>
    itemsOf(chart, element)
      .filter((i) => i.col === col)
      .map((i) => ({ col, stage: stageOf(dm, i.char), hidden: false })),
  );
  const hidden = cols.flatMap((col) =>
    [...HIDDEN[chart[col]!.branch]!]
      .filter((h) => elementIndex(h) === element)
      .map((h) => ({ col, stage: stageOf(dm, h), hidden: true })),
  );
  const own = seatStem(chart);
  return {
    seat: stageOf(dm, seat),
    others: shown.length ? shown : hidden,
    year: against(chart, own, YEAR),
    month: against(chart, own, MONTH),
    hour: against(chart, own, HOUR),
  };
}

export function partnerText(chart: YlcChart): string {
  const { stem: dm, branch: seat } = chart[DAY];
  const month = chart[MONTH];
  const s = partnerStagesOf(chart);
  const main = partnerStages[s.seat]!;
  const secretly = [...HIDDEN[seat]!].some((a) => [...HIDDEN[month.branch]!].some((b) => isStemHe(a, b)));
  const groups = unique(s.others.map((o) => o.stage));
  const moody = stageOf(month.stem, seat) === "หมกยก";
  const youMoody = stageOf(dm, month.branch) === "หมกยก";

  return paragraphs([
    sentence([
      `เรื่องหุ้นส่วน คุณ${partnerDays[dm + seat]}`,
      `หุ้นส่วนหลักของคุณคือ${main.type} ${main.trait}`,
      moody && s.seat !== "หมกยก" && "อีกด้านหนึ่งหุ้นส่วนเป็นคนมีความสามารถ แต่อารมณ์ขึ้นลงและเบื่อง่าย",
      youMoody && "ตัวคุณเองก็อาจเปลี่ยนใจกับหุ้นส่วนได้ง่ายเช่นกัน",
      isHe6(seat, month.branch)
        ? "ข้อดีคือหุ้นส่วนเข้ากับครอบครัวและงานของคุณได้ดี"
        : isChong(seat, month.branch) || isHeng(seat, month.branch)
          ? "หุ้นส่วนกับครอบครัวหรืองานของคุณมักเห็นไม่ตรงกัน จึงควรแบ่งหน้าที่ให้ชัด"
          : secretly && "ข้อดีคือหุ้นส่วนเข้ากับครอบครัวและงานของคุณได้แบบเงียบ ๆ แม้ไม่ค่อยแสดงออก",
    ]),
    `เมื่อดูว่าหุ้นส่วนเข้ากับคนรอบตัวคุณอย่างไร กับ${WORK_PEOPLE[YEAR]} หุ้นส่วน${getsAlong(s.year)} กับ${WORK_PEOPLE[MONTH]} หุ้นส่วน${getsAlong(s.month)} ส่วนกับ${WORK_PEOPLE[HOUR]} หุ้นส่วน${getsAlong(s.hour)}`,
    ...groups.map((stage, i) => {
      const from = joinAnd(unique(s.others.filter((o) => o.stage === stage).map((o) => SOURCE[o.col]!)));
      const lead = s.others[0]!.hidden
        ? i
          ? "และยังมีหุ้นส่วนที่ไม่ค่อยเปิดตัวอีกกลุ่ม"
          : "นอกจากนี้ ลึก ๆ แล้วคุณยังมีหุ้นส่วนอีกกลุ่มที่ยังไม่ค่อยเปิดตัว"
        : i
          ? "และยังมีหุ้นส่วนอีกกลุ่ม"
          : "นอกจากนี้ คุณยังมีโอกาสได้หุ้นส่วนอีกกลุ่ม";
      return `${lead} มาจาก${from} เป็น${partnerStages[stage]!.type} ${partnerStages[stage]!.trait}`;
    }),
  ]);
}

/** ตัวทำลายคลังทรัพย์ที่อยู่ใน chars */
function drains(chart: YlcChart, chars: string): "full" | "semi" | null {
  const { full, semi } = treasury(chart[DAY].stem);
  return chars.includes(full) ? "full" : chars.includes(semi) ? "semi" : null;
}

/** ฐานนั้นทำให้ธาตุโชคลาภของดิถีเสียหรือไม่ (ไม่นับเสาตัวเอง) */
function hurtsWealth(chart: YlcChart, col: number): boolean {
  const element = elementOfRole(chart[DAY].stem, 2);
  const items = itemsOf(chart, element).filter((i) => i.col !== col);
  if (!items.length) return false;
  const base = chart[col]!.branch;
  return (
    ["เจ๊าะ", "ซวย"].includes(stageOf(YANG_STEM_OF[element]!, base)) ||
    items.some((i) => i.kind === "branch" && clashesOf(base, i.char).length > 0)
  );
}

const drainText = (who: string, level: "full" | "semi"): string =>
  level === "full"
    ? `ส่วนเรื่องการรั่วไหลของเงิน ${who}มีแนวโน้มทำให้เงินเก็บของคุณเสียหายได้ จึงไม่ควรให้ถือเงินหรืออำนาจเซ็นคนเดียว`
    : `ส่วนเรื่องการรั่วไหลของเงิน ${who}มีแนวโน้มทำให้เงินเก็บของคุณลดลงได้บางส่วน จึงควรตรวจบัญชีร่วมกันสม่ำเสมอ`;

export function partnerMoneyText(chart: YlcChart): string {
  const { seat, others } = partnerStagesOf(chart);
  const inner = drains(chart, HIDDEN[chart[DAY].branch]!);
  const elsewhere = [YEAR, MONTH, HOUR].filter((col) => drains(chart, chart[col]!.stem));
  const second = others.find((o) => o.stage !== seat);
  return sentence([
    `ในด้านการหาเงิน หุ้นส่วนของคุณ${earn![seat]}`,
    `ในด้านการรักษาเงิน หุ้นส่วนหลัก${keep![seat]}`,
    second && `ส่วนหุ้นส่วนอีกกลุ่ม${keep![second.stage]}`,
    inner
      ? drainText("หุ้นส่วน", inner)
      : hurtsWealth(chart, DAY)
        ? "ดวงของคุณไม่มีสัญญาณว่าหุ้นส่วนจะยักยอกเงิน แต่การตัดสินใจของหุ้นส่วนอาจทำให้รายได้สะดุด จึงควรตกลงเรื่องเงินให้ชัดเจน"
        : "ส่วนเรื่องการยักยอกทรัพย์ ดวงของคุณไม่มีสัญญาณว่าหุ้นส่วนจะทำให้ทรัพย์เสียหาย",
    elsewhere.length > 0 &&
      `จุดที่ควรระวัง${inner ? "อีกจุด" : "มากกว่า"}คือ${joinAnd(elsewhere.map((c) => SOURCE[c]!))} ซึ่งอาจทำให้เงินที่คุณกับหุ้นส่วนหามาได้รั่วไหล`,
  ]);
}

export type Verdict = "avoid" | "good" | "optional";
/** ฐานเสียหรือผั่ว = ไม่ควรมี · ฐานช่วยดิถี (ส่งเสริม/คู่ธาตุ) = ควรมี · นอกนั้น = มีได้แต่ไม่จำเป็น */
export function partnerVerdict(chart: YlcChart): Verdict {
  const { stem: dm, branch: seat } = chart[DAY];
  if (quality(stageOf(dm, seat)) === "bad" || phuaOf(chart, DAY)) return "avoid";
  return [0, 4].some((r) => elementOfRole(dm, r) === elementIndex(seat)) ? "good" : "optional";
}

/** แยกคนรอบตัวตามว่าเข้ากับ pairs ได้ดีหรือไม่ */
function split(pairs: ReadonlyArray<readonly [col: number, pair: Pair]>): { well: string[]; badly: string[] } {
  const isBad = ([a, b]: Pair) => [a, b].some((s) => quality(s) === "bad");
  const isGood = ([a, b]: Pair) => [a, b].every((s) => quality(s) === "good");
  return {
    well: pairs.filter(([, p]) => isGood(p)).map(([c]) => WORK_PEOPLE[c]!),
    badly: pairs.filter(([, p]) => isBad(p)).map(([c]) => WORK_PEOPLE[c]!),
  };
}

export function partnerAdviceText(chart: YlcChart): string {
  const s = partnerStagesOf(chart);
  const verdict = partnerVerdict(chart);
  const { well, badly } = split([[YEAR, s.year], [MONTH, s.month], [HOUR, s.hour]]);
  const clashing = [YEAR, MONTH, HOUR].filter((c) => clashesOf(chart[DAY].branch, chart[c]!.branch).length > 0);
  const second = s.others.find((o) => o.stage !== s.seat);
  return paragraphs([
    sentence([
      {
        avoid: "ดวงของคุณไม่ค่อยเหมาะกับการมีหุ้นส่วน เพราะมักได้ภาระหรือความเสียหายมากกว่าได้แรงช่วย ถ้าทำเองได้ควรทำเองก่อน",
        good: "ดวงของคุณควรมีหุ้นส่วน เพราะหุ้นส่วนช่วยเสริมกำลังและพาให้งานเดินหน้าได้จริง",
        optional: "ดวงของคุณมีหุ้นส่วนได้ แต่ไม่จำเป็นต้องมี เพราะหุ้นส่วนไม่ได้ช่วยเสริมกำลังให้คุณมากนัก จึงไม่ควรพึ่งหุ้นส่วนเป็นหลัก",
      }[verdict],
      quality(stageOf(chart[MONTH].stem, chart[DAY].branch)) === "bad" && "พึงระวังไม่ให้เรื่องของหุ้นส่วนกระทบถึงงานหลัก",
      clashing.length > 0 && `${verdict === "good" ? "แต่ควร" : "และควร"}ระวังความเห็นไม่ตรงกันระหว่างหุ้นส่วนกับ${joinAnd(clashing.map((c) => WORK_PEOPLE[c]!))}`,
    ]),
    sentence([
      `ถ้ามีหุ้นส่วน วิธีบริหารคือ ${partnerStages[s.seat]!.manage}`,
      well.length > 0 && `ให้หุ้นส่วนดูแลเรื่อง${joinAnd(well)} ซึ่งเป็นจุดที่เข้ากันได้ดี`,
      badly.length > 0 && `${well.length ? "ส่วน" : ""}เรื่อง${joinAnd(badly)} คุณควรเป็นคนดูแลเอง`,
    ]),
    second && `สำหรับหุ้นส่วนอีกกลุ่มซึ่งเป็น${partnerStages[second.stage]!.type} วิธีบริหารคือ ${partnerStages[second.stage]!.manage}`,
  ]);
}

// ───────────────────────── บทที่ 10 ลูกน้องบริวาร ─────────────────────────

export type HelperStages = { early: string; later: string; year: Pair; month: Pair; output: string[] };
/** early = ดิถีเจอราศีบนยาม (ช่วงแรก) · later = ราศีบนยามบนราศีล่างยาม (ช่วงหลัง) */
export function helperStagesOf(chart: YlcChart): HelperStages {
  const dm = chart[DAY].stem;
  const hour = chart[HOUR];
  return {
    early: stageOf(dm, hour.stem),
    later: stageOf(hour.stem, hour.branch),
    year: against(chart, hour.stem, YEAR),
    month: against(chart, hour.stem, MONTH),
    output: unique(itemsOf(chart, elementOfRole(dm, 1)).filter((i) => i.col !== HOUR).map((i) => stageOf(dm, i.char))),
  };
}

export function helperText(chart: YlcChart): string {
  const s = helperStagesOf(chart);
  const hour = chart[HOUR];
  const [early, later] = [helperStages[s.early]!, helperStages[s.later]!];
  const cols = [YEAR, MONTH, DAY];
  const clashing = cols.filter((c) => clashesOf(hour.branch, chart[c]!.branch).length > 0);
  const he = cols.filter((c) => isHe6(hour.branch, chart[c]!.branch));
  const more = s.output.filter((o) => o !== s.early && o !== s.later)[0];
  return paragraphs([
    sentence([
      s.early === s.later
        ? `ลูกน้องและบริวารของคุณมักเป็น${early.type} ${early.trait}`
        : `ลูกน้องและบริวารของคุณ ช่วงแรกมักเป็น${early.type} ${early.trait} เมื่อทำงานไปนาน ๆ จะค่อย ๆ กลายเป็น${later.type} ${later.trait}`,
      more && `และยังมีลูกน้องอีกกลุ่มที่เป็น${helperStages[more]!.type} ${helperStages[more]!.trait}`,
    ]),
    sentence([
      `เมื่อดูความสัมพันธ์กับ${WORK_PEOPLE[YEAR]} ลูกน้อง${getsAlong(s.year)}`,
      `ส่วนกับ${WORK_PEOPLE[MONTH]} ลูกน้อง${getsAlong(s.month)}`,
      clashing.length
        ? `ลูกน้องอาจมีเรื่องขัดแย้งกับ${joinAnd(clashing.map((c) => WORK_PEOPLE[c]!))}บ้าง จึงควรแบ่งหน้าที่ให้ชัดเจน`
        : "ลูกน้องของคุณไม่มีเรื่องขัดแย้งรุนแรงกับคนรอบตัว",
      he.length > 0 && `และยังช่วยประสานกับ${joinAnd(he.map((c) => WORK_PEOPLE[c]!))}ได้ดี`,
    ]),
  ]);
}

export function helperMoneyText(chart: YlcChart): string {
  const hour = chart[HOUR];
  const level = drains(chart, hour.stem + HIDDEN[hour.branch]!);
  const element = elementOfRole(chart[DAY].stem, 2);
  const stage = itemsOf(chart, element).length
    ? stageOf(YANG_STEM_OF[element]!, hour.branch)
    : helperStagesOf(chart).later;
  return sentence([
    `ในด้านการหาเงิน ลูกน้องและบริวารของคุณ${earn![stage]}`,
    `ในด้านการรักษาทรัพย์สิน ลูกน้อง${keep![stage]}`,
    level
      ? drainText("ลูกน้อง", level)
      : hurtsWealth(chart, HOUR) || isPhua(hour)
        ? "ลูกน้องไม่มีแนวโน้มยักยอกทรัพย์ของคุณ แต่การทำงานของลูกน้องอาจทำให้รายได้สะดุดได้บ้าง จึงควรติดตามผลงานเป็นระยะ"
        : "ส่วนเรื่องการยักยอกทรัพย์ ลูกน้องของคุณไม่มีแนวโน้มทำให้ทรัพย์เสียหาย",
  ]);
}

/** เสายามเทียบดิถีเป็นเจ๊าะ/ซวย หรือมีตัวทำลายคลังทรัพย์ = ไม่ค่อยแนะนำให้มี */
export function helpersRecommended(chart: YlcChart): boolean {
  const dm = chart[DAY].stem;
  const hour = chart[HOUR];
  const bad = [stageOf(dm, hour.stem), stageOf(dm, hour.branch)].some((s) => s === "เจ๊าะ" || s === "ซวย");
  return !bad && drains(chart, hour.stem) === null;
}

export function helperAdviceText(chart: YlcChart): string {
  const s = helperStagesOf(chart);
  const { well, badly } = split([[YEAR, s.year], [MONTH, s.month]]);
  return paragraphs([
    helpersRecommended(chart)
      ? "ดวงของคุณควรมีลูกน้องและบริวาร เพราะช่วยแบ่งเบาภาระและทำให้งานเดินได้กว้างขึ้น"
      : "ดวงของคุณไม่ค่อยเหมาะกับการมีลูกน้องจำนวนมาก เพราะมักต้องตามแก้ปัญหาหรือเสียเงินไปกับคน ถ้าจำเป็นต้องมี ควรมีเท่าที่ดูแลไหว",
    s.early === s.later
      ? `วิธีบริหารคือ ${helperStages[s.early]!.manage}`
      : `ช่วงแรกที่รับเข้ามา ${helperStages[s.early]!.manage} เมื่อทำงานไปนานแล้ว ${helperStages[s.later]!.manage}`,
    sentence([
      well.length > 0 && `มอบหมายเรื่อง${joinAnd(well)}ให้ลูกน้องช่วยดูแลได้`,
      badly.length > 0 && `${well.length ? "ส่วน" : ""}เรื่อง${joinAnd(badly)} คุณควรเป็นคนดูแลเอง และให้ลูกน้องช่วยงานเบื้องหลัง`,
    ]),
  ]);
}
