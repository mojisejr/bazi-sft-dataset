"use client";
// สั่งสร้างเล่ม MU MY PLAN จากหลังบ้าน: เลือกธีม ชื่อบนปก วันเกิด เหมือนหน้าสั่งซื้อ /planner/order
import { useCallback, useEffect, useState } from "react";

import { BOOK_THEMES, COVER_NAME_MAX, OpsBookSchema, type OpsBook } from "@/lib/planner/ops-book-form";

type Form = { theme: number; name: string; birthDate: string; birthTime: string; timeUnknown: boolean; gender: string };
const EMPTY: Form = { theme: 1, name: "", birthDate: "", birthTime: "", timeUnknown: false, gender: "" };
const thaiDate = (iso: string, time = false) =>
  new Date(iso).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric", ...(time ? { hour: "2-digit", minute: "2-digit" } : {}) });

function statusText(b: OpsBook): string {
  if (b.status === "READY") return "พร้อมดาวน์โหลด";
  if (b.status === "FAILED") return `ทำเล่มไม่สำเร็จ: ${b.error ?? "ไม่ทราบสาเหตุ"}`;
  if (b.status === "BUILDING") return `กำลังทำเล่ม ${b.progress}%`;
  return b.stalled ? "รอคิวนานผิดปกติ เครื่องสร้างเล่มอาจไม่ได้เปิดอยู่" : "รอคิว";
}

