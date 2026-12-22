// /api/ops/planner/book — สั่งสร้างเล่ม MU MY PLAN จากหลังบ้าน (เล่มเดียวกับที่ลูกค้าหน้าบ้านได้ 448 หน้า)
// เข้าคิวไว้ แล้วเครื่องสร้างเล่ม (planner-canva/worker.js) มาหยิบไปทำผ่าน /api/v2/planner/worker
//   GET            → { books, workerConfigured }   20 เล่มล่าสุด
//   POST {form}    → { id }
//   GET ?download= → { url }                       ลิงก์ PDF อายุ 5 นาที
// secret-gated header x-ops-secret === OPS_ADMIN_SECRET (fail-closed) เหมือน /api/ops/planner
import { OpsBookSchema } from "@/lib/planner/ops-book-form";
import { enqueueBook, recentBooks, signBookDownload } from "@/lib/planner/ops-book-queue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** เปิดหลังบ้านบนเครื่องตัวเอง (next dev + เรียกจาก localhost) ไม่ต้องล็อกอิน — บนเซิร์ฟเวอร์จริงยังต้องมีรหัส */
const isLocalDev = (req: Request) => process.env.NODE_ENV !== "production" && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.get("host") ?? "");
const authed = (req: Request) => {
  if (isLocalDev(req)) return true;
  const secret = process.env.OPS_ADMIN_SECRET;
  return Boolean(secret) && req.headers.get("x-ops-secret") === secret;
};

export async function GET(req: Request) {
  if (!authed(req)) return Response.json({ error: "Unauthorized." }, { status: 401 });
  const id = new URL(req.url).searchParams.get("download");
  if (id === null) return Response.json({ books: await recentBooks(), workerConfigured: Boolean(process.env.PLANNER_WORKER_SECRET) });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "bad id" }, { status: 400 });
  const url = await signBookDownload(id);
  return url ? Response.json({ url }) : Response.json({ error: "เล่มนี้ยังไม่เสร็จ" }, { status: 404 });
}

export async function POST(req: Request) {
  if (!authed(req)) return Response.json({ error: "Unauthorized." }, { status: 401 });
  const parsed = OpsBookSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "ข้อมูลไม่ครบหรือรูปแบบไม่ถูกต้อง" }, { status: 400 });
  return Response.json({ id: await enqueueBook(parsed.data) });
}
