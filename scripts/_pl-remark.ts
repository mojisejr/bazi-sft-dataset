// เปลี่ยนเกณฑ์เครื่องหมายของเล่มแพลนเนอร์เป็น 60/40 (ตามหน้า 7 ของเล่ม) โดยไม่ต้องสร้างข้อมูลทั้งเล่มใหม่:
//   npx tsx scripts/_pl-remark.ts <in.json> <out.json>
// ⭐ = % ที่พิมพ์ในเล่ม (ปัดเศษ) ≥ 60 · 💎 = < 40 หรือวันชง (เครื่องหมายเดิม) · เติม "ควรทำ" ให้วันที่เพิ่งได้เครื่องหมาย
import { readFileSync, writeFileSync } from "node:fs";
import { buildManVsDay, type ManPillars } from "@/lib/bazi/manvsday";
import { applyMatchingOverrides } from "@/lib/bazi/matching-overlay";
import { getMatchingMap } from "@/lib/bazi/matching.server";

const [inp, out] = process.argv.slice(2);
const STAR = 60, DIA = 40;
(async () => {
  const book = JSON.parse(readFileSync(inp, "utf8"));
  const lite = (x: { stem: string; branch: string }) => ({ stem: x.stem, branch: x.branch });
  const p = book.pillars;
  const pillars: ManPillars = { hour: lite(p.hour), day: lite(p.day), month: lite(p.month), year: lite(p.year) };
  const text = applyMatchingOverrides(await getMatchingMap());
  const n = { star: 0, diamond: 0, added: 0, changed: 0 };
  for (const mo of book.planner.months) for (const d of mo.days) {
    if (d.pct == null) continue;
    const pct = Math.round(d.pct), was = d.mark;
    d.mark = pct >= STAR ? "star" : pct < DIA || was === "diamond" ? "diamond" : null;
    if (d.mark) n[d.mark as "star" | "diamond"]++;
    if (d.mark !== was) n.changed++;
    if (d.mark && !d.good) {
      const r = buildManVsDay(pillars, lite(p.day), book.planner.year, mo.m, d.d, text);
      d.good = [...r.facets].filter((f) => f.percent != null).sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0)).slice(0, 2).map((f) => f.label.replace(/[^฀-๿\s/a-zA-Z0-9]/g, "").trim());
      n.added++;
    }
  }
  writeFileSync(out, JSON.stringify(book));
  console.log("ok", JSON.stringify(n));
  process.exit(0);
})();
