/**
 * บทที่ 7 — คู่ครอง
 * ฐานคู่ = ราศีล่างหลักวัน (ทั้งสองเพศ) · ธาตุคู่ครอง: ชาย = โชคลาภ · หญิง = พิฆาตดิถี
 */
import { elementIndex, ELEMENTS_TH, isStem, roleIndex, stageOf, type YlcChart } from "@/lib/bazi/ylc/chart";
import data from "@/lib/bazi/ylc/content/ylc-love.json";
import {
  clashesOf,
  cureOf,
  DAY,
  elementOfRole,
  GUIREN,
  hasAll,
  HIDDEN,
  HOUR,
  isChong,
  isHai,
  isHe6,
  isHeng,
  isStemHe,
  isWeak,
  itemsOf,
  joinAnd,
  MONTH,
  paragraphs,
  PEOPLE,
  phuaOf,
  quality,
  REMEDY,
  SAM_HENG,
  sentence,
  treasuryDamage,
  unique,
  YANG_STEM_OF,
  YEAR,
  type LuckItem,
  type YlcInput,
} from "@/lib/bazi/ylc/relations";

type Dict = Record<string, string>;
const { together, partner, habit, elements } = data as unknown as Record<string, Dict>;
const dayTexts = data.day as Record<string, { text: string; male?: string; female?: string }>;

/** ราศีล่างที่เป็นดาวปัญญาของดิถี */
const CLEVER: Dict = { 甲: "巳", 乙: "午", 丙: "申", 丁: "酉", 戊: "申", 己: "酉", 庚: "亥", 辛: "子", 壬: "寅", 癸: "卯" };
/** ครึ่งไตรภาคี (ต้องมีราศีกลาง 子午卯酉) */
const HALF_TRINE = "申子 子辰 亥卯 卯未 寅午 午戌 巳酉 酉丑".split(" ");
const isHalfTrine = (a: string, b: string): boolean => HALF_TRINE.includes(a + b) || HALF_TRINE.includes(b + a);

/** พบกันผ่านใคร เมื่อธาตุของฐานคู่ไปอยู่เสาอื่น */
const MET_THROUGH = ["รุ่นน้อง ลูกน้อง หรือคนที่พบกันในช่วงวัยหลัง", "", "ครอบครัว เพื่อน หรือที่ทำงาน", "สังคมภายนอก เพื่อนทางไกล หรือช่องทางออนไลน์"];

export const spouseElement = (chart: YlcChart, gender: YlcInput["gender"]): number =>
  elementOfRole(chart[DAY].stem, gender === "female" ? 3 : 2);

