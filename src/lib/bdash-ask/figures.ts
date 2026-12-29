// ช่องถามข้อมูลบน bdash (CIEL mumate-bdash-ask-001) — ตัวเลขที่เครื่องมืออ่านส่งให้ Claude.
// ทุกช่องต้องเติมทีละชื่อผ่าน add() ฟิลด์ใหม่ที่ loader เพิ่มทีหลังจึงไม่หลุดออกไปเอง.
export type Figure = {
  label: string;
  value: number | string | null;
  unit?: string;
  /** ข้อมูลเริ่มบันทึกหลังวันแรกของช่วง — ห้ามใช้เทียบ */
  partial?: boolean;
};

/** ผลของเครื่องมือหนึ่งครั้ง · ref = ชื่อที่ Claude ใช้อ้างตัวเลข เช่น r1 */
export type Reading = { ref: string; tool: string; from: string; to: string; figures: Record<string, Figure>; notes: string[]; page?: string; /** ช่วงนี้รวมวันนี้ที่ยังไม่จบ */ open?: boolean };

export const slug = (s: string): string => s.replace(/[^\p{L}\p{M}\p{N}]+/gu, "_");

export class Sheet {
  figures: Record<string, Figure> = {};
  notes: string[] = [];
  add(key: string, label: string, value: Figure["value"], unit?: string): this {
    this.figures[key] = { label, value, unit };
    return this;
  }
  note(text: string): this {
    this.notes.push(text);
    return this;
  }
}

const number = (v: number, unit = ""): string => {
  const small = Math.abs(v) < 10 || (/\/วัน/.test(unit) && Math.abs(v) < 100);
  const digits = unit === "%" ? 1 : small && v % 1 ? 1 : 0;
  const text = v.toLocaleString("en-US", { maximumFractionDigits: digits });
  return unit === "%" ? `${text}%` : unit ? `${text} ${unit}` : text;
};

export const show = (v: Figure["value"], unit = ""): string => (v === null ? "ไม่มีข้อมูล" : typeof v === "string" ? v : number(v, unit));
