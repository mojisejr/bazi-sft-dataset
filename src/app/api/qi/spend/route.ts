import { z, ZodError } from "zod";

import { levelOfXp } from "@/lib/bazi/manifest/ledger";
import { spendQi, QiError } from "@/lib/bazi/qi/engine";
import { requireMumateClient } from "@/lib/mumate-client";

export const runtime = "nodejs";

/**
 * /api/qi/spend — ใช้แต้มแลกสิทธิ์ (spend/redeem).
 *   POST { anonId, code, ref?, once? } → หัก Qi + มอบสิทธิ์จริง; แต้มไม่พอ → 409; grant ล้ม → refund + 500
 *   once + ref: ถ้าเคยหักด้วย code+ref นี้แล้ว (ไม่ถูกคืน) → ตอบผลเดิม repeated:true ไม่หักซ้ำ (slice 31)
 */

const PostSchema = z.object({
  anonId: z.string().trim().min(1).max(128),
  code: z.string().trim().min(1).max(64),
  ref: z.string().trim().max(200).optional(),
  /** charge this code and ref at most once (friend reading, home v3 slice 31); needs a ref */
  once: z.boolean().optional(),
});

export async function POST(request: Request) {
  const denied = requireMumateClient(request);
  if (denied) return denied;
  try {
    const body = PostSchema.parse(await request.json());
    const result = await spendQi(body.anonId, body.code, body.ref ?? null, { once: body.once === true });
    return Response.json(
      {
        anonId: body.anonId,
        code: result.code,
        spentQi: result.qi,
        grant: result.grant,
        ...(result.repeated ? { repeated: true } : {}),
        ...result.balance,
        ...levelOfXp(result.balance.xp),
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof ZodError) {
      return Response.json({ error: "Invalid qi spend payload.", details: error.issues }, { status: 400 });
    }
    if (error instanceof QiError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    const message = error instanceof Error ? error.message : "Unknown qi spend error.";
    return Response.json({ error: message }, { status: 500 });
  }
}
