/** บทที่ 14 — สีมงคล เครื่องประดับ รถ สัตว์ และทิศ */
import { elementIndex, ELEMENTS_TH, roleIndex, stageOf, type YlcChart } from "@/lib/bazi/ylc/chart";
import {
  charsOf,
  clashesYear,
  defects,
  diagonalOf,
  DIAGONALS,
  inChart,
  isUsable,
} from "@/lib/bazi/ylc/candidates";
import data from "@/lib/bazi/ylc/content/ylc-colors.json";
import {
  adjustElements,
  BRANCHES,
  clashesOf,
  controllingElement,
  DAY,
  GUIREN,
  HOUR,
  isWeak,
  joinAnd,
  MONTH,
  paragraphs,
  quality,
  treasury,
  type YlcInput,
} from "@/lib/bazi/ylc/relations";

type ElementItems = {
  colors: string;
  shades: string;
  avoid: string;
  cloth: string;
  gems: string[];
  advice: { title: string; text: string };
};
const items = data.elements as Record<string, ElementItems>;
const pairTable = data.pair as unknown as Record<string, Record<string, Partial<Record<"ส่งเสริม" | "คู่ธาตุ" | "โชคลาภ", string>>>>;
const animals = data.animals as Record<string, string>;

const th = (e: number): string => ELEMENTS_TH[e]!;
const itemOf = (e: number): ElementItems => items[th(e)]!;
const avoidColors = (chart: YlcChart): string => itemOf(controllingElement(chart[DAY].stem)).avoid;

/** ตามบทบาทต่อดิถี: 0 คู่ธาตุ · 1 ถ่ายเท · 2 โชคลาภ · 4 ส่งเสริม */
const ROLE_TEXT: Record<number, { is: string; color: string; wear: string; direction: string }> = {
  0: {
    is: "ซึ่งเป็นพลังเดียวกับตัวคุณ",
    color: "ช่วยเพิ่มความมั่นใจ ความกระตือรือร้น และเสน่ห์ในการพบปะผู้คน",
    wear: "วันที่ต้องพบลูกค้า นำเสนองาน ออกงานสังคม หรือวันที่อยากดูโดดเด่นและมีพลัง",
    direction: "ช่วยเรื่องความมั่นใจและพลังในการทำงาน",
  },
  1: {
    is: "ซึ่งช่วยเปลี่ยนพลังของคุณเป็นผลงาน",
    color: "ช่วยให้ความคิดและฝีมือออกมาเป็นผลงาน และสื่อสารได้คล่องขึ้น",
    wear: "วันที่ต้องใช้ความคิดสร้างสรรค์ แสดงผลงาน หรือสื่อสารกับคนจำนวนมาก",
    direction: "ช่วยเรื่องผลงานและการแสดงความสามารถ",
  },
  2: {
    is: "ซึ่งช่วยเปิดทางเรื่องโชคลาภและรายได้",
    color: "ช่วยเปิดช่องทางรายได้และโอกาสเรื่องการเงิน",
    wear: "วันเจรจาค้าขาย ปิดการขาย หรือติดต่อเรื่องเงิน",
    direction: "ช่วยเรื่องโชคลาภและรายได้",
  },
  4: {
    is: "ซึ่งคอยหนุนส่งพลังให้คุณ",
    color: "ช่วยให้มีแรงหนุนจากผู้ใหญ่ ความรู้ และคนรอบข้าง",
    wear: "วันเรียน วันประชุม วันขอความช่วยเหลือจากผู้ใหญ่ และวันที่ต้องการแรงสนับสนุน",
    direction: "ช่วยเรื่องแรงหนุนและผู้สนับสนุน",
  },
};
const roleText = (chart: YlcChart, e: number) => ROLE_TEXT[(e - elementIndex(chart[DAY].stem) + 5) % 5]!;