export function marriageText({ chart, gender }: YlcInput): string {
  const { stem: dm, branch: seat } = chart[DAY];
  const month = chart[MONTH];
  const stage = stageOf(dm, seat);
  const base = dayTexts[dm + seat]!;
  const clash = isChong(seat, month.branch) || isHeng(seat, month.branch);
  const he = isHe6(seat, month.branch);
  const secretly = [...HIDDEN[seat]!].some((a) => [...HIDDEN[month.branch]!].some((b) => isStemHe(a, b)));
  const elsewhere = unique(
    itemsOf(chart, elementIndex(seat))
      .filter((i) => i.col !== DAY)
      .map((i) => MET_THROUGH[i.col]!),
  );
  const spouseJealous = stageOf(month.stem, seat) === "หมกยก";
  const youJealous = stageOf(dm, month.branch) === "หมกยก";

  const family = he
    ? clash
      ? "คู่ครองกับครอบครัวของคุณทั้งรักทั้งชังกัน ใกล้กันมากก็ขัดใจ ห่างกันก็คิดถึง จึงควรเว้นระยะให้พอดี"
      : "คู่ครองเข้ากับครอบครัวของคุณได้ดี และมีโอกาสได้ทำงานหรือทำธุรกิจร่วมกัน"
    : clash
      ? sentence([
          "คู่ครองกับครอบครัวของคุณมักเห็นไม่ตรงกัน",
          quality(stage) === "good" && "ชีวิตคู่ที่ดูดีจึงอาจสะดุดเพราะเรื่องนี้",
          quality(stage) === "bad" && "แต่แรงกระทบนี้กลับช่วยผลักให้ชีวิตคู่เปลี่ยนไปในทางที่ดีขึ้น",
          quality(stageOf(month.stem, seat)) === "bad" && "และควรระวังไม่ให้กระทบไปถึงเรื่องงานหรือธุรกิจ",
        ])
      : secretly
        ? "คู่ครองกับครอบครัวของคุณเข้ากันได้ดีแบบเงียบ ๆ แม้ไม่ค่อยพูดหรือแสดงออกให้เห็น แต่ลึก ๆ แล้วต่างฝ่ายต่างยอมรับกัน"
        : "";

  return sentence([
    `ลักษณะชีวิตคู่ของคุณคือ ${base.text}`,
    gender && base[gender],
    together![stage],
    CLEVER[dm] === seat && "และเป็นคนฉลาด มีไหวพริบ",
    spouseJealous && youJealous
      ? "คุณกับคู่ครองต่างรักและหลงใหลกันมาก จึงขี้หึงและหวงกันทั้งสองฝ่าย"
      : spouseJealous
        ? "คู่ครองรักคุณมาก จึงมีความขี้หึงและหวงอยู่ในตัว"
        : youJealous && "คุณรักคู่ครองมาก จึงมีความขี้หึงและหวงอยู่ในตัว",
    elsewhere.length > 0 && `คนที่เข้ามาในชีวิตคู่อาจได้รู้จักกันผ่าน${elsewhere.join(" รวมถึง")}`,
    family,
  ]);
}

/** สภาวะที่ตัวอักษร x ถ่ายเทไปหาตัวที่มีจริงในดวง */
function outputStages(chart: YlcChart, x: string): string[] {
  const out = (elementIndex(x) + 1) % 5;
  const from = isStem(x) ? x : YANG_STEM_OF[elementIndex(x)]!;
  return chart
    .flatMap((p) => [p.stem, p.branch])
    .filter((y) => elementIndex(y) === out)
    .map((y) => stageOf(from, y));
}

export type SpouseReading = { shown: string[]; deep: string[] };
/** shown = ที่เห็นได้จากภายนอก · deep = ลึก ๆ (มาจากราศีแฝงของฐานคู่) */
export function spouseStages({ chart, gender }: YlcInput): SpouseReading {
  const { stem: dm, branch: seat } = chart[DAY];
  const items = itemsOf(chart, spouseElement(chart, gender));
  const seatOutput = outputStages(chart, seat);
  const shown = unique([
    ...items.map((i) => stageOf(dm, i.char)),
    stageOf(chart[MONTH].stem, seat),
    ...items.flatMap((i) => outputStages(chart, i.char)),
    ...seatOutput,
  ]);
  const hidden = seatOutput.length
    ? []
    : [...HIDDEN[seat]!].filter((h) => elementIndex(h) === (elementIndex(seat) + 1) % 5);
  const deep = hidden.flatMap((h) => [stageOf(YANG_STEM_OF[elementIndex(seat)]!, h), stageOf(h, seat)]);
  return { shown, deep: unique(deep).filter((s) => !shown.includes(s)) };
}

export function spouseText(input: YlcInput): string {
  const { shown, deep } = spouseStages(input);
  const [first, second, third] = shown;
  return sentence([
    `คู่ครองของคุณเป็นคน${partner![first!]}`,
    second && `อีกด้านหนึ่งก็${partner![second]}`,
    third && `และในบางจังหวะยังเป็นคน${partner![third]}`,
    deep.length > 0 && `ลึก ๆ แล้วคู่ของคุณ${joinAnd(deep.slice(0, 2).map((s) => partner![s]!))} แม้ไม่ค่อยแสดงออกให้เห็น`,
    "คำชมและความเข้าใจจากคุณจะช่วยให้ความสัมพันธ์มั่นคงขึ้นมาก",
  ]);
}

// ───────────────────────── จังหวะมีคู่ ─────────────────────────

export type LoveWindow = LuckItem & { kind: "partner" | "admirer" | "more"; stage: string };

