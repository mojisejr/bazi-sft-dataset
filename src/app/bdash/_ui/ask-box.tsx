"use client";
// ช่องถามข้อมูล (CIEL mumate-bdash-ask-001 slice 1): ปุ่มลอยทุกหน้า bdash เปิดเป็นแผงข้าง (มือถือ = แผ่นจากล่าง).
// ส่วนเดียวของ bdash ที่มี JavaScript ฝั่งเครื่อง. บทสนทนาอยู่แค่ในหน้าที่เปิดอยู่ ปิดหรือเปลี่ยนหน้าแล้วหาย.
import { useEffect, useRef, useState } from "react";

type Source = { page: string; from: string; to: string; dates: string };
type Entry = { id: number; question: string; answer?: string; sources?: Source[]; at?: string; error?: string };

const SUGGESTED = ["ช่วงนี้เงินเข้าเท่าไร", "คนกดจ่ายแล้วหลุดตรงไหน", "คนใช้ฟีเจอร์ไหนมากสุด", "คนสมัครใหม่กี่คน", "ตอนนี้ระบบปกติไหม"];
const KEPT_TURNS = 3;

export function AskBox(props: { from: string; to: string; dates: string; maxLength: number; pages: ReadonlyArray<{ path: string; label: string }> }) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [draft, setDraft] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const fab = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const last = useRef<HTMLParagraphElement>(null);
  const waiting = entries.some((e) => e.answer === undefined && e.error === undefined);

  // แผงอยู่นอกเนื้อหาของหน้า จึงปิดการกดและการอ่านออกเสียงของทุกอย่างข้างหลังได้ทั้งก้อน
  useEffect(() => {
    if (!open) return;
    const behind = root.current?.parentElement?.querySelector<HTMLElement>("[data-ask-behind]");
    const button = fab.current;
    if (behind) behind.inert = true;
    close.current?.focus({ preventScroll: true }); // ไม่โฟกัสช่องพิมพ์ แป้นพิมพ์บนมือถือจะบังคำถามแนะนำ
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.isComposing) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (behind) behind.inert = false;
      requestAnimationFrame(() => button?.focus({ preventScroll: true }));
    };
  }, [open]);

  useEffect(() => {
    if (open) last.current?.scrollIntoView({ block: "start" });
  }, [entries, open]);

  async function ask(text: string) {
    const question = text.trim();
    if (!question || waiting) return;
    const id = entries.length;
    const turns = entries.flatMap((e) => (e.answer ? [{ question: e.question, answer: e.answer }] : [])).slice(-KEPT_TURNS);
    setDraft("");
    // ปุ่มคำถามแนะนำหายไปตอนรอ จึงย้ายโฟกัสมาที่แผง ไม่ให้หลุดออกไป
    if (!(document.activeElement instanceof HTMLInputElement)) panel.current?.focus({ preventScroll: true });
    setEntries((all) => [...all, { id, question }]);
    const result = await send({ question, turns, from: props.from, to: props.to });
    setEntries((all) => all.map((e) => (e.id === id ? { ...e, ...result } : e)));
  }

  return (
    <div ref={root} className="bd-ask">
      <button ref={fab} type="button" className="ask-fab" aria-haspopup="dialog" hidden={open} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
          <path d="M9 11h.01M12 11h.01M15 11h.01" />
        </svg>
        ถามข้อมูล
      </button>
      {open ? (
        <>
          <div className="ask-scrim" onClick={() => setOpen(false)} />
          <section ref={panel} tabIndex={-1} className="ask-panel" role="dialog" aria-modal="true" aria-labelledby="ask-title">
            <header>
              <div>
                <h2 id="ask-title">ถามข้อมูลธุรกิจ</h2>
                <p>
                  อ่านอย่างเดียว · ช่วง <span className="num">{props.dates}</span>
                </p>
              </div>
              <button ref={close} type="button" className="ask-x" onClick={() => setOpen(false)}>
                ปิด
              </button>
            </header>
            <div className="ask-body" aria-live="polite">
              {entries.map((e, i) => (
                <div key={e.id} className="ask-turn">
                  <p ref={i === entries.length - 1 ? last : undefined} className="ask-q">
                    {e.question}
                  </p>
                  <AnswerCard entry={e} pages={props.pages} />
                </div>
              ))}
              {waiting ? null : (
                <div className="ask-chips" role="group" aria-label="คำถามแนะนำ">
                  {SUGGESTED.filter((s) => !entries.some((e) => e.question === s)).map((s) => (
                    <button key={s} type="button" onClick={() => void ask(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <footer>
              <form
                className="ask-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void ask(draft);
                }}
              >
                <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={props.maxLength} placeholder="พิมพ์คำถาม" aria-label="คำถาม" autoComplete="off" enterKeyHint="send" />
                <button type="submit" disabled={waiting || !draft.trim()}>
                  ถาม
                </button>
              </form>
              <p className="ask-note">ตอบจากข้อมูลรวมของระบบ ไม่มีข้อมูลรายคน อย่าพิมพ์ชื่อหรือเบอร์ลูกค้า</p>
            </footer>
          </section>
        </>
      ) : null}
    </div>
  );
}

function AnswerCard({ entry, pages }: { entry: Entry; pages: ReadonlyArray<{ path: string; label: string }> }) {
  if (entry.error !== undefined) return <p className="ask-a ask-wait">{entry.error}</p>;
  if (entry.answer === undefined) return <p className="ask-a ask-wait">กำลังอ่านข้อมูล…</p>;
  const [lead, ...rest] = entry.answer.split("\n").filter((line) => line.trim());
  return (
    <div className="ask-a">
      <p className="lead">{lead}</p>
      {rest.map((line, i) => (
        <p key={i}>{line}</p>
      ))}
      <div className="ask-src">
        <span>
          ตอบเมื่อ <span className="num">{entry.at}</span> น. · ข้อมูลอาจช้าได้ 10 นาที
        </span>
        {entry.sources?.map((s) => {
          const page = pages.find((p) => p.path === s.page);
          return page ? (
            <a key={`${s.page}${s.from}${s.to}`} href={`${s.page}?from=${s.from}&to=${s.to}`} target="_blank" rel="noopener">
              เปิดหน้า{page.label} <span className="num">{s.dates}</span> ›
            </a>
          ) : null;
        })}
      </div>
    </div>
  );
}

async function send(body: object): Promise<Pick<Entry, "answer" | "sources" | "at" | "error">> {
  try {
    const res = await fetch("/bdash/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.status === 401) return { error: "หมดเวลาเข้าใช้ โหลดหน้านี้ใหม่แล้วใส่รหัสอีกครั้ง" };
    const data = (await res.json()) as { answer?: string; sources?: Source[]; error?: string };
    if (!res.ok || !data.answer) return { error: data.error ?? "ตอบไม่ได้ในตอนนี้" };
    const at = new Date().toLocaleTimeString("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit", hour12: false });
    return { answer: data.answer, sources: data.sources ?? [], at };
  } catch {
    return { error: "ต่อระบบไม่ได้ ลองใหม่อีกครั้ง" };
  }
}
