// bdash รายงานเพื่อน (mumate-home-v3-001 slice 35) — the parts that need no database: the card's numbers, the row cap,
// names passed through payerName, and the menu entry. The SQL runs against Postgres in tests/bdash-reports-pg.test.ts.
import { describe, expect, it } from "vitest";

import { MENUS } from "@/app/bdash/_ui/shell";
import { shapeReportCard, type ReportSqlRow } from "@/lib/bdash/reports";

const row = (over: Partial<ReportSqlRow> = {}): ReportSqlRow => ({
  day: "2026-12-15", hhmm: "21:14", reporter: "มิว", reported: "สมชาย", times: "3", blocked: true, ...over,
});

describe("report card", () => {
  it("reads the totals as numbers and keeps rows in the order SQL gave", () => {
    const c = shapeReportCard({ reports: "4", people: "2", repeat: "1" }, [row(), row({ hhmm: "09:02", blocked: false })]);
    expect(c).toMatchObject({ reports: 4, people: 2, repeat: 1, capped: false });
    expect(c.rows.map((r) => [r.hhmm, r.times, r.blocked])).toEqual([["21:14", 3, true], ["09:02", 3, false]]);
  });
  it("cuts the list at the cap and says so", () => {
    const c = shapeReportCard({ reports: 4, people: 1, repeat: 1 }, [row(), row(), row()], 2);
    expect(c.rows).toHaveLength(2);
    expect(c.capped).toBe(true);
    expect(shapeReportCard({ reports: 2, people: 1, repeat: 1 }, [row(), row()], 2).capped).toBe(false);
  });
  it("shows names only: no email or phone, and a missing name reads ไม่มีชื่อ", () => {
    const c = shapeReportCard({ reports: 2, people: 2, repeat: 0 }, [
      row({ reporter: "a@b.co", reported: "081 234 5678" }),
      row({ reporter: null, reported: "  " }),
    ]);
    expect(c.rows.map((r) => [r.reporter, r.reported])).toEqual([["ไม่แสดงชื่อ", "ไม่แสดงชื่อ"], ["ไม่มีชื่อ", "ไม่มีชื่อ"]]);
  });
  it("an empty range is all zeros", () => {
    expect(shapeReportCard({ reports: null, people: undefined, repeat: 0 }, [])).toEqual({ reports: 0, people: 0, repeat: 0, rows: [], capped: false });
  });
});

describe("menu", () => {
  it("adds รายงานเพื่อน at /bdash/reports", () => {
    expect(MENUS.find((m) => m.key === "reports")).toMatchObject({ path: "/bdash/reports", label: "รายงานเพื่อน" });
  });
});