function luckSignals({ chart, gender }: YlcInput, x: string) {
  const { stem: dm, branch: seat } = chart[DAY];
  const hour = chart[HOUR];
  const stage = stageOf(dm, x);
  const stimulates = isStem(x)
    ? GUIREN[x]!.includes(seat) || isStemHe(x, hour.stem) || GUIREN[x]!.includes(hour.branch)
    : isHe6(x, seat) ||
      isHe6(x, hour.branch) ||
      isHalfTrine(x, hour.branch) ||
      stageOf(YANG_STEM_OF[elementIndex(seat)]!, x) === "เชี่ยงแซ" ||
      stageOf(YANG_STEM_OF[spouseElement(chart, gender)]!, x) === "หมกยก" ||
      ["เชี่ยงแซ", "หมกยก"].includes(stageOf(hour.stem, x));
  const loveHate = !isStem(x) && isHe6(x, seat) && isHeng(x, seat);
  const against =
    !isStem(x) &&
    ([seat, hour.branch].some((b) => isChong(x, b) || isHai(x, b)) ||
      (!loveHate && (isHeng(x, hour.branch) || isHeng(x, seat))));
  return { stage, stimulates, against };
}

/** ช่วงวัยจรที่เปิดเรื่องคู่ (อายุ 13–60) */
export function loveWindows(input: YlcInput): LoveWindow[] {
  const dm = input.chart[DAY].stem;
  return input.luck
    .filter((l) => l.startAge >= 13 && l.endAge <= 60)
    .flatMap((l) => {
      const { stage, stimulates, against } = luckSignals(input, l.char);
      if (!stimulates) return [];
      const role = roleIndex(dm, l.char);
      const good = quality(stage) === "good";
      let kind: LoveWindow["kind"];
      if (isWeak(input.strengthId)) {
        if (against) return [];
        kind = (role === 0 || role === 4) && good ? "partner" : "admirer";
      } else if (input.strengthId === "very-strong") {
        if (role !== 1 || !good) return [];
        kind = "partner";
      } else {
        kind = "more";
      }
      return [{ ...l, kind, stage }];
    });
}

const LOVE_OPENING: Dict = {
  "very-weak":
    "ดวงของคุณเป็นดวงที่พลังในตัวเองมีน้อย จึงมักไม่มั่นใจ รู้สึกว่าตัวเองยังไม่ดีพอ และไม่ค่อยเปิดโอกาสให้ความรักเข้ามา เรื่องคู่ครองจึงยากกว่าคนทั่วไป แต่ไม่ได้ปิดกั้น ต้องรอช่วงวัยที่ช่วยเสริมแรงใจให้คุณ",
  weak: "ดวงของคุณเป็นดวงที่พลังในตัวเองยังไม่มากนัก บางช่วงจึงรู้สึกว่าตัวเองยังไม่พร้อม และไม่กล้าเปิดใจให้ความรักเข้ามา เรื่องคู่ครองจึงค่อนข้างยาก แต่ไม่ได้ปิดกั้น โอกาสจะมาเป็นช่วง ๆ ตามจังหวะชีวิตที่ช่วยเสริมแรงใจให้คุณ",
  balanced: "ดวงของคุณเป็นดวงที่สมดุล เรื่องคู่ครองจึงไม่ยาก มีคนเข้าหาและมีโอกาสอยู่เสมอ ไม่ต้องรอจังหวะพิเศษ",
  strong: "ดวงของคุณมีพลังในตัวเองดี เรื่องคู่ครองจึงไม่ยาก มีคนเข้าหาและมีโอกาสอยู่เสมอ ไม่ต้องรอจังหวะพิเศษ",
  "very-strong":
    "ดวงของคุณมีพลังในตัวเองสูงมาก จึงมั่นใจ มีทิฐิ และไม่ค่อยยอมใคร เรื่องคู่ครองจึงไม่ง่ายนัก ถ้ายอมลดความเป็นตัวเองลงบ้าง โอกาสจะเปิดกว้างขึ้นมาก",
};

