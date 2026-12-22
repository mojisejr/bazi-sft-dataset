// POST /api/v2/planner/worker — เครื่องสร้างเล่ม (planner-canva/worker.js) มาหยิบเล่มที่สั่งจาก /ops/planner
// path และโปรโตคอลเดียวกับ mootech-fe pages/api/v2/planner/worker.ts ⇒ worker ตัวเดียวถามได้ทั้งสองเว็บ
//   claim → { job } | { job: null } · progress → { ok } · done → { ok } · fail → { ok, next }
// 🔴 ประตูเดียวคือ PLANNER_WORKER_SECRET — ไม่ตั้งค่า = ปิด
import { timingSafeEqual } from "node:crypto";

import { claimBook, failBook, finishBook, progressBook, signBookUpload } from "@/lib/planner/ops-book-queue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export async function POST(req: Request) {
  const secret = process.env.PLANNER_WORKER_SECRET;
  if (!secret) return Response.json({ error: "PLANNER_WORKER_SECRET is not configured" }, { status: 503 });
  if (!same(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) return Response.json({ error: "unauthorized" }, { status: 401 });

  const b = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  if (b.action === "claim") {
    const job = await claimBook();
    if (!job) return Response.json({ job: null });
    try {
      return Response.json({ job: { ...job, uploadUrl: await signBookUpload(job.id, job.attempt) } });
    } catch (e) {
      // ขอ URL ไม่ได้ = ยังไม่ได้เริ่มทำ → คืนคิวทันที
      await failBook(job.id, job.attempt, e instanceof Error ? e.message : String(e));
      throw e;
    }
  }
  const id = typeof b.id === "string" ? b.id : "";
  const attempt = Number(b.attempt);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !Number.isInteger(attempt)) return Response.json({ error: "id and attempt are required" }, { status: 400 });
  if (b.action === "progress") return Response.json({ ok: await progressBook(id, attempt, Number(b.progress)) });
  if (b.action === "done") {
    const ok = await finishBook(id, attempt);
    return ok ? Response.json({ ok }) : Response.json({ error: "this attempt no longer holds the book" }, { status: 409 });
  }
  if (b.action === "fail") {
    const next = await failBook(id, attempt, typeof b.error === "string" ? b.error : "unknown");
    return Response.json({ ok: next !== null, next }, { status: next ? 200 : 409 });
  }
  return Response.json({ error: "unknown action" }, { status: 400 });
}
