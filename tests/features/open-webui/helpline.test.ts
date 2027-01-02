import { describe, expect, test } from "vitest";
import { ensureHelpline } from "@/features/open-webui/helpline";
import { createGuardedOpenAiSseStream } from "@/features/open-webui/sse-streamer";

describe("ensureHelpline", () => {
  test.each(["113-6789", "113 6789", "02-113-6789", "02 113 6789", "(02) 113-6789"])("เบอร์สะมาริตันส์ครบเสมอ: %s", (n) => {
    expect(ensureHelpline(`สะมาริตันส์ ${n} (24 ชม.)`, false)).toBe("สะมาริตันส์ 02-113-6789 (24 ชม.)");
  });
  test.each(["เบอร์ 081-113-6789", "เบอร์ 081 113 6789", "เลข 1136789", "ปีนี้ดีครับ"])("ไม่แตะข้อความอื่น: %s", (text) => {
    expect(ensureHelpline(text, false)).toBe(text);
  });
  test("ข้อความเปราะบางที่คำตอบไม่มีสายด่วน → แนบให้ และไม่แนบซ้ำ", () => {
    const once = ensureHelpline("ผมอยู่ตรงนี้นะครับ", true);
    expect(once).toContain("1323");
    expect(once).toContain("02-113-6789");
    expect(ensureHelpline(once, true)).toBe(once);
  });
  test("AI ตอบไม่สำเร็จ → คนที่กำลังทุกข์ยังได้สายด่วน", async () => {
    const stream = createGuardedOpenAiSseStream({ assistantReply: Promise.reject(new Error("x")), chunkDelayMs: 0, needsHelpline: true });
    const raw = await new Response(stream).text();
    const text = raw.split("\n").filter((l) => l.startsWith("data: {")).map((l) => JSON.parse(l.slice(6)).choices?.[0]?.delta?.content ?? "").join("");
    expect(text).toContain("1323");
  });
});
