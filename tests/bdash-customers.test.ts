// bdash ลูกค้า + เมนูมือถือ (คำขอเรื่อง 9, owner 2026-12-31): เกณฑ์กลุ่ม, กติกาแพ็กเกจ, กรอง/เรียง/หน้า, และแถบล่างที่ไม่แน่นขึ้นเมื่อมีเมนูใหม่
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BdashShell, MENUS, PHONE_MAIN } from "@/app/bdash/_ui/shell";
import { groupOf, parseView, pickCustomers, shapeCustomers, sourceTh, type CustomerSqlRow } from "@/lib/bdash/customers";
import { clearBdashCache, loadCustomers, RangeTooHeavyError } from "@/lib/bdash/live";
import { parseRange } from "@/lib/bdash/range";

const T = "2026-12-31";
const row = (o: Partial<CustomerSqlRow>): CustomerSqlRow => ({
  name: "มิว", joined: "2026-10-01", joined_hhmm: "10:00", providers: "line", last_day: T, d14: 1, sub_tier: null, sub_end: null, legacy_end: null,
  past_end: null, paid: null, tried: null, source: null, medium: null, campaign: null, referrer: null, ...o,
});
const shape = (...r: Partial<CustomerSqlRow>[]) => shapeCustomers(r.map(row), T, { opens: false, source: false });
const g = (o: Partial<CustomerSqlRow>) => shape(o).rows[0].group;

describe("groups", () => {
  it("puts each member in one group, the one to act on first", () => {
    expect(g({ sub_tier: "PLUS", sub_end: "2027-01-07", joined: T })).toBe("ending"); // 7 วันพอดี
    expect(g({ sub_tier: "PLUS", sub_end: "2027-01-08" })).toBe("regular");
    expect(g({ d14: 3 })).toBe("warm");
    expect(g({ d14: 2 })).toBe("regular");
    expect(g({ d14: 0, tried: "2026-12-02" })).toBe("warm");
    expect(g({ d14: 0, tried: "2026-12-01" })).toBe("regular"); // เกิน 30 วัน
    expect(g({ d14: 0, tried: T, paid: true })).toBe("regular");
    expect(g({ d14: 9, sub_tier: "PRO", sub_end: "2027-06-01" })).toBe("regular"); // คนจ่ายแล้วไม่ใช่ "ฟรีที่น่าชวน"
    expect(g({ joined: "2026-12-25", last_day: null, d14: 0 })).toBe("new");
    expect(g({ joined: "2026-12-24", last_day: null, d14: 0 })).toBe("gone");
    expect(g({ last_day: "2026-12-01" })).toBe("regular"); // 30 วันพอดี
    expect(g({ last_day: "2026-11-30" })).toBe("gone");
  });
  it("counts every member once, and today's signups on top", () => {
    const d = shape({ joined: T }, { d14: 5 }, { last_day: null, d14: 0 });
    expect(d.counts).toEqual({ all: 3, today: 1, warm: 1, ending: 0, new: 1, regular: 0, gone: 1 });
    expect(groupOf({ joined: null, lastUsed: null, used14: 0, tier: null, end: null }, { paid: false, tried: null }, T)).toBe("gone");
  });
});

describe("package", () => {
  it("follows the app: live subscription first, then an unexpired old membership as Pro, else free with the last end date", () => {
    const [a, b, c, d] = shape({ sub_tier: "PLUS", sub_end: "2027-03-01", legacy_end: "2027-09-01" }, { legacy_end: T }, { legacy_end: "2026-12-30", past_end: "2026-11-01" }, {}).rows;
    expect([a.tier, a.end]).toEqual(["Plus", "2027-03-01"]);
    expect([b.tier, b.end]).toEqual(["Pro", T]);
    expect([c.tier, c.end]).toEqual([null, "2026-12-30"]);
    expect([d.tier, d.end]).toEqual([null, null]);
  });
});

