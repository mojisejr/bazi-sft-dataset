// /bdash/chat/export — ดาวน์โหลดคำถามจริงเป็น CSV (mumate-bdash-v2-001 slice 5, plan 0.5).
// อยู่ใต้ /bdash/ จึงผ่านประตู bdash (passkey ของทีมธุรกิจ) เหมือนหน้าอื่น — ไม่มี passkey ได้ 401 จาก src/proxy.ts.
// ใช้ช่วงและตัวกรองเดียวกับการ์ด "ตัวอย่างคำถามจริง" และเงื่อนไขยินยอมเดียวกัน · ไฟล์ไม่มี subject, member id หรือชื่อ.
// อ่านอย่างเดียว ไม่เขียนอะไรลงฐาน. การติดป้ายและลบยังอยู่ที่ /ops.
import { doorOf } from "@/lib/backstage/gate";
import { todayBangkok } from "@/lib/bazi/manifest/dates";
import { parseQuestionFilter, questionsCsv } from "@/lib/bdash/chat";
import { loadChatExport, RangeTooHeavyError } from "@/lib/bdash/live";
import { parseRange } from "@/lib/bdash/range";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
const text = (body: string, status: number) => new Response(body, { status, headers: { ...PRIVATE, "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(request: Request) {
  // เหมือน openBdash ของหน้า: บน production เปิดได้เฉพาะผ่านประตู
  if (!doorOf(request.headers) && process.env.NODE_ENV === "production") return text("Not found", 404);
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const range = parseRange(params, todayBangkok());
  const filter = parseQuestionFilter(params);
  try {
    const csv = questionsCsv(await loadChatExport(range, filter));
    // ไม่ log คำค้น — บอกแค่ว่ามีตัวกรองหรือไม่
    console.log(JSON.stringify({ event: "bdash_question_export", rows: csv.rows, cut: csv.cut, days: range.days, filtered: Boolean(filter.topic || filter.q) }));
    return new Response(csv.body, {
      status: 200,
      headers: {
        ...PRIVATE,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="mumate-chat-questions_${range.from}_${range.to}.csv"`,
      },
    });
  } catch (e) {
    if (e instanceof RangeTooHeavyError) return text(`ช่วง ${range.days} วันยาวเกินกว่าจะอ่านได้ทันเวลา เพื่อไม่ให้แอปของสมาชิกช้าลง ลองเลือกช่วงที่สั้นลงแล้วดาวน์โหลดใหม่`, 503);
    throw e;
  }
}
