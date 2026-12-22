import { describe, expect, it } from "vitest";

import { validateCreate } from "@/lib/bazi/qi/discount";

const base = { code: "PLAN-T", kind: "PERCENT", value: 97 };

describe("โค้ดส่วนลดจำกัดแพ็กเกจ", () => {
  it("เลือกเฉพาะแพ็ก Planner ได้ครบทั้งสามแพ็ก", () => {
    const packs = ["PLANNER_2027", "PLANNER_2027_PLUS", "PLANNER_2027_PRO"];
    expect(validateCreate({ ...base, appliesTo: packs })).toMatchObject({ ok: true, value: { appliesTo: packs } });
  });
  it("ไม่รับแพ็กที่ไม่รู้จัก", () => {
    expect(validateCreate({ ...base, appliesTo: ["PLANNER_2099"] }).ok).toBe(false);
  });
});
