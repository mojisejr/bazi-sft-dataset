// /bdash/reports — รายงานเพื่อน (mumate-home-v3-001 slice 35, plan 2.12, แบบ A ที่เจ้าของเลือก 2026-12-15):
// ตัวเลข 3 ช่อง (รายงานกี่ครั้ง · กี่คนถูกรายงาน · กี่คนถูกรายงานซ้ำ) แล้วรายการทุกครั้ง ใหม่สุดก่อน.
// อ่านอย่างเดียว ไม่มีปุ่มลบ แบน หรือแจ้งอีกฝ่าย · ชื่อเท่านั้น ไม่มี id · ไม่มี JavaScript ฝั่งเครื่อง.
import { loadReports } from "@/lib/bdash/live";
import { REPEAT_FROM, REPORTS_MAX, type ReportCard, type ReportRow } from "@/lib/bdash/reports";
import { int, thDateYy } from "@/lib/bdash/view";

import { bdashMetadata, BdashShell, extra, Kpi, openBdash, readOrHeavy, ShowAll, TooHeavy, type SearchParams } from "../_ui/shell";

export const dynamic = "force-dynamic";
export const metadata = bdashMetadata;

export default async function BdashReports({ searchParams }: { searchParams: SearchParams }) {
  const range = await openBdash(searchParams);
  const r = await readOrHeavy(loadReports(range));
  return (
    <BdashShell active="reports" range={range} at={r?.at ?? null}>
      {r ? <Reports c={r.value} /> : <TooHeavy range={range} />}
    </BdashShell>
  );
}

const when = (r: ReportRow) => `${thDateYy(r.day)} · ${r.hhmm}`;

function Reports({ c }: { c: ReportCard }) {
  return (
    <>
      <div className="bd-kpis">
        <Kpi icon="flag" label="รายงานในช่วงนี้" big={int(c.reports)} unit="ครั้ง" dir="ยิ่งน้อยยิ่งดี">
          ทุกครั้งที่สมาชิกกดรายงานพฤติกรรม
        </Kpi>
        <Kpi icon="flag" label="คนที่ถูกรายงาน" big={int(c.people)} unit="คน" dir="ยิ่งน้อยยิ่งดี">
          นับคนละครั้ง
        </Kpi>
        <Kpi icon="flag" label={`ถูกรายงานซ้ำ ${REPEAT_FROM} ครั้งขึ้นไป`} big={int(c.repeat)} unit="คน" dir="ยิ่งน้อยยิ่งดี">
          ควรดูก่อน
        </Kpi>
      </div>

      <section className="bd-card bd-reports">
        <h3>รายงานล่าสุด</h3>
        <p className="bd-hint">ใหม่สุดก่อน · อีกฝ่ายไม่รู้ว่าถูกรายงาน · แอปยังไม่ให้เลือกเหตุผล · บล็อกด้วย = ตอนนี้คนรายงานบล็อกคนนั้นอยู่</p>
        {c.rows.length === 0 ? (
          <p className="bd-hint">ยังไม่มีใครรายงานในช่วงนี้</p>
        ) : (
          <>
            {c.capped ? <p className="bd-note">แสดง {int(REPORTS_MAX)} ครั้งล่าสุด · ตัวเลขด้านบนนับครบทุกครั้ง</p> : null}
            <table className="bd-wide">
              <thead>
                <tr>
                  <th>วันเวลา</th>
                  <th>คนรายงาน</th>
                  <th>คนถูกรายงาน</th>
                  <th>ถูกรายงานในช่วงนี้ (ครั้ง)</th>
                  <th>บล็อกด้วย</th>
                </tr>
              </thead>
              <tbody>
                {c.rows.map((r, i) => (
                  <tr key={i}>
                    <td className="txt">{when(r)}</td>
                    <td className="txt bd-name">{r.reporter}</td>
                    <td className="txt bd-name">{r.reported}</td>
                    <td>{int(r.times)}</td>
                    <td className="txt">{r.blocked ? "บล็อกแล้ว" : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="bd-list bd-narrow">
              {c.rows.map((r, i) => (
                <div key={i} className={`bd-item ${extra(i) ?? ""}`}>
                  <div className="bd-item-head">
                    <b className="bd-name">{r.reported}</b>
                    <span className="num">
                      <b>{int(r.times)}</b> ครั้ง
                    </span>
                  </div>
                  <span className="bd-sub">
                    รายงานโดย {r.reporter} · {when(r)}
                    {r.blocked ? " · บล็อกแล้ว" : ""}
                  </span>
                </div>
              ))}
              <ShowAll id="reports-all" total={c.rows.length} label={(rest) => `ดูอีก ${rest} ครั้ง`} />
            </div>
          </>
        )}
      </section>
    </>
  );
}
