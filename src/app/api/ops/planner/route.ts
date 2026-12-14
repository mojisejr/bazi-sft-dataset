// POST /api/ops/planner — แอดมินกรอกข้อมูลลูกค้า → ข้อมูลแพลนเนอร์ tailor made ทั้งเล่ม (หน้า /ops/planner เรนเดอร์ + พิมพ์ PDF)
// secret-gated header x-ops-secret === OPS_ADMIN_SECRET (fail-closed) เหมือน /api/ops/analytics
import { z } from "zod";

import { buildPlanner } from "@/lib/planner/build-planner";

export const runtime = "nodejs";
export const maxDuration = 60;

const Schema = z.object({
  name: z.string().trim().min(1).max(60),
  birthDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  birthTime: z
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/)
    .optional()
    .or(z.literal("")),
  gender: z.enum(["male", "female", "unspecified"]).default("unspecified"),
  year: z.number().int().min(2025).max(2035).default(2027),
  useAi: z.boolean().default(true),
});

export async function POST(req: Request) {
  const secret = process.env.OPS_ADMIN_SECRET;
  // เปิดหลังบ้านบนเครื่องตัวเอง (next dev + เรียกจาก localhost) ไม่ต้องล็อกอิน — บนเซิร์ฟเวอร์จริงยังต้องใช้ secret เหมือนเดิม
  const localDev = process.env.NODE_ENV !== "production" && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.get("host") ?? "");
  if (!localDev && (!secret || req.headers.get("x-ops-secret") !== secret)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }
  const parsed = Schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "ข้อมูลไม่ครบหรือรูปแบบไม่ถูกต้อง" }, { status: 400 });
  try {
    const data = await buildPlanner({ ...parsed.data, birthTime: parsed.data.birthTime || undefined });
    return Response.json(data);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "planner error" }, { status: 500 });
  }
}
