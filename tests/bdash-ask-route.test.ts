// POST /bdash/ask: ประตู ต้นทาง ขนาดคำถาม จำนวนครั้ง และ log. Claude ถูกแทนที่ทั้งหมด.
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BACKSTAGE_HEADER } from "@/lib/backstage/gate";
import { PER_DAY, PER_WINDOW, QuestionLimit, WINDOW_MS } from "@/lib/bdash-ask/limits";
import { proxy } from "@/proxy";

const answerQuestion = vi.fn();
vi.mock("@/lib/bdash-ask/answer", () => ({ answerQuestion, claude: () => "send" }));
const stats = { outcome: "answered", ms: 5, tools: ["sales"], rewrites: 0, requests: 2, input: 1, cached: 1, output: 1 };
const URL_ = "https://bdash.staging.mumate.co/bdash/ask";

let POST: (r: Request) => Promise<Response>;
let log: ReturnType<typeof vi.spyOn>;
beforeEach(async () => {
  vi.resetModules(); // ตัวนับอยู่ในโมดูล
  ({ POST } = await import("@/app/bdash/ask/route"));
  vi.stubEnv("BDASH_ASK_API_KEY", "test-key");
  log = vi.spyOn(console, "log").mockImplementation(() => {});
  answerQuestion.mockReset().mockResolvedValue({ text: "คำตอบลับ", sources: [], stats });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const post = (body: unknown = { question: "คำถามลับ", from: "2026-12-01", to: "2026-12-07" }, headers: Record<string, string> = {}) =>
  POST(new Request(URL_, { method: "POST", headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", [BACKSTAGE_HEADER]: "bdash", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) }));

describe("POST /bdash/ask", () => {
  it("answers, never cached, and logs neither the question nor the answer", async () => {
    const res = await post();
    expect([res.status, res.headers.get("cache-control"), await res.json()]).toEqual([200, "no-store", { answer: "คำตอบลับ", sources: [] }]);
    expect(answerQuestion.mock.calls[0][0]).toMatchObject({ question: "คำถามลับ", range: { from: "2026-12-01", to: "2026-12-07" } });
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(log.mock.calls[0][0]))).toEqual({ event: "bdash_ask", ...stats });
  });

  it("does not exist without a key, or on production outside the door", async () => {
    vi.stubEnv("BDASH_ASK_API_KEY", "");
    expect((await post()).status).toBe(404);
    vi.stubEnv("BDASH_ASK_API_KEY", "test-key");
    vi.stubEnv("NODE_ENV", "production");
    expect((await post(undefined, { [BACKSTAGE_HEADER]: "" })).status).toBe(404);
    expect(answerQuestion).not.toHaveBeenCalled();
  });

  it("gets 401 from the door without the passkey cookie", async () => {
    vi.stubEnv("BDASH_KEY", "a-long-enough-test-passkey");
    const res = await proxy(new NextRequest(URL_, { method: "POST", headers: { [BACKSTAGE_HEADER]: "bdash", accept: "*/*" } }));
    expect(res.status).toBe(401);
  });

  it("refuses another site", async () => {
    expect((await post(undefined, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect((await post(undefined, { "sec-fetch-site": "", origin: "https://evil.example", host: "bdash.staging.mumate.co" })).status).toBe(403);
    expect((await post(undefined, { "sec-fetch-site": "", origin: "https://bdash.staging.mumate.co", host: "bdash.staging.mumate.co" })).status).toBe(200);
  });

  it.each([["not JSON", "{"], ["empty", { question: "  " }], ["too long", { question: "ก".repeat(301) }], ["huge", { question: "ก", turns: "ก".repeat(20_001) }]])("400 when %s", async (_, body) => {
    expect((await post(body)).status).toBe(400);
    expect(answerQuestion).not.toHaveBeenCalled();
  });

  it("keeps the last three turns and drops anything else sent", async () => {
    const turns = [1, 2, 3, 4].map((i) => ({ question: `q${i}`, answer: "ก".repeat(2_000), system: "x" }));
    await post({ question: "ต่อ", turns: [...turns, { question: 1 }] });
    expect(answerQuestion.mock.calls[0][0].turns).toEqual([2, 3, 4].map((i) => ({ question: `q${i}`, answer: "ก".repeat(1_500) })));
  });

  it("says it cannot answer, or that it took too long", async () => {
    for (const [outcome, status] of [["stopped", 502], ["timeout", 504]] as const) {
      answerQuestion.mockResolvedValue({ text: null, sources: [], stats: { ...stats, outcome } });
      const res = await post();
      expect(res.status).toBe(status);
      expect((await res.json()).error).toBeTruthy();
    }
  });

  it("stops after the window is full", async () => {
    for (let i = 0; i < PER_WINDOW; i++) expect((await post()).status).toBe(200);
    expect((await post()).status).toBe(429);
    expect(answerQuestion).toHaveBeenCalledTimes(PER_WINDOW);
  });
});

describe("QuestionLimit", () => {
  it("opens again after the window, and the day's count restarts at midnight in Bangkok", () => {
    const limit = new QuestionLimit();
    let now = Date.parse("2026-12-29T00:00:00+07:00");
    let taken = 0;
    while (taken < PER_DAY) {
      if (limit.take(now) === null) taken++;
      else now += WINDOW_MS;
    }
    expect(limit.take(now + WINDOW_MS)).toContain("พรุ่งนี้");
    expect(limit.take(Date.parse("2026-12-29T23:59:59+07:00"))).toContain("พรุ่งนี้");
    expect(limit.take(Date.parse("2026-12-30T00:00:00+07:00"))).toBeNull();
  });
});
