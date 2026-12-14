// /api/ops/planner/book — สั่งสร้างเล่ม MU MY PLAN แบบ Canva (448 หน้า ~25 นาที) เป็นงานเบื้องหลัง "บนเครื่องนี้เท่านั้น"
// งานจริงอยู่ที่ planner-canva/book.js (ต้องมี Chrome + โฟลเดอร์ planner-canva) จึงใช้ไม่ได้บนเซิร์ฟเวอร์จริง:
// ปิดเมื่อ NODE_ENV=production หรือหาโฟลเดอร์ไม่เจอ (PLANNER_CANVA_DIR, ค่าเริ่มต้น ../planner-canva)
//   GET            → { available }
//   POST {form}    → { id }            เริ่มงาน (แยกโปรเซส อยู่ต่อแม้ dev server รีสตาร์ต)
//   GET ?id=       → status.json       ความคืบหน้า
//   GET ?id=&pdf=1 → ไฟล์ PDF
// secret-gated header x-ops-secret === OPS_ADMIN_SECRET (fail-closed) เหมือน /api/ops/planner
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DIR = process.env.PLANNER_CANVA_DIR || path.resolve(/* turbopackIgnore: true */ process.cwd(), "../planner-canva");
const available = () => process.env.NODE_ENV !== "production" && existsSync(path.join(DIR, "book.js"));

const Schema = z.object({
  name: z.string().trim().min(1).max(60),
  birthDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/),
  birthTime: z.string().trim().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
  gender: z.enum(["male", "female", "unspecified"]).default("unspecified"),
  year: z.number().int().min(2025).max(2035).default(2027),
});

/** เปิดหลังบ้านบนเครื่องตัวเอง (next dev + เรียกจาก localhost) ไม่ต้องล็อกอิน — บนเซิร์ฟเวอร์จริงยังต้องใช้ secret เหมือนเดิม */
const isLocalDev = (req: Request) => process.env.NODE_ENV !== "production" && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.get("host") ?? "");
const authed = (req: Request) => {
  if (isLocalDev(req)) return true;
  const secret = process.env.OPS_ADMIN_SECRET;
  return Boolean(secret) && req.headers.get("x-ops-secret") === secret;
};
const readStatus = (id: string) => {
  try {
    return JSON.parse(readFileSync(path.join(DIR, "out", "jobs", id, "status.json"), "utf8")) as Record<string, unknown>;
  } catch {
    return null;
  }
};

export async function GET(req: Request) {
  if (!authed(req)) return Response.json({ error: "Unauthorized." }, { status: 401 });
  if (!available()) return Response.json({ available: false });
  const q = new URL(req.url).searchParams;
  const id = q.get("id");
  if (!id) return Response.json({ available: true });
  if (!/^[\w-]+$/.test(id)) return Response.json({ error: "bad id" }, { status: 400 });
  const jobDir = path.join(DIR, "out", "jobs", id);
  if (q.has("pdf")) {
    const file = path.join(jobDir, "book.pdf");
    if (!existsSync(file)) return Response.json({ error: "ยังไม่มี PDF" }, { status: 404 });
    return new Response(new Uint8Array(await readFile(file)), { headers: { "content-type": "application/pdf", "content-length": String(statSync(file).size) } });
  }
  // งานเพิ่งเริ่ม: book.js ยังไม่ทันเขียน status.json
  return Response.json(readStatus(id) ?? (existsSync(jobDir) ? { id, state: "running", stage: "start", done: 0, total: 0 } : { id, state: "failed", error: "ไม่พบงานนี้" }));
}

export async function POST(req: Request) {
  if (!authed(req)) return Response.json({ error: "Unauthorized." }, { status: 401 });
  if (!available()) return Response.json({ error: "สร้างเล่มแบบ Canva ได้เฉพาะตอนเปิดหลังบ้านบนเครื่องที่มีโฟลเดอร์ planner-canva" }, { status: 501 });
  const parsed = Schema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "ข้อมูลไม่ครบหรือรูปแบบไม่ถูกต้อง" }, { status: 400 });
  const f = parsed.data;
  const id = new Date(Date.now() + 7 * 3600e3).toISOString().replace(/[-:T]/g, "").slice(0, 14);
  const jobDir = path.join(DIR, "out", "jobs", id);
  mkdirSync(jobDir, { recursive: true });
  const log = openSync(path.join(jobDir, "spawn.log"), "a");
  const args = ["book.js", "--id", id, "--name", f.name, "--birth", f.birthDate, "--gender", f.gender, "--year", String(f.year)];
  if (f.birthTime) args.push("--time", f.birthTime);
  const env: NodeJS.ProcessEnv = { ...process.env, ENGINE_DIR: process.cwd() };
  delete env.NODE_OPTIONS; // ตัวเลือกของ dev server ไม่ควรติดไปถึงงานสร้างเล่ม
  const child = spawn(process.execPath, args, { cwd: DIR, detached: true, windowsHide: true, stdio: ["ignore", log, log], env });
  child.unref();
  return Response.json({ id });
}