const CROWD: Record<ReturnType<typeof quality>, string> = {
  good: "คนที่เข้ามามักเป็นคนดี ความสัมพันธ์ที่เริ่มในช่วงนี้มักจริงจังและผูกพันกันได้",
  mixed: "คนที่เข้ามามีทั้งคนที่ใช่และไม่ใช่ จึงควรใช้เวลาดูใจกันก่อน",
  bad: "แต่คนที่เข้ามามักยังไม่ใช่คนที่ดีสำหรับคุณ จึงไม่ควรรีบผูกมัด",
};

export function loveTimingText(input: YlcInput): string {
  const windows = loveWindows(input);
  const lines = windows.map((w) => {
    const what = {
      partner: "เป็นช่วงที่มีโอกาสได้คบกันเป็นคู่ครอง แรงใจของคุณดีขึ้นและเปิดรับความรักได้มากขึ้น",
      admirer: "จะมีคนเข้ามาทำความรู้จักและให้ความสนใจ",
      more: "เป็นช่วงที่โอกาสเรื่องคู่มีมากกว่าปกติ",
    }[w.kind];
    return `**ช่วงอายุ ${w.startAge}–${w.endAge} ปี${w.isCurrent ? " (ช่วงปัจจุบัน)" : ""}**\n${what} ${CROWD[quality(w.stage)]}`;
  });
  return paragraphs([
    LOVE_OPENING[input.strengthId],
    ...lines,
    lines.length
      ? "นอกจากช่วงเหล่านี้ ควรใช้เวลาดูแลความสัมพันธ์ที่มีอยู่ให้มั่นคง"
      : "ในช่วงวัยทำงานยังไม่มีจังหวะที่เด่นชัดเป็นพิเศษ ความรักจึงขึ้นกับการเปิดใจและออกไปพบผู้คนของคุณเอง",
  ]);
}

// ───────────────────────── สิ่งที่ควรระวัง ─────────────────────────

/** ภัยต่อฐานคู่ในพื้นดวง */
export function loveThreats(chart: YlcChart): string[] {
  const seat = chart[DAY].branch;
  const branches = chart.map((p) => p.branch);
  const out = [HOUR, MONTH, YEAR].flatMap((col) =>
    clashesOf(seat, chart[col]!.branch).map(
      (kind) =>
        ({
          ชง: `เรื่องที่มาจาก${PEOPLE[col]}มักปะทะกับชีวิตคู่ ทำให้เกิดการเปลี่ยนแปลงกะทันหันหรือเห็นไม่ตรงกันได้ง่าย`,
          เฮ้ง: `เรื่องที่มาจาก${PEOPLE[col]}มักสร้างความกดดันให้ชีวิตคู่ จึงควรคุยกันก่อนตัดสินใจ`,
          จื่อเฮ้ง: "คุณสองคนมักทำร้ายใจกันเองจากการคิดมากและเก็บไว้ไม่บอกกัน",
          ไห่: `ควรระวังคำพูดลับหลังหรือความเข้าใจผิดที่มาจาก${PEOPLE[col]}`,
        })[kind],
    ),
  );
  if (hasAll(branches, SAM_HENG.travel) && SAM_HENG.travel.includes(seat)) {
    out.push("ชีวิตคู่มักมีการเอาชนะกันและความวุ่นวายจากการเดินทาง ควรระวังอุบัติเหตุเวลาเดินทางด้วยกัน");
  }
  if (hasAll(branches, SAM_HENG.earth) && SAM_HENG.earth.includes(seat)) {
    out.push("เรื่องเงินและทรัพย์สินมักเป็นต้นเหตุให้ผิดใจกัน ควรตกลงเรื่องเงินให้ชัดเจนตั้งแต่แรก");
  }
  const phua = phuaOf(chart, DAY);
  if (phua) {
    out.push(
      phua.mendedBy === null
        ? "ความสัมพันธ์มีจังหวะสะดุดหรือขาดช่วงอยู่บ้าง ต้องหมั่นเติมความเข้าใจให้กัน"
        : `ความสัมพันธ์มีจังหวะสะดุดบ้างแต่ไม่บ่อย และกลับมาประสานกันได้ โดยมี${PEOPLE[phua.mendedBy]}คอยเป็นตัวกลาง`,
    );
  }
  const leak = treasuryDamage(chart);
  if (leak) {
    out.push(
      leak === "full"
        ? "เงินเก็บมักรั่วไหลไปกับเรื่องของชีวิตคู่ ควรแยกบัญชีเงินเก็บไว้ต่างหาก"
        : "บางช่วงเงินเก็บอาจลดลงเพราะเรื่องของชีวิตคู่ ควรวางแผนการใช้จ่ายร่วมกัน",
    );
  }
  return unique(out);
}

