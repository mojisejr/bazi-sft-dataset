import { describe, expect, test, vi } from "vitest";

import { createTestKnowledgeRepository } from "./helpers/bazi-test-knowledge-repository";

vi.mock("@/lib/bazi/symbolic-engine.repository", async (original) => ({
  ...(await original<typeof import("@/lib/bazi/symbolic-engine.repository")>()),
  createDbKnowledgeRepository: () => createTestKnowledgeRepository(),
}));
// ตาราง NewData โหลดไม่ได้ → ต้องยังอ่านได้ครบจากเนื้อหาตั้งต้นที่มากับโค้ด
vi.mock("@/lib/bazi/newdata-repository", async (original) => ({
  ...(await original<typeof import("@/lib/bazi/newdata-repository")>()),
  createDbNewdataRepository: () => ({ load: () => Promise.reject(new Error("no database")) }),
}));

import { POST } from "@/app/api/reading/newdata-reading/route";

type Chapter = { id: string; boxes: Array<{ title: string; body: string }> };

describe("POST /api/reading/newdata-reading", () => {
  test("กรอกวันเกิดแล้วได้ครบ 15 บท ภาพรวมนำหน้า ไม่มีกล่องว่าง", async () => {
    const response = await POST(
      new Request("http://localhost/api/reading/newdata-reading", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          birthDate: "1994-03-25",
          birthTime: "20:00",
          gender: "male",
          province: "กรุงเทพมหานคร",
          calendarSystem: "solar",
          timezone: "Asia/Bangkok",
        }),
      }),
    );
    expect(response.status).toBe(200);
    const { chapters } = (await response.json()) as { chapters: Chapter[] };
    expect(chapters).toHaveLength(15);
    for (const { id, boxes } of chapters) {
      expect(boxes[0]!.title, id).toBe("ภาพรวม");
      expect(boxes.length, id).toBeGreaterThan(1);
      for (const box of boxes) expect(box.body.trim(), `${id} · ${box.title}`).not.toBe("");
    }
    const lifetime = chapters.find((c) => c.id === "turning_points")!;
    expect(lifetime.boxes[1]!.body).toContain("ช่วงปัจจุบัน");
  });
});
