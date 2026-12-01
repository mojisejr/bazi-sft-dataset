/**
 * mumate-home-v3 slice 9 — today's เซียมซี draws per stick (FOMO 15).
 *
 * Pins: the route answers only the MuMate FE server and refuses before touching the database; the counts are
 * keyed by stick number with their total; a database failure answers 503, never a made-up count.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const db = vi.hoisted(() => ({ calls: [] as string[], rows: [] as Array<{ card_no: number; n: number }>, fail: false }));

vi.mock("@/db/client", () => ({
  createDbClient: () => ({
    execute: async (q: unknown) => {
      const text = JSON.stringify(q);
      db.calls.push(text);
      if (db.fail) throw new Error("db down");
      if (text.includes("to_char")) return [{ day: "2026-12-01" }];
      if (text.includes("GROUP BY card_no")) return db.rows;
      return [];
    },
  }),
}));

import { GET } from "@/app/api/immortal-cards/siamsi/today/route";

const SECRET = "s".repeat(43);
const req = (h: Record<string, string> = {}) => new Request("http://bazi:3000/api/immortal-cards/siamsi/today", { headers: h });

beforeEach(() => {
  vi.stubEnv("BAZI_CLIENT_ID_SECRET", SECRET);
  vi.stubEnv("NODE_ENV", "production");
  db.calls = [];
  db.rows = [];
  db.fail = false;
});
afterEach(() => vi.unstubAllEnvs());

describe("GET /api/immortal-cards/siamsi/today", () => {
  test("without the FE secret → 403 and no database work", async () => {
    const res = await GET(req());
    expect(res.status).toBe(403);
    expect(db.calls).toHaveLength(0);
  });

  test("counts per stick with their total, for today's Thai day", async () => {
    db.rows = [{ card_no: 6, n: 3 }, { card_no: 13, n: 1 }, { card_no: 21, n: 46 }];
    const res = await GET(req({ "x-mumate-client-secret": SECRET }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ day: "2026-12-01", total: 50, counts: { "6": 3, "13": 1, "21": 46 } });
    const grouped = db.calls.find((c) => c.includes("GROUP BY card_no")) ?? "";
    expect(grouped).toContain("Asia/Bangkok");
    expect(grouped).toContain("siamsi_history");
  });

  test("a database failure answers 503, never a count", async () => {
    db.fail = true;
    const res = await GET(req({ "x-mumate-client-secret": SECRET }));
    expect(res.status).toBe(503);
  });
});
