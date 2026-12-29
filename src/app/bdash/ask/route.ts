// POST /bdash/ask — ช่องถามข้อมูลธุรกิจ (CIEL mumate-bdash-ask-001 slice 1). อ่านอย่างเดียว ไม่เขียนอะไรลงฐาน.
// อยู่ใต้ /bdash/ จึงผ่านประตู bdash เหมือนหน้าอื่น — ไม่มี passkey ได้ 401 จาก src/proxy.ts ก่อนถึงที่นี่.
// log มีเวลา ชื่อเครื่องมือ จำนวน token และผลลัพธ์เท่านั้น ไม่มีคำถามและไม่มีคำตอบ.
import { doorOf } from "@/lib/backstage/gate";
import { todayBangkok } from "@/lib/bazi/manifest/dates";
import { answerQuestion, claude } from "@/lib/bdash-ask/answer";
import { askKey } from "@/lib/bdash-ask/key";
import { MAX_QUESTION, QuestionLimit } from "@/lib/bdash-ask/limits";
import type { Turn } from "@/lib/bdash-ask/prompt";
import { parseRange } from "@/lib/bdash/range";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
const json = (body: object, status = 200) => Response.json(body, { status, headers: PRIVATE });

const MAX_BODY = 20_000;
const MAX_TURNS = 3;
const MAX_PAST_ANSWER = 1_500;
const limit = new QuestionLimit();

export async function POST(request: Request): Promise<Response> {
  const key = askKey();
  if (!key || (!doorOf(request.headers) && process.env.NODE_ENV === "production")) return json({ error: "ไม่พบหน้านี้" }, 404);
  if (!sameOrigin(request)) return json({ error: "ถามได้จากหน้า bdash เท่านั้น" }, 403);

  const body = await bodyOf(request);
  if (!body) return json({ error: "อ่านคำถามไม่ออก ลองใหม่อีกครั้ง" }, 400);
  if (body.question.length > MAX_QUESTION) return json({ error: `คำถามยาวเกิน ${MAX_QUESTION} ตัวอักษร` }, 400);
  const full = limit.take();
  if (full) return json({ error: full }, 429);

  const today = todayBangkok();
  const { text, sources, stats } = await answerQuestion({ ...body, range: parseRange({ from: body.from, to: body.to }, today), today, send: claude(key) });
  console.log(JSON.stringify({ event: "bdash_ask", ...stats }));
  if (text === null) return json({ error: stats.outcome === "timeout" ? "ใช้เวลานานเกินไป ลองถามให้แคบลงหรือเลือกช่วงที่สั้นลง" : "ตอบไม่ได้ในตอนนี้ ลองถามอีกแบบ" }, stats.outcome === "timeout" ? 504 : 502);
  return json({ answer: text, sources });
}

/** เบราว์เซอร์ใส่หัวเหล่านี้เอง หน้าเว็บอื่นปลอมไม่ได้ */
function sameOrigin(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  try {
    return origin !== null && new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

type Body = { question: string; turns: Turn[]; from?: string; to?: string };

async function bodyOf(request: Request): Promise<Body | null> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  const raw = await request.text();
  if (raw.length > MAX_BODY) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== "object" || data === null) return null;
  const { question, turns, from, to } = data as Record<string, unknown>;
  if (typeof question !== "string" || !question.trim()) return null;
  const day = (v: unknown) => (typeof v === "string" ? v : undefined);
  return { question: question.trim(), turns: turnsOf(turns), from: day(from), to: day(to) };
}

function turnsOf(value: unknown): Turn[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((t): t is Turn => typeof t?.question === "string" && typeof t?.answer === "string")
    .slice(-MAX_TURNS)
    .map((t) => ({ question: t.question.slice(0, MAX_QUESTION), answer: t.answer.slice(0, MAX_PAST_ANSWER) }));
}
