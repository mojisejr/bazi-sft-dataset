import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { createTestKnowledgeRepository } from "../../helpers/bazi-test-knowledge-repository";

vi.mock("@/lib/bazi/symbolic-engine.repository", async (original) => ({
  ...(await original<typeof import("@/lib/bazi/symbolic-engine.repository")>()),
  createDbKnowledgeRepository: () => createTestKnowledgeRepository(),
}));
vi.mock("@/lib/bazi/newdata-repository", async (original) => ({
  ...(await original<typeof import("@/lib/bazi/newdata-repository")>()),
  createDbNewdataRepository: () => ({ load: () => Promise.reject(new Error("no database")) }),
}));

import { POST } from "@/app/api/reading/newdata-reading/route";
import { calculateBaziStateFromRawInput } from "@/features/bazi-math/bazi-engine-adapter";
import { fetchGroundedReading } from "@/features/open-webui/reading-bridge";
import type { RawInputValue } from "@/lib/bazi/schema-types";
import { TOPIC_PATH } from "@/lib/bazi/topic-path";

const PROMPT_CHARS = 3200; // gemini-adapter cuts a reading that is longer
const person = {
  birthDate: "1980-04-05", birthTime: "08:58", gender: "male", province: "Bangkok",
  calendarSystem: "solar", timezone: "Asia/Bangkok",
} as RawInputValue;

type Chapter = { id: string; title: string; boxes: { title: string; body: string }[] };

describe("every Your Life Code chapter reaches the chat", () => {
  let chapters: Chapter[] = [];

  beforeEach(() => {
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      if (!url.endsWith("/api/reading/newdata-reading")) return new Response("{}", { status: 500 });
      const response = await POST(new Request(url, init));
      chapters = ((await response.clone().json()) as { chapters: Chapter[] }).chapters;
      return response;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  test.each(TOPIC_PATH.filter((t) => t.kind === "predict").map((t) => [t.chapter, t.id] as const))(
    "chapter %s (%s)",
    async (_chapter, topicId) => {
      const calculatedState = await calculateBaziStateFromRawInput(person, { repository: createTestKnowledgeRepository() });
      const text = await fetchGroundedReading("http://localhost", {
        topicId, timeframe: "none", rawInput: person, calculatedState, message: "ดวงเรื่องนี้เป็นยังไง",
      });
      expect(text!.length).toBeGreaterThan(200);
      expect(text!.length).toBeLessThanOrEqual(PROMPT_CHARS);
      if (topicId === "turning_points") {
        expect(text).toContain("ช่วงวัย"); // the lifetime chapter has its own chat text
        return;
      }
      const chapter = chapters.find((c) => c.id === topicId)!;
      for (const box of chapter.boxes) expect(text, box.title).toContain(`- ${box.title}: `);
    },
    60000,
  );
});
