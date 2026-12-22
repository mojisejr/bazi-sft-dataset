import { describe, expect, it } from "vitest";

import { OpsBookSchema } from "@/lib/planner/ops-book-form";

const good = { theme: 2, name: "  คุณ   มูมู่ ", birthDate: "1992-11-03", birthTime: "21:15", gender: "female" };

describe("ฟอร์มสั่งเล่มจากหลังบ้าน", () => {
  it("รับสองธีมที่ขาย ตัดช่องว่างเกินในชื่อ และเว้นเวลาเกิดได้", () => {
    expect(OpsBookSchema.parse(good)).toMatchObject({ theme: 2, name: "คุณ มูมู่" });
    expect(OpsBookSchema.safeParse({ ...good, theme: 1, birthTime: "" }).success).toBe(true);
  });
  it.each([{ theme: 3 }, { theme: "2" }, { name: "  " }, { name: "ก".repeat(23) }, { birthDate: "1990-02-30" }, { birthDate: "2999-01-01" }, { birthTime: "25:00" }, { gender: "unspecified" }])("ไม่รับ %j", (bad) => {
    expect(OpsBookSchema.safeParse({ ...good, ...bad }).success).toBe(false);
  });
});
