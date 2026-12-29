// ช่องถาม bdash: วงถามตอบกับ Claude จำลอง ไม่มีการเรียกออกเน็ต.
import { afterEach, describe, expect, it, vi } from "vitest";

import { answerQuestion, claude, type AskInput, type Send } from "@/lib/bdash-ask/answer";
import { SYSTEM, TOOL_DEFINITIONS } from "@/lib/bdash-ask/prompt";
import { clearBdashCache, type Runner } from "@/lib/bdash/live";

type Reply = Awaited<ReturnType<Send>>;
const usage = { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 100, cache_creation_input_tokens: 0 };
const reply = (stop_reason: string, content: object[]) => ({ stop_reason, content, usage }) as unknown as Reply;
const say = (text: string) => reply("end_turn", [{ type: "thinking", thinking: "", signature: "s" }, { type: "text", text }]);
const use = (...names: string[]) => reply("tool_use", names.map((name, i) => ({ type: "tool_use", id: `t${i}`, name, input: { from: "2026-12-01", to: "2026-12-07" } })));

/** ฐานข้อมูลจำลอง: friends ได้ 12 คน */
const run: Runner = async (_page, _range, work) =>
  work(() => ({ execute: async () => [{ match_people: 12, matches: 30, invited: 4, inviters: 2, shares: 1 }] }) as never);

function script(...replies: Reply[]) {
  const seen: Parameters<Send>[0][] = [];
  const send: Send = async (params) => {
    seen.push(structuredClone(params));
    return replies[Math.min(seen.length, replies.length) - 1];
  };
  return { seen, send };
}
const ask = (send: Send, more: Partial<AskInput> = {}) =>
  answerQuestion({ question: "คนจับคู่กี่คน", turns: [], range: { from: "2026-12-01", to: "2026-12-29" }, today: "2026-12-29", send, run, ...more });