export type LoveStrain = { col: number; on: "relationship" | "spouse"; stage: string };
/** สภาวะเสียที่คนรอบข้างทำกับฐานคู่ และที่ธาตุคู่ครองต้องเจอในเสาอื่น */
export function loveStrains({ chart, gender }: YlcInput): LoveStrain[] {
  const seat = chart[DAY].branch;
  const spouse = YANG_STEM_OF[spouseElement(chart, gender)]!;
  const cols = [HOUR, MONTH, YEAR];
  return [
    ...cols.map((col) => ({ col, on: "relationship" as const, stage: stageOf(chart[col]!.stem, seat) })),
    ...cols.map((col) => ({ col, on: "spouse" as const, stage: stageOf(spouse, chart[col]!.branch) })),
  ].filter((s) => quality(s.stage) === "bad");
}

export function loveCautionText(input: YlcInput): string {
  const { chart } = input;
  const threats = loveThreats(chart);
  const seatStage = stageOf(chart[DAY].stem, chart[DAY].branch);
  const strains = loveStrains(input);

  const strainText = (on: LoveStrain["on"]): string[] => {
    const list = strains.filter((s) => s.on === on);
    return unique(list.map((s) => s.stage)).map((stage) => {
      const who = joinAnd(unique(list.filter((s) => s.stage === stage).map((s) => PEOPLE[s.col]!)));
      const trouble =
        on === "relationship"
          ? {
              เจ๊าะ: `เรื่องของ${who}มักเข้ามาทำให้ชีวิตคู่สั่นคลอน`,
              ซวย: `เรื่องของ${who}มักทำให้ชีวิตคู่เดินช้าลงหรือท้อใจไปบ้าง`,
              ซี่: `เรื่องของ${who}มักทำให้ชีวิตคู่เงียบลงและหมดแรงไปบ้าง`,
            }[stage]
          : {
              เจ๊าะ: `คู่ครองของคุณมักต้องรับแรงกระทบจาก${who} จนอยากปลีกตัวออกมา`,
              ซวย: `คู่ครองของคุณมักเหนื่อยล้ากับภาระจาก${who} บางช่วงอาจยึดติดกับวิธีเดิม ๆ`,
              ซี่: `คู่ครองของคุณมักหมดแรงใจเมื่อต้องรับเรื่องจาก${who}`,
            }[stage];
      return `${trouble} แต่ในด้านดีก็ได้${REMEDY[stage]!.plus} ทางแก้คือ${cureOf(stage)}`;
    });
  };

  return paragraphs([
    threats.length
      ? threats.join("\n\n")
      : `ชีวิตคู่ของคุณไม่มีแรงปะทะรุนแรงจากภายใน สิ่งที่ควรระวังส่วนใหญ่จึงอยู่ที่ใจของคุณเอง คุณมัก${habit![seatStage]} ทางแก้คือ${cureOf(seatStage)}`,
    ...strainText("relationship"),
    ...strainText("spouse"),
  ]);
}

/** ความรักที่ควรปรับ: อ่อน = ส่งเสริม + คู่ธาตุ · สมดุล/แข็ง = ถ่ายเท + โชคลาภ · แข็งเกิน = ถ่ายเท */
export function loveAdviceText({ chart, strengthId }: YlcInput): string {
  const roles = isWeak(strengthId) ? [4, 0] : strengthId === "very-strong" ? [1] : [1, 2];
  const lines = roles.map((r) => `• ${elements![ELEMENTS_TH[elementOfRole(chart[DAY].stem, r)]!]}`);
  return paragraphs([data.advice, `**ความรักที่คุณควรปรับให้มากขึ้น**\n${lines.join("\n")}`]);
}