export function colorsText(input: YlcInput): string {
  const { chart, strengthId } = input;
  const adjust = adjustElements(input);
  const these = adjust.length > 1 ? "สีของสองธาตุนี้" : "สีของธาตุนี้";
  const why = isWeak(strengthId)
    ? `ดวงของคุณมีกำลังค่อนข้างน้อย ${these}จึงช่วยเติมพลัง ความมั่นใจ และแรงสนับสนุนได้ดีที่สุด`
    : strengthId === "balanced"
      ? `ดวงของคุณมีกำลังค่อนข้างสมดุล ${these}จึงช่วยรักษาจังหวะชีวิตในช่วงนี้ให้คงที่`
      : `ดวงของคุณมีกำลังมากอยู่แล้ว ${these}จึงช่วยระบายพลังออกไปเป็นผลงานและรายได้ได้ดีที่สุด`;
  return paragraphs([
    `ธาตุสำคัญที่ช่วยปรับสมดุลดวงของคุณคือ ${adjust.map((e) => `ธาตุ${th(e)} ${roleText(chart, e).is}`).join(" และ ")} ${why}`,
    ...adjust.map(
      (e, i) => `**${i + 1}. สีธาตุ${th(e)} (${i ? "สีเสริม" : "สีหลัก"})**\n${itemOf(e).shades} ${roleText(chart, e).color}`,
    ),
    `**สีที่ไม่ควรใช้**\n${avoidColors(chart)} ซึ่งเป็นสีของธาตุที่กดพลังของคุณ`,
  ]);
}

export function clothesText(input: YlcInput): string {
  const { chart } = input;
  const adjust = adjustElements(input);
  return paragraphs([
    `การแต่งกายด้วยโทนสีของ${adjust.map((e) => `ธาตุ${th(e)}`).join(" และ ")} ช่วยปรับสมดุลดวงของคุณในวันที่ต้องใช้ความมั่นใจ`,
    ...adjust.map(
      (e, i) =>
        `**${i + 1}. เสื้อผ้าธาตุ${th(e)} (${i ? "ใส่เสริม" : "ใส่เป็นหลัก"})**\nเสื้อผ้า${itemOf(e).cloth} เหมาะกับ${roleText(chart, e).wear}`,
    ),
    `**สีที่ไม่ควรใส่**\n${avoidColors(chart)} ซึ่งเป็นสีของธาตุที่กดพลังของคุณ`,
  ]);
}

const PAIR_ROLES = [
  ["ส่งเสริม", "ช่วยหนุนส่ง"],
  ["คู่ธาตุ", "เสริมพลังและความมั่นใจ"],
  ["โชคลาภ", "ช่วยเรื่องเงิน"],
] as const;
/** ธาตุที่ดีกับทั้งดิถีและราศีบนของเสา col */
export function pairElements(chart: YlcChart, col: number): { element: string; use: string }[] {
  const row = pairTable[chart[DAY].stem]![th(elementIndex(chart[col]!.stem))]!;
  return PAIR_ROLES.flatMap(([role, use]) => (row[role] ? [{ element: row[role]!, use }] : []));
}

/** หนึ่งธาตุ = บอกตรง ๆ · หลายธาตุ = ไล่เป็นข้อ */
function pairedText(chart: YlcChart, col: number, head: string, list: (e: string) => string, label: string): string[] {
  const found = pairElements(chart, col);
  if (found.length === 1) {
    const e = found[0]!.element;
    return [`${head} **ธาตุ${e}** เพราะเป็นธาตุที่ช่วยทั้งตัวคุณ และความคิด เป้าหมาย และอนาคตของคุณไปพร้อมกัน`, `**${label}ธาตุ${e}**\n${list(e)}`];
  }
  return [
    `${head} **${joinAnd(found.map((f) => `ธาตุ${f.element}`))}** เพราะเป็นธาตุที่ช่วยทั้งตัวคุณ และความคิด เป้าหมาย และอนาคตของคุณไปพร้อมกัน`,
    ...found.map((f, i) => `**${i + 1}. ${label}ธาตุ${f.element} ${f.use}**\n${list(f.element)}`),
  ];
}

export const jewelryText = (chart: YlcChart): string =>
  paragraphs([
    ...pairedText(
      chart,
      HOUR,
      "เครื่องประดับที่เหมาะกับคุณที่สุดคือเครื่องประดับ",
      (e) => items[e]!.gems.map((g) => `• ${g}`).join("\n"),
      "อัญมณีและวัสดุ",
    ),
    `**เครื่องประดับที่ไม่ควรใส่**\n${joinAnd(itemOf(controllingElement(chart[DAY].stem)).gems)}`,
  ]);

