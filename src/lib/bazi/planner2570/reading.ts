/**
 * Mumate Planner ปี 2570 (ซินแสนุ้ย Ver1 · 25 ธ.ค. 2026) — คำแนะนำรายปี/รายเดือน/ไหว้ประจำปีของดวงแต่ละคน.
 * PURE: ใช้ 4 เสาจาก engine ของเรา + คลังข้อความใน content/planner-2570.json. ใช้ได้เฉพาะปี 2570 (丁未).
 * รหัสหน้าในเล่ม: ปี = หน้า 6 + 4E · เดือน = หน้า 12 · ไหว้ประจำปี = หน้า 5
 */
import content from "@/lib/bazi/planner2570/content/planner-2570.json";
import { isPhua, roleIndex, stageOf, type PillarTh, type YlcChart, type YlcPillar } from "@/lib/bazi/ylc/chart";
import { BRANCHES, treasury } from "@/lib/bazi/ylc/relations";

export const PLANNER_YEAR = 2027;
const YEAR_PILLAR = { stem: "丁", branch: "未" } as const;

export type PlannerTopic = keyof typeof content.year.topics;
export type PlannerAdvice = { topic: PlannerTopic; do: string; dont: string };

/** หัวข้อ → เสาที่ใช้อ่าน (เรียงตามเล่ม) */
const TOPIC_PILLAR: readonly (readonly [PlannerTopic, PillarTh])[] = [
  ["การงาน", "เดือน"], ["ธุรกิจ", "เดือน"], ["การเงิน", "วัน"], ["ครอบครัว", "เดือน"], ["คู่ครอง", "วัน"],
  ["สุขภาพ", "วัน"], ["ลูกหลาน", "ยาม"], ["บริวาร", "ยาม"], ["สังคมภายนอก", "ปี"],
];
const READ_ORDER: readonly PillarTh[] = ["เดือน", "วัน", "ยาม", "ปี"];
const STAGES = ["เชี่ยงแซ", "หมกยก", "กวงตั่ว", "ลิ่มกัว", "ตี้อ๋วง", "ซวย", "แป่", "ซี่", "หมอ", "เจ๊าะ", "ทอ", "เอี๊ยง"];
const ROLES = ["คู่ธาตุ", "ถ่ายเท", "โชคลาภ", "พิฆาตดิถี", "ส่งเสริม"] as const;

const pillar = (chart: YlcChart, name: PillarTh): YlcPillar => chart.find((p) => p.name === name)!;
const stageIndex = (stem: string, target: string): number => STAGES.indexOf(stageOf(stem, target));
const at = (branch: string): number => BRANCHES.indexOf(branch);
const mod12 = (n: number): number => ((n % 12) + 12) % 12;

// ── เดือน ───────────────────────────────────────────────────────────────────
type MonthRow = { start: string; year: number; month: number; stem: string; branch: string };
/** 13 เดือน เปลี่ยนตามสารทใหญ่ (เวลาไทย) */
export const PLANNER_MONTHS: readonly MonthRow[] = [
  ["2027-01-05", "辛丑"], ["2027-02-04", "壬寅"], ["2027-03-06", "癸卯"], ["2027-04-05", "甲辰"], ["2027-05-06", "乙巳"],
  ["2027-06-06", "丙午"], ["2027-07-07", "丁未"], ["2027-08-08", "戊申"], ["2027-09-08", "己酉"], ["2027-10-08", "庚戌"],
  ["2027-11-07", "辛亥"], ["2027-12-07", "壬子"], ["2028-01-06", "癸丑"],
].map(([start, p]) => ({
  start: start!,
  year: Number(start!.slice(0, 4)),
  month: Number(start!.slice(5, 7)),
  stem: p![0]!,
  branch: p![1]!,
}));
/** วันสุดท้ายที่เดือนสุดท้ายในเล่มยังใช้ได้ (ก่อนสารท 4 ก.พ. 2571) */
const LAST_DAY = "2028-02-03";

export const MONTH_SHORT = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
/** ในเล่มเขียน ม.ค. ปีถัดไปว่า "ม.ค. 71" เพื่อไม่ให้ปนกับต้นปี */
const monthName = (m: MonthRow): string => MONTH_SHORT[m.month - 1]! + (m.year > PLANNER_YEAR ? " 71" : "");

