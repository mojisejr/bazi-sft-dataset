// /bdash/chat/export (mumate-bdash-v2-001 slice 5): the route's own behaviour with the database read replaced.
// The SQL runs against Postgres in tests/bdash-chat-pg.test.ts; the passkey door is in tests/bdash-gate.test.ts.
import { afterEach, describe, expect, it, vi } from "vitest";

import { BACKSTAGE_HEADER } from "@/lib/backstage/gate";

const load = vi.fn();
vi.mock("@/lib/bdash/live", async (original) => ({ ...(await original<typeof import("@/lib/bdash/live")>()), loadChatExport: load }));

const { GET } = await import("@/app/bdash/chat/export/route");
const { RangeTooHeavyError } = await import("@/lib/bdash/live");

const get = (query: string, stamped = true) =>
  GET(new Request(`https://bdash.staging.mumate.co/bdash/chat/export?${query}`, { headers: stamped ? { [BACKSTAGE_HEADER]: "bdash" } : {} }));

describe("GET /bdash/chat/export", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    load.mockReset();
  });

  it("answers a CSV attachment named after the range, never cached", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    load.mockResolvedValue([{ question: "งานปีหน้าจะดีไหม", topic_id: "career_potential", persona: "mu", at: "2026-11-02 10:00" }]);
    const res = await get("from=2026-11-01&to=2026-11-07&topic=career_potential&q=%E0%B8%87%E0%B8%B2%E0%B8%99");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="mumate-chat-questions_2026-11-01_2026-11-07.csv"');
    expect(res.headers.get("cache-control")).toBe("no-store");
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes)).toContain("2026-11-02 10:00,งาน/อาชีพ,เสี่ยวมู่,งานปีหน้าจะดีไหม\r\n");

    const [range, filter] = load.mock.calls[0];
    expect(range).toMatchObject({ from: "2026-11-01", to: "2026-11-07" });
    expect(filter).toEqual({ topic: "career_potential", q: "งาน" });
    // the log line counts rows and says a filter was used, without the search word
    expect(log).toHaveBeenCalledTimes(1);
    const line = String(log.mock.calls[0][0]);
    expect(JSON.parse(line)).toMatchObject({ event: "bdash_question_export", rows: 1, cut: false, filtered: true });
    expect(line).not.toContain("งาน");
  });

  it("is not found on production unless the request came through a door", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect((await get("range=30", false)).status).toBe(404);
    expect(load).not.toHaveBeenCalled();
    vi.spyOn(console, "log").mockImplementation(() => {});
    load.mockResolvedValue([]);
    expect((await get("range=30")).status).toBe(200);
  });

  it("says the range is too long instead of failing when the read runs out of time", async () => {
    load.mockRejectedValue(new RangeTooHeavyError("bdash range too heavy"));
    const res = await get("range=90");
    expect(res.status).toBe(503);
    expect(res.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(await res.text()).toContain("ช่วง 90 วัน");
  });
});