describe("what the page may show", () => {
  it("hides a name that is an email or a phone number", () => {
    expect(shape({ name: "a@b.co" }, { name: "081-234-5678" }).rows.map((r) => r.name)).toEqual(["ไม่แสดงชื่อ", "ไม่แสดงชื่อ"]);
  });
  it("names the source from the tags, then the referring site, and cuts a long made-up tag", () => {
    expect(sourceTh(row({ source: "facebook", medium: "ads", campaign: "newyear" }))).toBe("Facebook · โฆษณา · newyear");
    expect(sourceTh(row({ referrer: "l.instagram.com" }))).toBe("l.instagram.com");
    expect(sourceTh(row({}))).toBeNull();
    expect(sourceTh(row({ source: "x".repeat(200) }))!.length).toBe(24);
  });
});

describe("filter, sort, page", () => {
  it("reads only known values from the link", () => {
    expect(parseView({ g: "nope", sort: "drop", p: "-3" })).toEqual({ g: "all", q: "", sort: "new", page: 1 });
    expect(parseView({ g: "ending" }).sort).toBe("end");
  });
  it("searches, puts the nearest end first and clamps the page", () => {
    const d = shape({ name: "Pla" }, { name: "ปลา", sub_tier: "PRO", sub_end: "2027-05-01" }, { name: "Plam", sub_tier: "PLUS", sub_end: "2027-01-02" }, { name: "เก่า", past_end: "2026-12-01" });
    expect(pickCustomers(d.rows, { g: "all", q: "pLA", sort: "new", page: 9 }, T)).toMatchObject({ total: 2, page: 1, pages: 1 });
    expect(pickCustomers(d.rows, { g: "all", q: "", sort: "end", page: 1 }, T).rows.map((r) => r.name)).toEqual(["Plam", "ปลา", "เก่า", "Pla"]);
  });
});

describe("phone menu", () => {
  it("keeps five slots on the bottom bar however many menus there are, and every menu is reachable", () => {
    expect(PHONE_MAIN.length).toBe(4);
    const range = parseRange({}, T);
    for (const active of ["overview", "ebook"] as const) {
      const html = renderToStaticMarkup(createElement(BdashShell, { active, range, at: null } as Parameters<typeof BdashShell>[0], "x"));
      const nav = html.slice(html.indexOf('<nav class="bd-nav"'), html.indexOf("</nav>"));
      const [bar, sheet] = nav.split('<details class="bd-nav-more">');
      expect(bar.match(/<a /g)!.length - bar.match(/bd-nav-rest/g)!.length).toBe(4);
      const rest = MENUS.filter((m) => !PHONE_MAIN.includes(m.key));
      expect(sheet.match(/<a /g)!.length).toBe(rest.length);
      for (const m of rest) expect(sheet).toContain(`href="${m.path}?`);
      expect(sheet.includes('data-here="true"')).toBe(active === "ebook");
    }
  });
});

describe("a cold first read", () => {
  const range = parseRange({}, T);
  const timeout = Object.assign(new Error("canceling statement"), { code: "57014" });
  const data = { rows: [], counts: {}, hasOpens: false, hasSource: false };
  it("is tried once more after a timeout, and only once", async () => {
    clearBdashCache();
    let n = 0;
    const run = (async () => { if (++n === 1) throw timeout; return data; }) as never;
    expect((await loadCustomers(range, T, { run })).value).toBe(data);
    expect(n).toBe(2);
    clearBdashCache(); n = 0;
    await expect(loadCustomers(range, T, { run: (async () => { n++; throw timeout; }) as never })).rejects.toBeInstanceOf(RangeTooHeavyError);
    expect(n).toBe(2);
    clearBdashCache(); n = 0;
    await expect(loadCustomers(range, T, { run: (async () => { n++; throw new Error("down"); }) as never })).rejects.toThrow("down");
    expect(n).toBe(1);
  });
});