type Hit = keyof typeof content.month.hit;
const HIT_ORDER: readonly Hit[] = ["ชง", "เฮ้ง", "จื่อเฮ้ง", "ไห่", "แปะโฮ่ว"];
/** ตัวจรเฮ้งใส่ตัวในพื้นดวง (มีทิศทาง ไม่นับกลับด้าน) */
const HENG = new Set(["寅申", "卯子", "巳寅", "未戌", "申巳", "戌丑", "子卯", "丑戌"]);
const HAI = ["子未", "丑午", "寅巳", "卯辰", "申亥", "酉戌"];
/** ราศีล่างจร → ราศีล่างพื้นดวงที่ตกแปะโฮ่ว */
const WHITE_TIGER: Record<string, string> = {
  寅: "午", 申: "午", 卯: "申", 酉: "申", 辰: "戌", 戌: "戌", 巳: "子", 亥: "子", 子: "寅", 午: "寅", 丑: "辰", 未: "辰",
};
/** แรงกระทบที่หนักที่สุดของราศีล่างจรต่อราศีล่างพื้นดวง */
function hitOf(transit: string, natal: string): Hit | null {
  if (mod12(at(transit) - at(natal)) === 6) return "ชง";
  if (HENG.has(transit + natal)) return "เฮ้ง";
  if (transit === natal && "辰午酉亥".includes(natal)) return "จื่อเฮ้ง";
  if (HAI.some((p) => p === transit + natal || p === natal + transit)) return "ไห่";
  return WHITE_TIGER[transit] === natal ? "แปะโฮ่ว" : null;
}

/** ไตรภาคีครบเพราะราศีล่างของเดือน: [ธาตุ (0 ไม้ … 4 น้ำ), กลุ่ม] */
const TRINES: readonly (readonly [number, string])[] = [[4, "申子辰"], [1, "寅午戌"], [3, "巳酉丑"], [0, "亥卯未"]];
const DM_ELEMENT: Record<string, number> = { 甲: 0, 乙: 0, 丙: 1, 丁: 1, 戊: 2, 己: 2, 庚: 3, 辛: 3, 壬: 4, 癸: 4 };
function floodOf(chart: YlcChart, branch: string): string {
  const all = [...chart.map((p) => p.branch), branch];
  const trine = TRINES.find(([, g]) => g.includes(branch) && [...g].every((b) => all.includes(b)));
  if (!trine) return "";
  const role = ROLES[(trine[0] - DM_ELEMENT[pillar(chart, "วัน").stem]! + 5) % 5]!;
  return (content.month.flood as Record<string, string>)[role] ?? "";
}

export type PlannerMonth = {
  start: string;
  /** วันสุดท้ายก่อนเปลี่ยนเดือน */
  end: string;
  label: string;
  year: number;
  month: number;
  heavy: string[];
  advice: PlannerAdvice[];
};

function monthReading(chart: YlcChart, row: MonthRow, end: string): PlannerMonth {
  const dm = pillar(chart, "วัน").stem;
  const { full, semi } = treasury(dm);
  // ม.ค. 2570 ยังอยู่ในปี 丙午 จึงดูราศีบนของปีด้วย
  const stems = row.start < "2027-02" ? [row.stem, "丙"] : [row.stem];
  const leak = stems.includes(full) ? content.month.leak["100"] : stems.includes(semi) ? content.month.leak["80"] : null;
  const hits = new Map(READ_ORDER.map((p) => [p, hitOf(row.branch, pillar(chart, p).branch)]));

  const heavy = [leak?.heavy, floodOf(chart, row.branch)].filter((x): x is string => Boolean(x));
  for (const h of HIT_ORDER) {
    const who = READ_ORDER.filter((p) => hits.get(p) === h).map((p) => content.month.who[p]);
    if (who.length) heavy.push(`${content.month.hitEvent[h]} (${who.join(" ")})`);
  }
  if (isPhua(row)) heavy.splice(2, 0, content.month.stop);

  const earnsMoney = [row.stem, row.branch].some((c) => roleIndex(dm, c) === 2);
  const advice = TOPIC_PILLAR.map(([topic, name]): PlannerAdvice => {
    const p = pillar(chart, name);
    const base = content.month.topics[topic][stageIndex(p.stem, row.branch)]!;
    if (topic === "การเงิน") {
      return { topic, do: earnsMoney ? content.month.rich : base.do, dont: leak?.dont ?? base.dont };
    }
    const hit = hits.get(name);
    return { topic, do: base.do, dont: hit ? `${content.month.hit[hit][topic]} ${base.dont}` : base.dont };
  });
  return {
    start: row.start,
    end,
    label: monthName(row),
    year: row.year,
    month: row.month,
    heavy: heavy.length ? heavy.slice(0, 3) : [content.month.self[stageIndex(dm, row.branch)]!],
    advice,
  };
}