export const walletText = (chart: YlcChart): string =>
  paragraphs([
    "กระเป๋าสตางค์ ตู้เซฟ เคสโทรศัพท์ โทรศัพท์ แท็บเล็ต โน้ตบุ๊ก และอุปกรณ์ที่ใช้หาเงิน ควรเลือกสีของธาตุที่ช่วยทั้งตัวคุณและการงานของคุณ",
    ...pairElements(chart, MONTH).map((f, i) => `**${i + 1}. ธาตุ${f.element} ${f.use}**\n${items[f.element]!.colors}`),
    `**สีที่ไม่ควรใช้**\n${avoidColors(chart)}`,
  ]);

export const carText = (chart: YlcChart): string =>
  paragraphs([
    ...pairedText(chart, HOUR, "สีรถที่เหมาะกับคุณที่สุดคือสีของ", (e) => items[e]!.colors, "สีรถ"),
    `**สีรถที่ไม่ควรใช้**\n${avoidColors(chart)}`,
  ]);

export type LuckyAnimal = { branch: string; why: "store" | "patron" | "friend" };
/** คลังทรัพย์ → กุ้ยนั้งของดิถี → ราศีล่างที่เข้ากับทั้งดวง (ไม่เกิน 3 ตัว) */
export function luckyAnimals(input: YlcInput): LuckyAnimal[] {
  const { chart } = input;
  const dm = chart[DAY].stem;
  const bad = controllingElement(dm);
  const { store } = treasury(dm);
  const adjust = adjustElements(input);
  const patrons = [...GUIREN[dm]!].filter((b) => b !== store && elementIndex(b) !== bad && stageOf(dm, b) !== "เจ๊าะ");
  const friends = [...BRANCHES]
    .filter(
      (b) =>
        b !== store && !patrons.includes(b) && elementIndex(b) !== bad && !inChart(chart, b) && isUsable(chart, b) &&
        !clashesYear(chart, b) &&
        chart.every((p) => !["ซี่", "แป่", "หมกยก"].includes(stageOf(p.stem, b))),
    )
    .sort((a, b) => Number(adjust.includes(elementIndex(b))) - Number(adjust.includes(elementIndex(a))) || defects(chart, a) - defects(chart, b));
  return [
    { branch: store, why: "store" as const },
    ...patrons.map((branch) => ({ branch, why: "patron" as const })),
    ...friends.map((branch) => ({ branch, why: "friend" as const })),
  ].slice(0, 3);
}

const ANIMAL_TEXT = {
  store: ["สัตว์ประจำคลังเงิน", "ช่วยเก็บรักษาทรัพย์ ทำให้เงินที่หามาได้อยู่กับตัว ไม่รั่วไหลง่าย"],
  patron: ["สัตว์ผู้อุปถัมภ์", "ช่วยให้มีคนคอยช่วยเหลือ และมีโอกาสดี ๆ เข้ามา"],
  friend: ["สัตว์เสริมดวง", "เป็นสัตว์ที่เข้ากับพลังในดวงของคุณ ช่วยให้เรื่องต่าง ๆ ราบรื่นขึ้น"],
} as const;

export function animalsText(input: YlcInput): string {
  const dm = input.chart[DAY].stem;
  const list = luckyAnimals(input);
  const name = (b: string) => animals[b]!;
  const luck = (a: LuckyAnimal) => a.why === "patron" && roleIndex(dm, a.branch) === 2;
  const bank = name(list[0]!.branch).split(" ")[0];
  const rest = list.slice(1).map((a) => name(a.branch).split(" ")[0]!);
  return paragraphs([
    `**สัตว์มงคลของคุณคือ ${joinAnd(list.map((a) => name(a.branch))).replace(/ และ/, " และ ")}**`,
    ...list.map((a, i) =>
      luck(a)
        ? `**${i + 1}. ${name(a.branch)} สัตว์นำโชคลาภ**\nเป็นสัตว์ผู้อุปถัมภ์ของคุณ ช่วยให้ได้ลาภ มีคนคอยช่วยเหลือ และมีโอกาสดี ๆ เข้ามา`
        : `**${i + 1}. ${name(a.branch)} ${ANIMAL_TEXT[a.why][0]}**\n${ANIMAL_TEXT[a.why][1]}`,
    ),
    `**วิธีใช้**\nวางรูปปั้น ภาพ หรือของสะสมรูป${bank}ไว้ใกล้ตู้เซฟหรือมุมเก็บเงิน${rest.length ? ` และวางรูป${joinAnd(rest)}ไว้ที่โต๊ะทำงานหรือหน้าบ้าน` : ""} หรือพกเป็นพวงกุญแจ จี้ หรือของใช้ติดตัว`,
  ]);
}

