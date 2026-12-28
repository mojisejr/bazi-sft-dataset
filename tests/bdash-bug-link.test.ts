// bdash หัวหน้า: ลิงก์ไปกล่องรับบั๊กของทีม (CIEL mumate-night-rnd-001 slice 3). ลิงก์อย่างเดียว เปิดแท็บใหม่ ไม่ส่งที่มา.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BdashShell, BUG_INBOX_URL } from "@/app/bdash/_ui/shell";
import { parseRange } from "@/lib/bdash/range";

describe("bug inbox link", () => {
  it("points at the staging inbox over https and nowhere else", () => {
    const u = new URL(BUG_INBOX_URL);
    expect([u.protocol, u.hostname, u.pathname, u.search]).toEqual(["https:", "bugs.staging.mumate.co", "/", ""]);
  });
  it("is in the header of every menu, opens a new tab and sends no referrer", () => {
    const range = parseRange({}, "2026-12-25");
    for (const active of ["overview", "money"] as const) {
      const html = renderToStaticMarkup(createElement(BdashShell, { active, range, at: null } as Parameters<typeof BdashShell>[0], createElement("p", null, "x")));
      expect(html).toContain(`href="${BUG_INBOX_URL}"`);
      expect(html).toMatch(/<a class="bd-chip bd-chip-link"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*>เจอบั๊ก แจ้งที่นี่/);
    }
  });
});