const dayBefore = (iso: string): string => new Date(Date.parse(`${iso}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

export function plannerMonths(chart: YlcChart): PlannerMonth[] {
  return PLANNER_MONTHS.map((row, i) => {
    const next = PLANNER_MONTHS[i + 1];
    return monthReading(chart, row, next ? dayBefore(next.start) : LAST_DAY);
  });
}

// ── ปี ──────────────────────────────────────────────────────────────────────
type Struck = keyof typeof content.year.hit;
const STRUCK_ORDER = [..."丑戌辰子酉未"] as Struck[];
type Group = keyof typeof content.year.self;
const groupOf = (stem: string): Group => content.year.group[stem as keyof typeof content.year.group] as Group;
/** สองช่องนี้ใช้แทนข้อความหลัก ไม่ต่อท้าย */
const REPLACES = new Set(["辰ลูกหลาน", "辰บริวาร"]);
const PILLAR_WEIGHT: Record<PillarTh, number> = { เดือน: 0, วัน: 1, ยาม: 2, ปี: 2 };

const joinMonths = (names: string[], word: string): string =>
  names.length < 3 ? names.join(` ${word} `) : `${names.slice(0, -1).join(" ")} ${word} ${names.at(-1)}`;

export type PlannerYear = {
  motto: string[];
  heavy: string;
  /** แรงของปีต่อคนนี้ (ช่อง 4E) */
  force: { title: string; effect: string; do: string; dont: string };
  advice: PlannerAdvice[];
};

export function plannerYear(chart: YlcChart, strengthId: string): PlannerYear {
  const dm = pillar(chart, "วัน").stem;
  const { full, semi } = treasury(dm);
  const leakMonths = PLANNER_MONTHS.filter((m) => m.start >= "2027-02" && [full, semi].includes(m.stem)).map(monthName);

  const hits = STRUCK_ORDER.map((b) => ({ b, on: READ_ORDER.filter((p) => pillar(chart, p).branch === b) }))
    .filter((h) => h.on.length > 0)
    .sort((x, y) => {
      const weight = (h: typeof x) => Math.min(...h.on.map((p) => PILLAR_WEIGHT[p]));
      return weight(x) - weight(y) || STRUCK_ORDER.indexOf(x.b) - STRUCK_ORDER.indexOf(y.b);
    });
  const events = hits
    .slice(0, 2)
    .map((h) => `${content.year.hitEvent[h.b]} (${h.on.map((p) => content.year.who[p]).join(" ")})`)
    .join(" และ");

  const advice = TOPIC_PILLAR.map(([topic, name]): PlannerAdvice => {
    const p = pillar(chart, name);
    const base = content.year.topics[topic][groupOf(p.stem)];
    if (topic === "การเงิน") {
      return { topic, do: base.do, dont: `ช่วง ${joinMonths(leakMonths, "และ")} ไม่ควรใช้เงินก้อนใหญ่ ค้ำประกัน หรือให้ใครยืม` };
    }
    const extra = (content.year.hit as Record<string, Record<string, string>>)[p.branch]?.[topic];
    if (!extra) return { topic, ...base };
    return { topic, do: base.do, dont: REPLACES.has(p.branch + topic) ? extra : `${base.dont} ${extra}` };
  });

  const role = content.year.role[ROLES[roleIndex(dm, YEAR_PILLAR.stem)]!];
  const level = strengthId === "very-weak" || strengthId === "weak" ? 0 : strengthId === "very-strong" ? 2 : 1;
  const stage = stageIndex(dm, YEAR_PILLAR.branch);
  const end = content.year.end as Record<string, string>;
  return {
    motto: [content.year.open[groupOf(dm)], end[hits[0]?.b ?? ""]!],
    heavy: `${events ? `${events} ` : ""}${content.year.self[groupOf(dm)]} และเงินรั่วง่ายในเดือน ${joinMonths(leakMonths, "กับ")}`,
    force: {
      title: role.title,
      effect: role.effect[level]!,
      do: content.year.stageDo[stage]!,
      dont: content.year.stageDont[stage]!,
    },
    advice,
  };
}

// ── ไหว้ประจำปี ─────────────────────────────────────────────────────────────
type Gender = "male" | "female";
type WorshipText = { title: string; text: string };
export type PlannerWorship = WorshipText & { row: number; places: string };
type WorshipRow = { places: string } & (WorshipText | Record<Gender, WorshipText>);

const TEMPLE = "วัดเล่งเน่ยยี่ 1–2";
const SUN = `เทพสุริยัน (${TEMPLE}, วัดทิพย์วารี)`;
const MOON = `เทพจันทรา (${TEMPLE}, วัดทิพย์วารี)`;
const TAISUI = `เทพไท้ส่วยเอี๊ยะ (${TEMPLE}, วัดธรรมกตัญญู)`;
const KUANYIN = "เจ้าแม่กวนอิม (มูลนิธิเทียนฟ้า, ศาลเจ้าฮากกากวนอิมเนี้ย, ศาลไต่ฮงกง)";
const WEALTH = "ไฉ่ซิ้งเอี๊ย (ศาลเจ้าหลีตี้เมี้ยว)";
const RAMA5 = "พระปิยะมหาราช (ลานพระบรมรูปทรงม้า)";
const KUANU = "เจ้าพ่อกวนอู (ศาลเจ้าพ่อกวนอู คลองสาน)";
const TIGER = "ศาลเจ้าพ่อเสือ (เสาชิงช้า)";
const TUBTIM = "เจ้าแม่ทับทิม สะพานซังฮี้";
const BANGPHLI = "หลวงพ่อโต วัดบางพลี";
const EMERALD = "พระแก้วมรกต";

/** 12 แถวของวิชาไหว้ประจำปี — ใช้ถ้อยคำฉบับลูกค้า (นุ่มกว่าคำทำนายดิบในเล่ม) */
const WORSHIP: readonly WorshipRow[] = [
  { title: "ไหว้กันเรื่องติดขัด", text: "งานที่เริ่มใหม่อาจมีเรื่องให้แก้ระหว่างทาง งานมงคลควรเผื่อเวลาและแผนสำรองไว้", places: `${TAISUI}, ${EMERALD}, พระพุทธชินราช, ${BANGPHLI}, ศาลหลักเมืองประจำจังหวัด` },
  { male: { title: "ไหว้เปิดทางเรื่องดี", text: "มีชื่อเสียง มียศ ลาภผลเงินทอง เจริญรุ่งเรือง เดินทางไกลได้ลาภ" }, female: { title: "ไหว้กันเรื่องปากเสียง", text: "ระวังคำพูดที่ทำให้เข้าใจผิดกัน เรื่องของคนอื่นปล่อยให้เจ้าตัวจัดการจะดีกว่า" }, places: `ทีกง (เสาฟ้าดิน ทุกศาลเจ้า), ${BANGPHLI}, ${SUN}` },
  { title: "ไหว้กันเรื่องไม่คาดคิด", text: "ดูแลสุขภาพและกันเงินสำรองไว้ ปีนี้เลี่ยงการเยี่ยมคนไข้และงานศพ", places: `พระเจ้าตากสิน (วัดหงส์รัตนาราม), ${RAMA5}, ${KUANU}` },
  { female: { title: "ไหว้เปิดทางชื่อเสียงและเงินทอง", text: "มีเกียรติ มีชื่อเสียง ลาภผลเงินทองดี" }, male: { title: "ไหว้กันดราม่าและเรื่องบานปลาย", text: "ระวังปากเสียงและเรื่องเล็กที่กลายเป็นเรื่องใหญ่ อาจมีคนไม่หวังดีที่เราไม่ทันสังเกต" }, places: `${MOON}, ${TUBTIM}, ${KUANYIN}` },
  { title: "ไหว้กันเรื่องเอกสารและคดีความ", text: "อ่านสัญญาให้ครบก่อนเซ็น ชะลอการลงทุนก้อนใหญ่ และดูแลใจลูกน้องให้มากขึ้น", places: `${TAISUI}, ${TIGER}, ${EMERALD}, ${BANGPHLI}` },
  { female: { title: "ไหว้เปิดทางผู้อุปถัมภ์", text: "มีผู้ใหญ่หรือคนมีกำลังคอยช่วยเหลือสนับสนุน" }, male: { title: "ไหว้กันเรื่องเงินรั่ว", text: "ชะลอการลงทุนและร่วมหุ้น ดูแลความปลอดภัยของบ้าน ปีนี้เลี่ยงการเยี่ยมคนไข้และงานศพ" }, places: `${SUN}, ${WEALTH}, ${TUBTIM}, ${KUANYIN}` },
  { title: "ไหว้กันเรื่องในบ้าน", text: "ดูแลใจคนในบ้านให้มาก ถ้าเลื่อนได้ ให้เลื่อนงานแต่งและการซ่อมบ้านออกไปก่อน และเลี่ยงการเยี่ยมคนไข้", places: `${TAISUI}, ${WEALTH}, ${RAMA5}` },
  { title: "ไหว้เปิดทางงานสำเร็จ", text: "มีเรื่องมงคล งานสำเร็จและโดดเด่น ยิ่งมีทีมหรือสมาชิกใหม่ยิ่งดี เดินทางไกลได้ลาภ", places: `เทพจี๋มุ้ย (${TEMPLE}), เทพมังกร (วัดทิพย์วารี), ${MOON}, พระประทานพร (พระปฐมเจดีย์)` },
  { title: "ไหว้กันอุบัติเหตุและการทะเลาะ", text: "ขับรถให้ช้าลง ใจเย็นเวลาเห็นต่าง และดูแลคนในทีม งานมงคลในบ้านช่วยให้ปีนี้ดีขึ้น", places: `${KUANYIN}, ${TIGER}, เจ้าพ่อเห้งเจีย (วัดไตรมิตร, วัดเล่งเน่ยยี่ 1, ศาลเจ้าฉีเทียนไต่เสี่ยฮุกโจ้ว กำแพงแสน), ${KUANU}` },
  { title: "ไหว้เปิดทางเรื่องสมหวัง", text: "กิจการราบรื่น ตำแหน่งงานก้าวหน้า ลาภผลเงินทองงอกงาม", places: `${SUN}, ${MOON}, ${WEALTH}` },
  { title: "ไหว้กันเรื่องกะทันหัน", text: "ระวังการเดินทางและสุขภาพ เลี่ยงให้ยืมเงินหรือค้ำประกัน เพราะได้คืนยาก และเลี่ยงดูสุริยคราสหรือจันทรคราส", places: `สี่ไต่เทียนอ๊วก (${TEMPLE}, วัดโพธิ์แมน, วัดทิพย์วารี), ${TAISUI}, ${KUANYIN}` },
  { title: "ไหว้กันเรื่องสะดุดของตัวเอง", text: "ดูแลสุขภาพ ใจ และเงินให้ดี ปีนี้เลี่ยงการเยี่ยมคนไข้ งานศพและอาหารในงานศพ และยังไม่ควรเปลี่ยนงาน", places: `ฮั้วท้อเซียงซือ (วัดเล่งเน่ยยี่ 1), ${WEALTH}, พระพุทธบาทสระบุรี, หลวงพ่อโสธร ฉะเชิงเทรา` },
];
export const WORSHIP_WINDOW = "4–18 กุมภาพันธ์ 2570";

/** สามแถวที่ต้องไหว้ (ตัดซ้ำ): ปีเกิดในช่องปีจร · ปีจรในช่องปีเกิด · ลัคนาของแถวข้อสองในช่องปีจร */
export function plannerWorship(yearBranch: string, ascendantBranch: string, gender: Gender): PlannerWorship[] {
  const flow = at(YEAR_PILLAR.branch);
  const birth = at(yearBranch);
  const second = mod12(flow - birth);
  const rows = [mod12(birth - flow), second, mod12(at(ascendantBranch) - second - flow)];
  return [...new Set(rows)].map((r) => {
    const w = WORSHIP[r]!;
    const { title, text } = "title" in w ? w : w[gender];
    return { row: r + 1, title, text, places: w.places };
  });
}
