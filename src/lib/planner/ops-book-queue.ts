// คิวสร้างเล่มจากหลังบ้าน. SERVER ONLY.
// เซิร์ฟเวอร์ไม่มี Chrome จึงไม่ได้พิมพ์เล่มเอง: เครื่องสร้างเล่ม (planner-canva/worker.js) มาหยิบไปทำ
// ด้วยโปรโตคอลเดียวกับออเดอร์หน้าบ้าน ⇒ เล่มจากหลังบ้านกับเล่มที่ลูกค้าได้มาจากตัวสร้างตัวเดียวกัน.
import { sql, type SQL } from "drizzle-orm";

import { createDbClient } from "@/db/client";
import { createSupabaseAdmin } from "@/lib/supabase/storage";
import { BOOK_YEAR, type OpsBook, type OpsBookInput } from "./ops-book-form";

export const MAX_ATTEMPTS = 3;
/** เครื่องสร้างเล่มเงียบนานเท่านี้ = ถือว่าตาย ให้หยิบใหม่ */
export const LEASE_MINUTES = 20;
const STALL_MINUTES = 2; // worker ถามคิวทุก 15 วินาที

type Row = Record<string, unknown>;
let ready: Promise<void> | null = null;

async function run(q: SQL): Promise<Row[]> {
  const r = (await createDbClient().execute(q)) as unknown;
  return (Array.isArray(r) ? r : ((r as { rows?: unknown[] }).rows ?? [])) as Row[];
}
async function exec(q: SQL): Promise<Row[]> {
  ready ??= (async () => {
    await run(sql`CREATE TABLE IF NOT EXISTS planner_ops_book (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      theme smallint NOT NULL CHECK (theme IN (1, 2)),
      cover_name text NOT NULL, birth_date date NOT NULL, birth_time text,
      gender text NOT NULL CHECK (gender IN ('male', 'female')),
      status text NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'BUILDING', 'READY', 'FAILED')),
      attempts integer NOT NULL DEFAULT 0, claimed_at timestamptz, progress integer NOT NULL DEFAULT 0,
      last_error text, pdf_key text, ready_at timestamptz, created_at timestamptz NOT NULL DEFAULT now())`);
    await run(sql`CREATE INDEX IF NOT EXISTS planner_ops_book_created_idx ON planner_ops_book (created_at DESC)`);
  })().catch((e) => {
    ready = null; // ครั้งหน้าลองใหม่
    throw e;
  });
  await ready;
  return run(q);
}

export async function enqueueBook(f: OpsBookInput): Promise<string> {
  const [r] = await exec(sql`INSERT INTO planner_ops_book (theme, cover_name, birth_date, birth_time, gender)
    VALUES (${f.theme}, ${f.name}, ${f.birthDate}::date, ${f.birthTime || null}, ${f.gender}) RETURNING id`);
  return String(r.id);
}

export async function recentBooks(): Promise<OpsBook[]> {
  const rows = await exec(sql`SELECT id, theme, cover_name, birth_date::text AS birth_date, birth_time, status, progress, last_error,
      to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
      (status = 'NEW' AND created_at < now() - make_interval(mins => ${STALL_MINUTES})
        AND NOT EXISTS (SELECT 1 FROM planner_ops_book b WHERE b.status = 'BUILDING')) AS stalled
    FROM planner_ops_book ORDER BY planner_ops_book.created_at DESC LIMIT 20`);
  return rows.map((r) => ({
    id: String(r.id),
    theme: Number(r.theme),
    name: String(r.cover_name),
    birthDate: String(r.birth_date),
    birthTime: (r.birth_time as string | null) ?? null,
    status: r.status as OpsBook["status"],
    progress: Number(r.progress),
    error: (r.last_error as string | null) ?? null,
    createdAt: String(r.created_at),
    stalled: r.stalled === true,
  }));
}

// ── เครื่องสร้างเล่ม ──────────────────────────────────────────────
export type ClaimedBook = { id: string; attempt: number; name: string; birth: string; time: string | null; gender: string; theme: number; year: number };

