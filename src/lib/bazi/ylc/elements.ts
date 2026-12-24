/**
 * บทที่ 1 ข้อ 8 — ธาตุทั้ง 5 ในดวง แข็งแรงหรืออ่อนแอ (ใช้ 8 ตัวอักษร ไม่นับราศีแฝง) + ด้านมืดของธาตุดิถี
 * กฎและดวงทดสอบ 14 ดวงมาจากซินแสนุ้ย (Your Life Code 2026-12-21)
 */
import { elementIndex, isMotherFlooded, isPhua, stageOf, type YlcChart } from "@/lib/bazi/ylc/chart";

/** ราศีบนที่นั่งเชี่ยงแซเหล่านี้บนราศีล่างของเสาตัวเอง = ไม่มีแรง (แป่ยังมีแรง) */
const NO_POWER_STAGES = new Set(["ซวย", "ซี่", "หมอ", "เจ๊าะ", "ทอ", "เอี๊ยง"]);

/** active = มีแรง (ใช้ดูตัวช่วยข้างตัว) · weighs = ถูกนับเวลาชั่งน้ำหนัก (ดูเฉพาะเชี่ยงแซที่นั่ง เสาผั่วยังนับ) */
type Cell = { el: number; row: 0 | 1; col: number; active: boolean; weighs: boolean };

function board(chart: YlcChart) {
  // row 0 = ราศีบน, row 1 = ราศีล่าง · col = เสา
  const cells = chart.flatMap((p, col): Cell[] => {
    const stemEl = elementIndex(p.stem);
    const branchEl = elementIndex(p.branch);
    const weighs = !NO_POWER_STAGES.has(stageOf(p.stem, p.branch));
    const active = weighs && !isPhua(p) && (branchEl + 2) % 5 !== stemEl;
    return [
      { el: stemEl, row: 0, col, active, weighs },
      { el: branchEl, row: 1, col, active: true, weighs: true },
    ];
  });
  const count = (el: number, counts: (c: Cell) => boolean = () => true): number =>
    cells.filter((c) => c.el === el && counts(c)).length;

  /** มีตัวที่มีแรง และมีคู่ธาตุ/ธาตุแม่ช่วยอยู่ข้างตัว (เสาเดียวกัน หรือแถวเดียวกันเสาติดกัน) */
  const backed = (el: number, steady: (helper: Cell) => boolean = () => true): boolean =>
    cells.some(
      (c) =>
        c.el === el &&
        c.active &&
        cells.some(
          (n) =>
            n !== c &&
            (n.el === el || n.el === (el + 4) % 5) &&
            ((n.col === c.col && n.row !== c.row) || (n.row === c.row && Math.abs(n.col - c.col) === 1)) &&
            steady(n),
        ),
    );
  /** ชั่งน้ำหนัก: ตัวเอง + ธาตุแม่ เทียบกับอีก 3 ธาตุ */
  const outweighs = (el: number): boolean => {
    const weighs = (c: Cell) => c.weighs;
    const help = count(el) + count((el + 4) % 5, weighs);
    const press = [1, 2, 3].reduce((sum, step) => sum + count((el + step) % 5, weighs), 0);
    return help >= press;
  };
  return { count, backed, outweighs, present: (el: number) => backed(el) || outweighs(el) };
}

/** แข็งแรง/อ่อนแอ เรียง ไม้ ไฟ ดิน ทอง น้ำ */
export function judgeElements(chart: YlcChart): boolean[] {
  const { count, present } = board(chart);
  return [0, 1, 2, 3, 4].map((el) => {
    if (count(el) > 0) return present(el);
    // ธาตุที่ไม่มีในดวง: แข็งตามธาตุแม่ เมื่อธาตุแม่แข็งแรงและมีตัวที่มีแรงตั้งแต่ 2 ตัว
    const mother = (el + 4) % 5;
    return count(mother, (c) => c.active) >= 2 && present(mother);
  });
}

const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";

/**
 * บทที่ 3 — ธาตุโชคลาภของดิถีแข็งแรงไหม: เหมือนข้อ 8 แต่ตัวที่มาช่วยต้องมั่นคง
 * (ไม่อยู่ในเสาผั่ว และถ้าเป็นราศีล่างต้องไม่ถูกชง/เฮ้งจากเสาติดกัน)
 */
export function isWealthStrong(chart: YlcChart): boolean {
  const { count, backed, outweighs } = board(chart);
  const el = (elementIndex(chart[1].stem) + 2) % 5;
  if (count(el) === 0) return judgeElements(chart)[(el + 4) % 5]!;

  const shaken = (col: number): boolean =>
    [chart[col - 1], chart[col + 1]].some((p) => {
      if (!p) return false;
      const branch = chart[col]!.branch;
      const gap = (BRANCHES.indexOf(p.branch) - BRANCHES.indexOf(branch) + 12) % 12;
      return gap === 6 || gap === 3 || gap === 9 || (gap === 0 && "辰午酉亥".includes(branch));
    });
  const steady = (n: Cell): boolean => !isPhua(chart[n.col]!) && !(n.row === 1 && shaken(n.col));
  return backed(el, steady) || outweighs(el);
}

/** คีย์เรื่องเล่าธาตุ เช่น "壬|SSWWS" — ธาตุดิถีเป็น H (แข็งเกินไป) / L (อ่อนเกินไป) เมื่อมีด้านมืด */
export function elementStoryKey(chart: YlcChart, strengthId: string): string {
  const dm = chart[1].stem;
  const letters: string[] = judgeElements(chart).map((strong) => (strong ? "S" : "W"));
  if (isMotherFlooded(chart) || strengthId === "very-weak") letters[elementIndex(dm)] = "L";
  else if (strengthId === "very-strong") letters[elementIndex(dm)] = "H";
  return `${dm}|${letters.join("")}`;
}