afterEach(() => {
  clearBdashCache();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("answerQuestion", () => {
  it("reads, then answers with the value the database gave", async () => {
    const { seen, send } = script(use("friends"), say("มีคนใช้จับคู่ [[r1.match_people]]"));
    const out = await ask(send);
    expect(out.text).toBe("มีคนใช้จับคู่ 12 คน");
    expect(out.stats).toMatchObject({ outcome: "answered", tools: ["friends"], requests: 2, rewrites: 0, input: 20, cached: 200, output: 10 });
    expect(JSON.stringify(seen[1].messages.at(-1))).toContain("r1.match_people | คนใช้จับคู่ | 12 คน");
  });

  it("links the page a cited figure came from, with the same dates", async () => {
    const { send } = script(use("daily_people"), say("ช่วง [[r1.range]]"));
    expect((await ask(send, { run: async (_p, _r, work) => work(() => ({ execute: async () => [] }) as never) })).sources).toEqual([{ page: "/bdash", from: "2026-12-01", to: "2026-12-07", dates: expect.stringContaining("ธ.ค.") }]);
  });

  it("returns a stopped answer with the reason, and shows the corrected one", async () => {
    const { seen, send } = script(use("friends"), say("มี 12 คน"), say("มี [[r1.match_people]]"));
    const out = await ask(send);
    expect(out.text).toBe("มี 12 คน");
    expect(out.stats.rewrites).toBe(1);
    expect(JSON.stringify(seen[2].messages.at(-1))).toContain("พิมพ์ตัวเลขเอง: 12");
  });

  it("shows nothing after the second correction also fails", async () => {
    const out = await ask(script(say("ยอด 4404 บาท")).send);
    expect(out).toMatchObject({ text: null, sources: [], stats: { outcome: "stopped", requests: 3, rewrites: 2 } });
  });

  it("reads at most five times", async () => {
    const { seen, send } = script(use("friends", "friends", "friends", "friends", "friends", "friends"), say("[[say:r5.matches]]"));
    const out = await ask(send);
    expect(out.stats.tools).toHaveLength(5);
    const results = seen[1].messages.at(-1)!.content as { is_error?: boolean }[];
    expect(results.map((r) => Boolean(r.is_error))).toEqual([false, false, false, false, false, true]);
  });

  it("stops asking when Claude only ever wants tools", async () => {
    const out = await ask(script(use("friends")).send);
    expect(out).toMatchObject({ text: null, stats: { outcome: "stopped" } });
    expect(out.stats.requests).toBeLessThanOrEqual(9);
  });

  it("refuses a tool that is not on the list without repeating its name in the log", async () => {
    const { seen, send } = script(use("DROP TABLE"), say("ตอบไม่ได้"));
    const out = await ask(send);
    expect(out.stats.tools).toEqual(["unknown"]);
    expect(JSON.stringify(seen[1].messages.at(-1))).toContain("ไม่มีเครื่องมือนี้");
  });

  it("tells Claude a read failed without the database's message", async () => {
    const { seen, send } = script(use("friends"), say("อ่านไม่ได้ในตอนนี้"));
    const out = await ask(send, { run: async () => { throw new Error("password=hunter2 at db.internal"); } });
    expect(JSON.stringify([seen, out])).not.toMatch(/hunter2|db\.internal/);
    expect(out.stats.error).toBe("Error");
  });

  it("sends the thinking back unchanged and only adds to the conversation", async () => {
    const { seen, send } = script(use("friends"), say("มี 12 คน"), say("มี [[r1.match_people]]"));
    await ask(send);
    for (let i = 1; i < seen.length; i++) expect(seen[i].messages.slice(0, seen[i - 1].messages.length)).toEqual(seen[i - 1].messages);
    expect(seen[2].messages.at(-2)).toEqual({ role: "assistant", content: say("มี 12 คน").content });
    for (const s of seen) expect([s.system, s.tools]).toEqual([SYSTEM, TOOL_DEFINITIONS]);
  });

  it.each([["refusal", "declined"], ["max_tokens", "stopped"]])("shows nothing on %s", async (reason, outcome) => {
    expect(await ask(script(reply(reason, [{ type: "text", text: "ครึ่งเดียว" }])).send)).toMatchObject({ text: null, stats: { outcome } });
  });

  it("gives up at the time limit even if Claude never answers", async () => {
    expect(await ask(() => new Promise(() => {}), { timeLimitMs: 30 })).toMatchObject({ text: null, stats: { outcome: "timeout" } });
  });

  it("takes earlier turns as data inside the question", async () => {
    const { seen, send } = script(say("ได้"));
    await ask(send, { turns: [{ question: "ก่อนหน้า", answer: "คำตอบเดิม" }] });
    expect(seen[0].messages).toHaveLength(1);
    expect(seen[0].messages[0].content).toContain("คำตอบเดิม");
  });
});

describe("claude()", () => {
  it("uses its own key and Anthropic's address whatever else bazi has set", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "other-key");
    vi.stubEnv("ANTHROPIC_AUTH_TOKEN", "other-token");
    vi.stubEnv("ANTHROPIC_BASE_URL", "https://proxy.example");
    const calls: [string, Headers, Record<string, unknown>][] = [];
    vi.stubGlobal("fetch", async (url: string | URL | Request, init?: RequestInit) => {
      calls.push([String(url), new Headers(init?.headers), JSON.parse(String(init?.body))]);
      return Response.json({ type: "message", role: "assistant", stop_reason: "end_turn", content: [{ type: "text", text: "ได้" }], usage });
    });
    expect((await ask(claude("test-key"))).text).toBe("ได้");
    const [url, headers, body] = calls[0];
    expect(new URL(url).host).toBe("api.anthropic.com");
    expect([headers.get("authorization"), headers.get("x-api-key")]).toEqual(["Bearer test-key", null]);
    expect(body).toMatchObject({ model: "claude-sonnet-5-6", fallbacks: "default" });
    for (const gone of ["thinking", "temperature", "tool_choice"]) expect(body).not.toHaveProperty(gone);
  });
});
