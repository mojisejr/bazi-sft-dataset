// GET — today's เซียมซีโป๊ยเซียน draws per stick, Thai day (mumate-home-v3 slice 9, the design's FOMO 15:
// "ใบนี้ออกแค่ N% ของคนที่เสี่ยงวันนี้"). Aggregate counts only, no member data; still answers only the MuMate FE
// server, like the other routes it calls. The FE decides whether a share is rare enough to show.
import { todayDrawCounts } from "@/lib/bazi/immortal-cards/history";
import { requireMumateClient } from "@/lib/mumate-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = requireMumateClient(req);
  if (denied) return denied;
  try {
    return Response.json(await todayDrawCounts());
  } catch {
    return Response.json({ error: { message: "counts unavailable" } }, { status: 503 });
  }
}