export async function claimBook(): Promise<ClaimedBook | null> {
  const stale = sql`(status = 'BUILDING' AND claimed_at < now() - make_interval(mins => ${LEASE_MINUTES}))`;
  await exec(sql`UPDATE planner_ops_book SET status = 'FAILED', last_error = 'เครื่องสร้างเล่มหยุดตอบ' WHERE ${stale} AND attempts >= ${MAX_ATTEMPTS}`);
  const [r] = await exec(sql`UPDATE planner_ops_book SET status = 'BUILDING', attempts = attempts + 1, claimed_at = now(), progress = 0
    WHERE id = (SELECT id FROM planner_ops_book WHERE (status = 'NEW' OR ${stale}) AND attempts < ${MAX_ATTEMPTS}
      ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED)
    RETURNING id, attempts, cover_name, birth_date::text AS birth_date, birth_time, gender, theme`);
  if (!r) return null;
  return {
    id: String(r.id), attempt: Number(r.attempts), name: String(r.cover_name), birth: String(r.birth_date),
    time: (r.birth_time as string | null) ?? null, gender: String(r.gender), theme: Number(r.theme), year: BOOK_YEAR,
  };
}

// ทุกคำสั่งต้องถือ attempt ปัจจุบัน — เครื่องที่หลุดไปแล้วกลับมาทีหลังเขียนทับไม่ได้
const held = (id: string, attempt: number) => sql`id = ${id}::uuid AND attempts = ${attempt} AND status = 'BUILDING'`;

export async function progressBook(id: string, attempt: number, progress: number): Promise<boolean> {
  const p = Math.max(0, Math.min(99, Math.round(progress) || 0));
  return (await exec(sql`UPDATE planner_ops_book SET progress = ${p}, claimed_at = now() WHERE ${held(id, attempt)} RETURNING id`)).length > 0;
}
export async function finishBook(id: string, attempt: number): Promise<boolean> {
  return (await exec(sql`UPDATE planner_ops_book SET status = 'READY', progress = 100, pdf_key = ${pdfKey(id, attempt)}, ready_at = now(), last_error = NULL
    WHERE ${held(id, attempt)} RETURNING id`)).length > 0;
}
export async function failBook(id: string, attempt: number, error: string): Promise<"RETRY" | "FAILED" | null> {
  const next = attempt >= MAX_ATTEMPTS ? "FAILED" : "NEW";
  const r = await exec(sql`UPDATE planner_ops_book SET status = ${next}, progress = 0, last_error = ${error.slice(0, 500)} WHERE ${held(id, attempt)} RETURNING id`);
  return r.length ? (next === "FAILED" ? "FAILED" : "RETRY") : null;
}

// ── ไฟล์ PDF ─────────────────────────────────────────────────────
// 🔴 ต้องเป็น bucket PRIVATE (ในเล่มมีวันเกิดและดวง) — ใช้ถังเดียวกับออเดอร์หน้าบ้าน แยกโฟลเดอร์ ops/
const pdfKey = (id: string, attempt: number) => `ops/${BOOK_YEAR}/${id}/${attempt}.pdf`;
const bucketName = () => process.env.PLANNER_STORAGE_BUCKET?.trim() || "planner-books";

async function privateBucket() {
  const { storage } = createSupabaseAdmin();
  const name = bucketName();
  const { data } = await storage.getBucket(name);
  if (data?.public) throw new Error(`bucket ${name} เป็น public ใช้เก็บเล่มไม่ได้`);
  if (!data) {
    const { error } = await storage.createBucket(name, { public: false });
    if (error && !/exist/i.test(error.message)) throw new Error(`สร้าง bucket ${name} ไม่สำเร็จ: ${error.message}`);
  }
  return storage.from(name);
}
export async function signBookUpload(id: string, attempt: number): Promise<string> {
  const { data, error } = await (await privateBucket()).createSignedUploadUrl(pdfKey(id, attempt), { upsert: true });
  if (error || !data) throw new Error(`ขอลิงก์อัปโหลดไม่สำเร็จ: ${error?.message ?? "no data"}`);
  return data.signedUrl;
}
/** ลิงก์โหลดอายุ 5 นาที · null = ยังไม่เสร็จหรือไม่มีเล่มนี้ */
export async function signBookDownload(id: string): Promise<string | null> {
  const [r] = await exec(sql`SELECT pdf_key, cover_name FROM planner_ops_book WHERE id = ${id}::uuid AND status = 'READY'`);
  if (!r?.pdf_key) return null;
  const { data, error } = await createSupabaseAdmin().storage.from(bucketName()).createSignedUrl(String(r.pdf_key), 300);
  if (error || !data) throw new Error(`ขอลิงก์ดาวน์โหลดไม่สำเร็จ: ${error?.message ?? "no data"}`);
  // ต่อชื่อไฟล์เอง: ตัวเลือก download ของ supabase-js เข้ารหัสภาษาไทยซ้ำสองชั้น ชื่อไฟล์จึงอ่านไม่ออก
  return `${data.signedUrl}&download=${encodeURIComponent(`MU MY PLAN ${BOOK_YEAR} ${r.cover_name}.pdf`)}`;
}
