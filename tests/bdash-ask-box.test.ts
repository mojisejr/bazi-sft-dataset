// ปุ่มถามข้อมูลบนทุกหน้า bdash: ขึ้นเมื่อมีคีย์เท่านั้น และคีย์ไม่ออกไปกับหน้า.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BdashShell, MENUS } from "@/app/bdash/_ui/shell";
import { parseRange } from "@/lib/bdash/range";

const page = (active: string) => renderToStaticMarkup(createElement(BdashShell, { active, range: parseRange({}, "2026-12-29"), at: null } as Parameters<typeof BdashShell>[0], "x"));
afterEach(() => vi.unstubAllEnvs());

describe("ask button", () => {
  it("is absent without a key", () => {
    vi.stubEnv("BDASH_ASK_API_KEY", "");
    expect(page("overview")).not.toContain("ถามข้อมูล");
  });
  it("is on every menu with a key, and the key is not in the page", () => {
    vi.stubEnv("BDASH_ASK_API_KEY", "secret-test-key");
    for (const { key } of MENUS) {
      const html = page(key);
      expect(html).toContain("ถามข้อมูล");
      expect(html).not.toContain("secret-test-key");
    }
  });
});