/** 24 ทิศ ทิศละ 15 องศา เริ่มที่ 338 (ไม่มี 戊 己 เพราะอยู่กลาง) */
const RING = [..."壬子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥"];
const COMPASS = ["เหนือ", "ตะวันออกเฉียงเหนือ", "ตะวันออก", "ตะวันออกเฉียงใต้", "ใต้", "ตะวันตกเฉียงใต้", "ตะวันตก", "ตะวันตกเฉียงเหนือ"];
const fromDeg = (i: number) => (338 + i * 15) % 360;
const toDeg = (i: number) => (352 + i * 15) % 360;

export function luckyDirections(input: YlcInput): string[] {
  const { chart } = input;
  const dm = chart[DAY].stem;
  const { full, semi } = treasury(dm);
  const adjust = adjustElements(input);
  const blocked = (c: string) =>
    c === full || c === semi || clashesYear(chart, c) ||
    chart.some((p) => quality(stageOf(dm, p.branch)) === "good" && clashesOf(c, p.branch).includes("ชง"));
  const chars = adjust.flatMap(charsOf).filter((c) => RING.includes(c) && isUsable(chart, c) && !blocked(c));
  return [...chars, diagonalOf(chart, adjust)].sort((a, b) => RING.indexOf(a) - RING.indexOf(b));
}

export function avoidDirections(input: YlcInput): string[] {
  const { chart } = input;
  const dm = chart[DAY].stem;
  const { full, semi } = treasury(dm);
  const bad = controllingElement(dm);
  return RING.filter(
    (c) =>
      !(c in DIAGONALS) &&
      (elementIndex(c) === bad || ["เจ๊าะ", "ซวย"].includes(stageOf(dm, c)) || c === full || c === semi || clashesYear(chart, c)),
  );
}

export function directionsText(input: YlcInput): string {
  const { chart } = input;
  const adjust = adjustElements(input);
  const line = (c: string) => {
    const i = RING.indexOf(c);
    const elements = c in DIAGONALS ? [...DIAGONALS[c]!] : [elementIndex(c)];
    const useful = elements.filter((e) => adjust.includes(e));
    const why = useful.length > 1 ? "เติมพลังของธาตุที่ช่วยปรับดวงได้ครบทั้งสองธาตุ" : roleText(chart, useful[0] ?? adjust[0]!).direction;
    return `• ทิศ${COMPASS[Math.floor(i / 3)]} (${fromDeg(i)}–${toDeg(i)} องศา) ธาตุ${elements.map(th).join("และ")} ${why}`;
  };
  // รวมช่วงที่ติดกันในทิศใหญ่เดียวกัน
  const avoid = avoidDirections(input).map((c) => RING.indexOf(c));
  const spans: [number, number][] = [];
  for (const i of avoid) {
    const last = spans.at(-1);
    if (last && last[1] + 1 === i && Math.floor(last[0] / 3) === Math.floor(i / 3)) last[1] = i;
    else spans.push([i, i]);
  }
  return paragraphs([
    `**ทิศมงคลของคุณ**\n${luckyDirections(input).map(line).join("\n")}`,
    "เหมาะใช้เป็นทิศหันโต๊ะทำงาน หัวเตียง หน้าร้าน หรือทิศที่หันหน้าเวลาเจรจาและเซ็นสัญญา",
    `**ทิศที่ควรหลีกเลี่ยง**\n${spans.map(([a, b]) => `• ทิศ${COMPASS[Math.floor(a / 3)]}ช่วง ${fromDeg(a)}–${toDeg(b)} องศา`).join("\n")}`,
  ]);
}

export const colorAdviceText = (input: YlcInput): string =>
  paragraphs(adjustElements(input).map((e) => `**${itemOf(e).advice.title}**\n${itemOf(e).advice.text}`));
