/**
 * บทที่ 1 ข้อดิถีถ่ายเท — เสาวัน × เสาปี/เดือน/ยาม (3,600 คู่ของซินแส)
 * ไฟล์ข้อความย่อเป็น วลี → ย่อหน้า → ตาราง เพื่อไม่ให้หนัก ประกอบกลับแล้วเหมือนต้นฉบับทุกตัวอักษร
 */
import type { YlcChart } from "@/lib/bazi/ylc/chart";
import raw from "@/lib/bazi/ylc/content/ylc-transfer.json";
import { BRANCHES, DAY, HOUR, MONTH, paragraphs, STEMS, YEAR } from "@/lib/bazi/ylc/relations";

type Cell = [year: number[], month: number[], hour: number[], extra?: 1];
const data = raw as unknown as { parts: string[]; paragraphs: number[][]; rows: Cell[][]; extra: Record<string, string> };

/** ลำดับ 0–59 ของเสา (-1 = จับคู่ไม่ได้) */
export function jiaziIndex(stem: string, branch: string): number {
  const [s, b] = [STEMS.indexOf(stem), BRANCHES.indexOf(branch)];
  if (s < 0 || b < 0 || s % 2 !== b % 2) return -1;
  return (36 * s + 25 * b) % 60;
}

const paragraph = (i: number): string => data.paragraphs[i]!.map((p) => data.parts[p]).join(" ");

const HEADINGS = [
  [YEAR, 0, "กับสังคมภายนอกและผู้ใหญ่"],
  [MONTH, 1, "ในครอบครัวและที่ทำงาน"],
  [HOUR, 2, "ในความคิดและเป้าหมายของคุณ"],
] as const;

export function transferText(chart: YlcChart): string {
  const day = jiaziIndex(chart[DAY].stem, chart[DAY].branch);
  if (day < 0) return "";
  const shown = new Set<number>();
  let extra = false;
  const parts = HEADINGS.map(([col, slot, heading]) => {
    const cell = data.rows[day]![jiaziIndex(chart[col].stem, chart[col].branch)];
    if (!cell) return "";
    extra ||= cell[3] === 1;
    // ย่อหน้าที่เหมือนกันระหว่างเสา แสดงครั้งเดียว
    const fresh = cell[slot].filter((i) => !shown.has(i));
    fresh.forEach((i) => shown.add(i));
    return fresh.length ? `**${heading}**\n${fresh.map(paragraph).join("\n\n")}` : "";
  });
  return paragraphs([...parts, extra && `**กับคู่ครองและคนใกล้ตัว**\n${data.extra[chart[DAY].stem + chart[DAY].branch]}`]);
}
