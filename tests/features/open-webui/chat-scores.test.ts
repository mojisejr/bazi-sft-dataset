// แชทเสี่ยวมู่ต้องบอกคะแนนเลขเดียวกับหน้าเว็บและเล่ม Planner (สูตร Ver1)
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { createManVsDayHandler } from "@/app/api/bazi/man-vs-day/route";
import { calculateBaziStateFromRawInput } from "@/features/bazi-math/bazi-engine-adapter";
import { skillScoreTopic } from "@/features/open-webui/chat-routing";
import { thaiDate } from "@/features/open-webui/asked-dates";
import { fetchGroundedReading } from "@/features/open-webui/reading-bridge";
import { formatSkillScores } from "@/features/open-webui/score-facts";
import { normalizeTriageDraft } from "@/features/open-webui/triage";
import { type RawInputValue } from "@/lib/bazi/schema-types";
import { createTestKnowledgeRepository } from "../../helpers/bazi-test-knowledge-repository";

const draft = (birthTime: string | null) => ({
  topicId: "turning_points" as const,
  requiresBaziConsult: true,
  timeframe: "none" as const,
  confidence: 0.9,
  birthDate: null,
  birthTime,
  gender: null,
  province: null,
});
const noTime = { birthDate: "1992-11-08", birthTime: "12:00", gender: "female", province: "Bangkok", timeUnknown: true };

describe("unknown birth time from the web profile", () => {
  test("stays marked, so the 12:00 placeholder is not scored", () => {
    expect(normalizeTriageDraft(draft(null), noTime).extraction.rawInput?.timeUnknown).toBe(true);
  });
  test("is dropped once the member states a time", () => {
    const raw = normalizeTriageDraft(draft("08:30"), noTime).extraction.rawInput;
    expect(raw?.birthTime).toBe("08:30");
    expect(raw?.timeUnknown).toBeUndefined();
  });
  test("is never set for a member with a real time", () => {
    expect(normalizeTriageDraft(draft(null), { ...noTime, timeUnknown: undefined }).extraction.rawInput?.timeUnknown).toBeUndefined();
  });
});

describe("skill scores in the chart facts", () => {
  const repository = createTestKnowledgeRepository();
  test("are the engine's numbers, with words where there is no score", async () => {
    const state = await calculateBaziStateFromRawInput(noTime, { repository });
    const text = formatSkillScores(state)!;
    expect(text).toContain("สกิลเรียกทรัพย์ (การเงิน) 66%");
    expect(text).toContain("ตัวท็อป (การงาน) 38%");
    expect(text).toContain("สกิลอินฟลู (เพื่อนและสังคม) 68%");
    expect(text).toContain("สกิลเรียนรู้ ยังไม่มีคะแนน เพราะต้องทราบเวลาเกิด");
  }, 30000);
  test("no scores -> nothing is added", () => {
    expect(formatSkillScores(null)).toBeNull();
    expect(formatSkillScores({ domainPower: undefined })).toBeNull();
  });
});

describe("skillScoreTopic", () => {
  test.each([
    ["สกิลเรียกทรัพย์ฉันกี่เปอร์เซ็นต์", "wealth_and_investment"],
    ["ตัวท็อปคืออะไร ทำไมฉันได้น้อย", "career_potential"],
    ["ทำไมสกิลอินฟลูต่ำจัง", "friends_foes"],
    ["สกิลเรียนรู้ของฉันดีไหม", "education"],
    ["ขอดูสกิลของฉันหน่อย", "chart_foundation"],
  ])("%s -> %s", (q, topic) => {
    expect(skillScoreTopic(q, "off_topic")).toBe(topic);
    expect(skillScoreTopic(q, "health")).toBeNull(); // triage already chose a chart topic
  });
  test.each(["สอนสกิลทำอาหารหน่อย", "เปิดไพ่ถามเรื่องสกิลเงิน", "สวัสดี"])("%s -> left alone", (q) => {
    expect(skillScoreTopic(q, "chit_chat")).toBeNull();
  });
});

describe("day scores in the chat", () => {
  const handler = createManVsDayHandler({ repository: createTestKnowledgeRepository() });
  const ask = (rawInput: RawInputValue, message: string) =>
    fetchGroundedReading("http://localhost", { topicId: "turning_points", timeframe: "none", rawInput, message });

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2026-12-28T05:00:00Z"), toFake: ["Date"] });
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => handler(new Request(url, init)));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test("a clash day is told as a caution day and is not among the good days", async () => {
    const person = { birthDate: "1980-04-05", birthTime: "08:58", gender: "male", province: "Bangkok" } as RawInputValue;
    const text = (await ask(person, "11 มกราคม 2570 ดีไหม"))!;
    expect(text).toMatch(/วันที่ถาม \(11 มกราคม 2570[^)]*\): เหมาะ 58%.*วันชงดิถี/);
    const res = await handler(new Request("http://localhost/x", { method: "POST", body: JSON.stringify({ person, month: "2027-01" }) }));
    const { days } = (await res.json()) as { days: { date: string; dayClash?: boolean }[] };
    const clash = days.filter((d) => d.dayClash).map((d) => thaiDate(d.date));
    expect(clash).toContain("11 มกราคม 2570");
    const good = [...text.matchAll(/^- (\d+ [ก-๙]+ \d{4})/gm)].map((m) => m[1]);
    expect(good.length).toBeGreaterThan(0);
    expect(good.filter((d) => clash.includes(d))).toEqual([]);
  }, 60000);
});
