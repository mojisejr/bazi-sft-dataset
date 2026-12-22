// ฟอร์มสั่งเล่มจากหลังบ้าน — กติกาเดียวกับหน้าสั่งซื้อ (mootech-fe lib/planner/order-rules.ts). ใช้ได้ทั้ง client/server
import { z } from "zod";

export const BOOK_YEAR = 2027; // แบบเล่ม Canva เป็นของปีนี้ปีเดียว
export const COVER_NAME_MAX = 22;
export const BOOK_THEMES = [
  { id: 1, name: "ธีม 1", detail: "ท้องฟ้าพาสเทล ม่วง ฟ้า ชมพู", cover: "/planner/cover-1.webp" },
  { id: 2, name: "ธีม 2", detail: "กระดาษขาวครีม เนินเขาสีชมพูส้ม", cover: "/planner/cover-2.webp" },
] as const;

function realDate(s: string): boolean {
  const d = new Date(`${s}T00:00:00Z`);
  // 2026-02-30 → JS เลื่อนเป็นมีนาคม จึงต้องเทียบกลับ
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s && s >= "1920-01-01" && d.getTime() <= Date.now();
}

export const OpsBookSchema = z.object({
  theme: z.union([z.literal(1), z.literal(2)]),
  name: z
    .string()
    .transform((s) => s.replace(/\s+/g, " ").trim())
    .refine((s) => s.length > 0 && Array.from(s).length <= COVER_NAME_MAX),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(realDate),
  /** ว่าง = ไม่ทราบเวลาเกิด */
  birthTime: z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d)?$/),
  gender: z.enum(["male", "female"]),
});
export type OpsBookInput = z.infer<typeof OpsBookSchema>;

export type OpsBook = {
  id: string;
  theme: number;
  name: string;
  birthDate: string;
  birthTime: string | null;
  status: "NEW" | "BUILDING" | "READY" | "FAILED";
  progress: number;
  error: string | null;
  createdAt: string;
  /** รอในคิวนานผิดปกติโดยไม่มีเล่มอื่นกำลังทำ = เครื่องสร้างเล่มน่าจะไม่ได้เปิด */
  stalled: boolean;
};