export function BookForm({ secret }: { secret: string }) {
  const [f, setF] = useState<Form>(EMPTY);
  const [books, setBooks] = useState<OpsBook[] | null>(null);
  const [workerConfigured, setWorkerConfigured] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));

  const call = useCallback(
    async (query: string, init?: RequestInit) => {
      const r = await fetch(`/api/ops/planner/book${query}`, { ...init, headers: { "content-type": "application/json", "x-ops-secret": secret } });
      const j = (await r.json().catch(() => ({}))) as { error?: string; id?: string; url?: string; books?: OpsBook[]; workerConfigured?: boolean };
      if (!r.ok) throw new Error(r.status === 401 ? "รหัสหมดอายุ ออกจากระบบแล้วเข้าใหม่" : (j.error ?? `HTTP ${r.status}`));
      return j;
    },
    [secret],
  );
  const refresh = useCallback(async () => {
    const j = await call("");
    setBooks(j.books ?? []);
    setWorkerConfigured(j.workerConfigured !== false);
  }, [call]);

  const waiting = books?.some((b) => b.status === "NEW" || b.status === "BUILDING") ?? false;
  useEffect(() => {
    const go = () => void refresh().catch((e: Error) => setErr(e.message));
    const first = setTimeout(go, 0);
    const t = waiting ? setInterval(go, 5000) : null;
    return () => {
      clearTimeout(first);
      if (t) clearInterval(t);
    };
  }, [refresh, waiting]);

  const parsed = OpsBookSchema.safeParse({ theme: f.theme, name: f.name, birthDate: f.birthDate, birthTime: f.timeUnknown ? "" : f.birthTime, gender: f.gender });
  const complete = parsed.success && (f.timeUnknown || f.birthTime !== "");

  async function submit() {
    if (!parsed.success || !complete) return;
    setBusy(true);
    setErr(null);
    try {
      await call("", { method: "POST", body: JSON.stringify(parsed.data) });
      setF({ ...EMPTY, theme: f.theme });
      await refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "สั่งสร้างเล่มไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }
  async function download(id: string) {
    setErr(null);
    try {
      const { url } = await call(`?download=${id}`);
      if (url) window.location.assign(url); // ลิงก์เป็น attachment: หน้าไม่เปลี่ยน
    } catch (e) {
      setErr(e instanceof Error ? e.message : "โหลดไม่สำเร็จ");
    }
  }

  return (
    <div className="pb">
      <style>{CSS}</style>
      <form
        className="pb-card"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <fieldset>
          <legend>ธีม</legend>
          <div className="pb-themes">
            {BOOK_THEMES.map((t) => (
              <label key={t.id} className={f.theme === t.id ? "on" : ""}>
                <input type="radio" name="theme" checked={f.theme === t.id} onChange={() => set({ theme: t.id })} />
                <span className="pb-cover">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.cover} width={1000} height={703} alt="" />
                  <i>{f.name.trim() || "ชื่อบนปก"}</i>
                </span>
                <b>{t.name}</b>
                <small>{t.detail}</small>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="pb-fields">
          <label>
            ชื่อบนปก เช่น คุณมูมู่
            <input value={f.name} maxLength={COVER_NAME_MAX} onChange={(e) => set({ name: e.target.value })} />
          </label>
          <label>
            วันเกิด (ค.ศ.)
            <input type="date" min="1920-01-01" value={f.birthDate} onChange={(e) => set({ birthDate: e.target.value })} />
          </label>
          <label>
            เวลาเกิด
            <input type="time" value={f.timeUnknown ? "" : f.birthTime} disabled={f.timeUnknown} onChange={(e) => set({ birthTime: e.target.value })} />
          </label>
          <label>
            เพศกำเนิด
            <select value={f.gender} onChange={(e) => set({ gender: e.target.value })}>
              <option value="">เลือก</option>
              <option value="female">หญิง</option>
              <option value="male">ชาย</option>
            </select>
          </label>
          <label className="pb-check">
            <input type="checkbox" checked={f.timeUnknown} onChange={(e) => set({ timeUnknown: e.target.checked })} /> ไม่ทราบเวลาเกิด
          </label>
        </div>
        <button disabled={busy || !complete}>{busy ? "กำลังส่ง" : `สร้างเล่ม ธีม ${f.theme}`}</button>
        <p className="pb-hint">เล่มเดียวกับที่ลูกค้าหน้าบ้านได้ 448 หน้า ใช้เวลาราว 11 นาที ปิดหน้านี้ได้ระหว่างรอ</p>
      </form>

      {err ? <p className="pb-err" role="alert">{err}</p> : null}
      {!workerConfigured ? <p className="pb-err" role="alert">เซิร์ฟเวอร์นี้ยังไม่ได้ตั้ง PLANNER_WORKER_SECRET เล่มที่สั่งจะรอคิวจนกว่าจะตั้งค่าและเปิดเครื่องสร้างเล่ม</p> : null}

      <section className="pb-card">
        <h2>เล่มล่าสุด</h2>
        {books === null ? <p className="pb-hint">กำลังโหลด</p> : books.length === 0 ? <p className="pb-hint">ยังไม่มีเล่มที่สั่งจากหลังบ้าน</p> : null}
        <ul>
          {books?.map((b) => (
            <li key={b.id}>
              <div>
                <b>{b.name}</b>
                <span>
                  ธีม {b.theme} · เกิด {thaiDate(b.birthDate)} {b.birthTime ? `${b.birthTime} น.` : "ไม่ทราบเวลา"} · สั่ง {thaiDate(b.createdAt, true)}
                </span>
                <span className={b.status === "FAILED" || b.stalled ? "pb-err" : ""}>{statusText(b)}</span>
                {b.status === "BUILDING" ? <progress max={100} value={b.progress} /> : null}
              </div>
              {b.status === "READY" ? (
                <button type="button" onClick={() => void download(b.id)}>
                  ดาวน์โหลด PDF
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

const CSS = `
.pb { display: grid; gap: 14px; color: #1f2a44; font-size: 14px; }
.pb-card { background: #fff; border-radius: 12px; padding: 16px; display: grid; gap: 16px; margin: 0; }
.pb fieldset { border: 0; padding: 0; margin: 0; } .pb legend, .pb h2 { font-size: 15px; font-weight: 700; margin: 0 0 8px; padding: 0; }
.pb-themes { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 340px)); gap: 12px; }
.pb-themes label { position: relative; display: grid; gap: 4px; padding: 10px; border: 2px solid #dbe1ec; border-radius: 12px; cursor: pointer; }
.pb-themes label.on { border-color: #2c4fa1; background: #f1f5ff; }
.pb-themes input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; z-index: 1; } .pb-themes label:focus-within { outline: 3px solid #9db7f0; }
.pb-themes small { color: #475569; font-size: 13px; }
.pb-cover { position: relative; display: block; overflow: hidden; border-radius: 8px; container-type: inline-size; }
.pb-cover img { display: block; width: 100%; height: auto; }
.pb-cover i { position: absolute; left: 31%; width: 38%; top: 87.2%; height: 6.8%; display: flex; align-items: center; justify-content: center; overflow: hidden; white-space: nowrap; font: 700 3.1cqw/1 system-ui, sans-serif; color: #15142a; }
.pb-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; align-items: end; }
.pb-fields label { display: grid; gap: 4px; font-size: 13px; color: #334155; }
.pb-fields input:not([type=checkbox]), .pb-fields select { box-sizing: border-box; width: 100%; height: 40px; padding: 0 10px; border: 1px solid #94a3b8; border-radius: 8px; font-size: 14px; background: #fff; }
.pb-fields input:disabled { background: #eef1f6; } .pb-fields .pb-check { display: flex; align-items: center; gap: 8px; height: 40px; }
.pb button { justify-self: start; min-height: 40px; padding: 0 18px; border: 0; border-radius: 10px; background: #2c4fa1; color: #fff; font-size: 14px; font-weight: 700; cursor: pointer; }
.pb button:disabled { opacity: .5; cursor: default; }
.pb-hint { margin: 0; color: #475569; } .pb-err { margin: 0; color: #b91c1c; }
.pb ul { list-style: none; margin: 0; padding: 0; } .pb li { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; padding: 12px 0; border-top: 1px solid #e2e8f0; }
.pb li > div { display: grid; gap: 2px; min-width: 0; flex: 1 1 260px; } .pb li span { font-size: 13px; } .pb progress { width: 100%; max-width: 320px; }
`;
