// /bdash/customers — ลูกค้าทุกคนในตารางเดียว (คำขอเรื่อง 9, owner 2026-12-31). อ่านอย่างเดียว ไม่มีอีเมล เบอร์ หรือ user id.
// กลุ่ม/ค้นหา/เรียง/หน้า อยู่ในลิงก์ทั้งหมด จึงไม่ต้องมี JavaScript ฝั่งเครื่อง
import { todayBangkok } from "@/lib/bazi/manifest/dates";
import { GROUPS, groupLabel, parseView, pickCustomers, SORTS, type Customer, type CustomerData, type CustomerView } from "@/lib/bdash/customers";
import { loadCustomers } from "@/lib/bdash/live";
import { addDays } from "@/lib/bdash/shape";
import { int, thDate, thDateYy } from "@/lib/bdash/view";

import { bdashMetadata, BdashShell, openBdash, readOrHeavy, type SearchParams } from "../_ui/shell";

export const dynamic = "force-dynamic";
export const metadata = bdashMetadata;

const PATH = "/bdash/customers";

export default async function BdashCustomers({ searchParams }: { searchParams: SearchParams }) {
  const range = await openBdash(searchParams);
  const view = parseView(await searchParams);
  const today = todayBangkok();
  const r = await readOrHeavy(loadCustomers(range, today));
  return (
    <BdashShell active="customers" range={range} at={r?.at ?? null} noRange>
      {r ? <Customers d={r.value} view={view} today={today} query={range.query} /> : <p className="bd-empty">ตอนนี้อ่านรายชื่อไม่ทันเวลาที่กันไว้ ลองเปิดใหม่ในอีกสักครู่</p>}
    </BdashShell>
  );
}

function Customers({ d, view, today, query }: { d: CustomerData; view: CustomerView; today: string; query: string }) {
  const { rows, total, page, pages } = pickCustomers(d.rows, view, today);
  const link = (v: { g?: string; p?: number; sort?: string; q?: string }) => {
    const u = new URLSearchParams(query);
    for (const [k, x] of Object.entries({ g: view.g === "all" ? "" : view.g, q: view.q, sort: view.sort, ...v })) if (x) u.set(k, String(x));
    return `${PATH}?${u}`;
  };
  return (
    <>
      <nav className="bd-groups" aria-label="กลุ่มลูกค้า">
        {GROUPS.map((g) => (
          <a key={g.key} href={link({ g: g.key === "all" ? "" : g.key, sort: "", p: 0 })} aria-current={g.key === view.g ? "true" : undefined}>
            {g.label} <span className="num">{int(d.counts[g.key])}</span>
          </a>
        ))}
      </nav>
      <section className="bd-card bd-customers">
        <h3>{groupLabel(view.g)}</h3>
        <p className="bd-hint">{GROUPS.find((g) => g.key === view.g)!.hint}</p>
        <form className="bd-find" method="get" action={PATH} role="search">
          {[...new URLSearchParams(query)].map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          {view.g === "all" ? null : <input type="hidden" name="g" value={view.g} />}
          <input type="search" name="q" defaultValue={view.q} placeholder="ค้นชื่อลูกค้า" aria-label="ค้นชื่อลูกค้า" maxLength={40} />
          <select name="sort" defaultValue={view.sort} aria-label="เรียงตาม">
            {SORTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
          <button type="submit">ดู</button>
        </form>
        {rows.length === 0 ? (
          <p className="bd-hint">{view.q ? `ไม่พบชื่อ “${view.q}” ในกลุ่มนี้` : "ยังไม่มีใครในกลุ่มนี้"}</p>
        ) : (
          <>
            <table className="bd-wide">
              <thead>
                <tr>
                  <th>ลูกค้า</th>
                  <th>สมัคร</th>
                  <th>ใช้ล่าสุด</th>
                  <th>ใช้ใน 14 วัน</th>
                  <th>แพ็กเกจ</th>
                  <th>มาจาก</th>
                  <th>กลุ่ม</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c, i) => (
                  <tr key={i}>
                    <td className="txt bd-name">
                      {c.name}
                      <span className="bd-sub">{c.socials.join(" + ") || "ไม่ทราบ social"}</span>
                    </td>
                    <td className="txt">{joined(c, today)}</td>
                    <td className="txt">{used(c, today)}</td>
                    <td>{int(c.used14)} วัน</td>
                    <td className="txt">
                      {c.tier ?? "ฟรี"}
                      <span className="bd-sub">{end(c)}</span>
                    </td>
                    <td className="txt">{c.from ?? <span className="bd-sub-in">ไม่ทราบ</span>}</td>
                    <td className="txt">
                      <span className={`bd-g ${c.group}`}>{groupLabel(c.group)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="bd-list bd-narrow">
              {rows.map((c, i) => (
                <div key={i} className="bd-item">
                  <div className="bd-item-head">
                    <b className="bd-name">{c.name}</b>
                    <span className={`bd-g ${c.group}`}>{groupLabel(c.group)}</span>
                  </div>
                  <dl className="bd-facts">
                    <div>
                      <dt>สมัคร</dt>
                      <dd>{joined(c, today)}</dd>
                    </div>
                    <div>
                      <dt>ใช้ล่าสุด</dt>
                      <dd>
                        {used(c, today)}
                        {c.used14 ? ` · ${int(c.used14)} วันใน 14 วัน` : ""}
                      </dd>
                    </div>
                    <div>
                      <dt>แพ็กเกจ</dt>
                      <dd>
                        {c.tier ?? "ฟรี"} {end(c)}
                      </dd>
                    </div>
                    <div>
                      <dt>login · มาจาก</dt>
                      <dd>
                        {c.socials.join(" + ") || "ไม่ทราบ"} · {c.from ?? "ไม่ทราบ"}
                      </dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
            <div className="bd-pages">
              {page > 1 ? <a href={link({ p: page - 1 })}>‹ ก่อนหน้า</a> : <span />}
              <span className="num">
                หน้า {int(page)} จาก {int(pages)} · {int(total)} คน
              </span>
              {page < pages ? <a href={link({ p: page + 1 })}>ถัดไป ›</a> : <span />}
            </div>
          </>
        )}
        <p className="bd-hint">
          “ใช้” นับวันที่ลูกค้าทำอะไรในแอป เช่น ใช้ QI ทำภารกิจ เช็กอิน หรือกดซื้อ
          {d.hasOpens ? " รวมถึงวันที่เปิดแอปเฉยๆ ตั้งแต่เริ่มเก็บ" : " ยังไม่นับคนที่เปิดแอปดูเฉยๆ"}
          {" · “มาจาก” รู้เฉพาะคนที่สมัครหลังเริ่มเก็บ"}
        </p>
      </section>
    </>
  );
}

function joined(c: Customer, today: string): string {
  if (!c.joined) return "ไม่ทราบ";
  return c.joined === today ? `วันนี้ ${c.joinedAt ?? ""}`.trim() : thDateYy(c.joined);
}
function used(c: Customer, today: string): string {
  if (!c.lastUsed) return "ไม่พบการใช้";
  if (c.lastUsed === today) return "วันนี้";
  return c.lastUsed === addDays(today, -1) ? "เมื่อวาน" : c.lastUsed.slice(0, 4) === today.slice(0, 4) ? thDate(c.lastUsed) : thDateYy(c.lastUsed);
}
function end(c: Customer): string {
  if (!c.end) return "";
  return c.tier ? `ถึง ${thDateYy(c.end)}` : `หมดเมื่อ ${thDateYy(c.end)}`;
}
