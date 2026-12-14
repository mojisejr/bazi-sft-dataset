"use client";

/**
 * /ops/planner — แพลนเนอร์ tailor made (MU MY PLAN) สำหรับพิมพ์ (2026-12-10)
 * แอดมินกรอก ชื่อ/วันเกิด/เวลา/เพศ → engine คำนวณ → เรนเดอร์ทั้งเล่ม A4 แนวนอน → "พิมพ์ / บันทึก PDF"
 * คุณภาพพิมพ์: ตัวอักษรเป็นเวกเตอร์ (ฟอนต์ฝังใน PDF) ไม่แตกทุกขนาด · พื้นหลังใส่รูปจาก Canva ได้ที่
 * public/planner/bg/<ชื่อแบบหน้า>.png (3508×2480 = 300 dpi) — ไม่มีไฟล์ก็ใช้พื้นหลังที่วาดด้วย CSS แทน
 */
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";

import type { PlannerData, PlannerDay, PlannerMonth } from "@/lib/planner/build-planner";

const MONTH_EN = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
const MONTH_SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTH_TH = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const WD = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const TAB_COLORS = ["#fbd3dc", "#fde2c4", "#e9d7fb", "#d7e3fb", "#d9f2ea", "#f6f0c4", "#fbd3dc", "#fde2c4", "#e9d7fb", "#d7e3fb", "#d9f2ea", "#f6f0c4"];

/** ความหมาย 12 ช่วงชีวิต (ข้อความจากแบบเล่ม Canva) */
const STAGE_MEANING: Record<string, string> = {
  ก่อเกิด: "ช่วงเริ่มก่อตัว ความคิดหรือโอกาสใหม่เพิ่งเกิด ยังต้องใช้เวลาให้เติบโต",
  บ่มเพาะ: "ช่วงสะสมและหล่อเลี้ยง เรียนรู้ เก็บแรง เตรียมความพร้อมก่อนออกตัว",
  พัฒนา: "ช่วงเติบโต เริ่มเห็นความก้าวหน้า เหมาะลงมือทำสิ่งใหม่",
  คงที่: "ช่วงทรงตัว ยังไม่นิ่งเต็มที่ ควรประคองจังหวะและปรับตัวให้เข้าที่",
  บัณฑิต: "ช่วงได้ความรู้และการยอมรับ เหมาะพัฒนาฝีมือ เรียนต่อ สร้างชื่อ",
  ตำแหน่ง: "ช่วงมั่นคงในหน้าที่การงาน มีบทบาทและตำแหน่งชัดเจน",
  อำนาจ: "ช่วงพีคสูงสุด มีพลังและอำนาจตัดสินใจเต็มที่ แต่ระวังความประมาท",
  เสื่อมถอย: "ช่วงพลังเริ่มลด ควรรักษาสิ่งที่มี ไม่ขยายเกินตัว",
  แปรเปลี่ยน: "ช่วงมีความเปลี่ยนแปลง ดูแลสุขภาพและปรับแผนให้ยืดหยุ่น",
  สูญเสีย: "ช่วงต้องระวังการเสียหาย ปล่อยวางสิ่งที่ไม่ใช่ ตั้งรับให้มั่น",
  สะสาง: "ช่วงเก็บกวาดสิ่งค้างคา ทบทวนตัวเอง ระวังการหลงทางหรือลุ่มหลง",
  สูญสิ้น: "ช่วงจบรอบเก่า สิ่งเดิมสิ้นสุดลงเพื่อเตรียมเริ่มรอบใหม่",
};

const clean = (s: string | null | undefined) =>
  (s ?? "")
    .replace(/\*\*/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
const paras = (s: string | null | undefined, max = 6) =>
  clean(s)
    .split(/\n{2,}/)
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, max);
const pctColor = (p: number | null) => (p == null ? "#9aa3b2" : p >= 65 ? "#0f9d58" : p >= 50 ? "#43a047" : p >= 40 ? "#f29d38" : "#e5484d");

// ───────────────────────── layout pieces ─────────────────────────

function Page({ bg, children, month }: { bg: string; children: ReactNode; month?: number }) {
  return (
    <section className="pl-page" style={{ "--bg": `url(/planner/bg/${bg}.png)` } as CSSProperties}>
      <div className="pl-book">
        <div className="pl-top-tabs">
          <span>พื้นดวง</span>
          <span>มูเสริมดวง</span>
          <span>คำแนะนำ</span>
        </div>
        <div className="pl-side-tabs">
          <span className={month === 0 ? "on" : ""}>YEAR</span>
          {MONTH_SHORT.map((m, i) => (
            <span key={m} className={month === i + 1 ? "on" : ""} style={{ background: TAB_COLORS[i] }}>
              {m}
            </span>
          ))}
          <span>NOTE</span>
        </div>
        <div className="pl-spread">{children}</div>
      </div>
    </section>
  );
}

const Half = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => (
  <div className="pl-half" style={style}>
    {children}
  </div>
);
const Card = ({ title, children, style }: { title?: ReactNode; children: ReactNode; style?: CSSProperties }) => (
  <div className="pl-card" style={style}>
    {title ? <h4>{title}</h4> : null}
    {children}
  </div>
);
const Lines = ({ n, dots }: { n: number; dots?: boolean }) => (
  <div className={dots ? "pl-dots" : "pl-lines"} style={{ height: `${n * 9}mm` }} />
);

function Mark({ mark }: { mark: PlannerDay["mark"] }) {
  if (mark === "star") return <span className="pl-star">★</span>;
  if (mark === "diamond") return <span className="pl-dia">◆</span>;
  return null;
}

function monthGrid(year: number, m: number) {
  const first = new Date(Date.UTC(year, m - 1, 1)).getUTCDay();
  const total = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const cells: (number | null)[] = Array(first).fill(null);
  for (let d = 1; d <= total; d += 1) cells.push(d);
  while (cells.length % 7) cells.push(null);
  return cells;
}

// ───────────────────────── pages ─────────────────────────

function Cover({ d }: { d: PlannerData }) {
  return (
    <section className="pl-page pl-cover" style={{ "--bg": "url(/planner/bg/cover.png)" } as CSSProperties}>
      <div className="pl-cover-in">
        <div className="pl-cover-cn">计划本</div>
        <div className="pl-cover-title">MU MY PLAN</div>
        <div className="pl-cover-sub">วางแผนตรงดวง ปั้นเป้าหมายให้เป็นจริง</div>
        <div className="pl-cover-year">{d.year}</div>
        <div className="pl-cover-name">คุณ{d.name}</div>
      </div>
    </section>
  );
}

function Letter({ d }: { d: PlannerData }) {
  return (
    <section className="pl-page pl-letter" style={{ "--bg": "url(/planner/bg/letter.png)" } as CSSProperties}>
      <div className="pl-letter-card">
        <div className="pl-eyebrow">WELCOME TO YOUR PLANNER</div>
        <h2>จดหมายถึง คุณ{d.name}</h2>
        <hr />
        <p>
          <b>
            ยินดีต้อนรับสู่ปี {d.yearBE} {d.yearGanzhi}
          </b>
          <br />
          แพลนเนอร์เล่มนี้ทำขึ้นเพื่อคุณคนเดียว
          <br />
          ทุกหน้า ทุกเดือน จึงเป็นคำแนะนำที่มีไว้สำหรับคุณเท่านั้น
        </p>
        <p>
          ให้สมุดเล่มนี้เป็นเพื่อนคู่ใจตลอดทั้งปี บอกช่วงที่ควรเร่ง
          <br />
          ช่วงที่ควรพัก และสิ่งที่ควรดูแลเป็นพิเศษในแต่ละเดือน
        </p>
        <p>
          ทุกปีมีทั้งช่วงที่ลมส่งและช่วงที่ต้องประคอง
          <br />
          ไม่มีช่วงไหนผิด ขอเพียงรู้จังหวะ แล้วค่อย ๆ ก้าวไปทีละก้าว
        </p>
        <p>ด้วยความปรารถนาดี</p>
        <div className="pl-seal">Mumate</div>
      </div>
    </section>
  );
}

function ChartA({ d }: { d: PlannerData }) {
  return (
    <Page bg="chart" month={0}>
      <Half>
        <div className="pl-head">YOUR BIRTH CHART</div>
        <Card title={`คุณธาตุ${d.element}`}>
          <p className="pl-tag">{d.tagline}</p>
        </Card>
        <Card title="บุคลิกพื้นฐาน">
          {paras(d.personality, 1).map((p, i) => (
            <p key={i} className="pl-clamp8">
              {p}
            </p>
          ))}
        </Card>
        <Card title="สีมงคล · สิ่งศักดิ์สิทธิ์">
          <p>
            <b>สีมงคลเฉพาะคุณ:</b> {d.luckyColors || "-"}
          </p>
          <p>
            <b>เทพประจำตัว:</b> {d.deity ?? "-"}
          </p>
        </Card>
      </Half>
      <Half>
        <div className="pl-head">YOUR BIRTH CHART</div>
        <Card title="นิสัยเฉพาะตน">
          {paras(d.habit, 2).map((p, i) => (
            <p key={i} className="pl-clamp7">
              {p}
            </p>
          ))}
        </Card>
        <Card title="จุดแข็ง - จุดอ่อน 5 ด้าน">
          <ul className="pl-ul">
            {d.nisai5.map((n) => (
              <li key={n.element}>
                <b>{n.element}</b> {clean(n.text)}
              </li>
            ))}
          </ul>
        </Card>
      </Half>
    </Page>
  );
}

function ChartB({ d }: { d: PlannerData }) {
  const cautions = d.cautions.flatMap((c) => paras(c, 3)).slice(0, 3);
  return (
    <Page bg="chart" month={0}>
      <Half>
        <div className="pl-head">YOUR BIRTH CHART</div>
        <Card title="ความรัก">
          {paras(d.love, 1).map((p, i) => (
            <p key={i} className="pl-clamp6">
              {p}
            </p>
          ))}
        </Card>
        <Card title="ข้อควรระวัง">
          <ul className="pl-ul">
            {(cautions.length ? cautions : ["-"]).map((c, i) => (
              <li key={i} className="pl-clamp4">
                {c}
              </li>
            ))}
          </ul>
        </Card>
      </Half>
      <Half>
        <div className="pl-head">YOUR BIRTH CHART</div>
        <Card title={`อาชีพ / ธุรกิจที่ส่งเสริมคุณ`}>
          <div className="pl-chips">
            {d.careers.map((c) => (
              <span key={c}>{c}</span>
            ))}
          </div>
        </Card>
        <Card title="ธาตุที่ช่วยเสริมดวง">
          <p>{d.favorable.join(" · ") || "-"}</p>
        </Card>
      </Half>
    </Page>
  );
}

function YearLife({ d }: { d: PlannerData }) {
  const stages = Object.keys(STAGE_MEANING);
  return (
    <Page bg="chart" month={0}>
      <Half>
        <div className="pl-head">เส้นทางชีวิต (LIFE PATH)</div>
        <Card title={d.lifeStageNow ? `ช่วงปัจจุบัน ${d.lifeStageNow}` : "เส้นทางชีวิต"}>
          <div className="pl-life">
            {d.lifePath.map((x) => (
              <div key={x.label} className={x.current ? "on" : ""}>
                <b>{x.stage}</b>
                <small>{x.label}</small>
              </div>
            ))}
          </div>
        </Card>
        <Card title="ความหมายแต่ละช่วง">
          <ul className="pl-ul pl-small">
            {stages.map((s) => (
              <li key={s}>
                <b>{s}</b> — {STAGE_MEANING[s]}
              </li>
            ))}
          </ul>
        </Card>
      </Half>
      <Half>
        <div className="pl-head">ปีจร (รายปี)</div>
        <div className="pl-years">
          {d.annual.map((y) => (
            <div key={y.year} className={y.current ? "on" : ""}>
              <small>{y.current ? "ปีนี้" : ""}</small>
              <b>{y.year}</b>
              <span>พ.ศ. {y.yearBE}</span>
              <div className="pl-gz">
                {y.stem}
                <br />
                {y.branch}
              </div>
              <span>{y.stage}</span>
              <span>อายุ {y.age} ปี</span>
            </div>
          ))}
        </div>
        <Card title="ภาพรวมปีนี้ของคุณ">
          {clean(d.annualText)
            .split("\n")
            .filter(Boolean)
            .slice(0, 6)
            .map((l, i) => (
              <p key={i}>{l.replace(/^•\s*/, "")}</p>
            ))}
        </Card>
      </Half>
    </Page>
  );
}

function Worship({ d }: { d: PlannerData }) {
  const Item = ({ i, x }: { i: number; x: PlannerData["worshipOpen"][number] }) => (
    <li>
      <b>
        {i}. {x.name}
      </b>
      <br />
      <span className="pl-muted">
        {x.deity} · {x.location}
      </span>
      <br />
      {x.tip}
    </li>
  );
  return (
    <Page bg="worship" month={0}>
      <Half>
        <div className="pl-title">มูเสริมดวง &amp; กันจุดอ่อน</div>
        <p className="pl-center pl-muted">เฉพาะคุณ ไหว้เสริมเรื่องดีให้ปังขึ้น และไหว้กันจุดระวังให้เบาที่สุด ในปี {d.yearBE}</p>
        <Card title="ไหว้เปิดทางเรื่องดี">
          <ol className="pl-ol">
            {d.worshipOpen.map((x, i) => (
              <Item key={x.name} i={i + 1} x={x} />
            ))}
          </ol>
        </Card>
      </Half>
      <Half>
        <Card title="ไหว้กันเรื่องสะดุด">
          <ol className="pl-ol">
            {d.worshipGuard.map((x, i) => (
              <Item key={x.name} i={i + 1} x={x} />
            ))}
          </ol>
        </Card>
        <Card title="เทพประจำตัวของคุณ">
          <p>{d.deity ?? "-"}</p>
        </Card>
      </Half>
    </Page>
  );
}

function HowTo() {
  return (
    <Page bg="howto" month={0}>
      <Half>
        <div className="pl-title">วิธีใช้งานปฏิทินแพลนเนอร์</div>
        <Card title="1. สัญลักษณ์ในปฏิทิน">
          <p>
            <span className="pl-star">★</span> วันฤกษ์ดี / มงคลสำหรับคุณ (คะแนน 65% ขึ้นไป)
          </p>
          <p>
            <span className="pl-dia">◆</span> วันที่ต้องระมัดระวัง (คะแนน 30% ลงมา หรือวันชง)
          </p>
          <p>
            <b style={{ color: pctColor(70) }}>%</b> ตัวเลขมุมช่องวัน = ระดับจังหวะของวันนั้นสำหรับคุณ
          </p>
        </Card>
      </Half>
      <Half>
        <Card title="2. วิธีอ่านข้อมูลในช่องวันที่">
          <ul className="pl-ul">
            <li>
              <b>เลขวันที่ + เปอร์เซ็นต์:</b> บอกลำดับวันและระดับคะแนนของวันนั้น
            </li>
            <li>
              <b>สีเสื้อ:</b> สีมงคลที่แนะนำในวันนั้น
            </li>
            <li>
              <b>กิจกรรมแนะนำ:</b> กิจกรรมที่เข้ากับจังหวะของวัน ใช้ร่วมกับ % เพื่อความราบรื่น
            </li>
          </ul>
        </Card>
        <Card title="3. ใช้คู่กับแอป Mumate">
          <p>เช็กดวงรายวันแบบละเอียด ทิศมงคล เวลามงคล และคุยกับเสี่ยวมู่ได้ทุกวันในแอป Mumate</p>
        </Card>
      </Half>
    </Page>
  );
}

function YearCalendar({ d }: { d: PlannerData }) {
  return (
    <Page bg="year" month={0}>
      <div className="pl-full">
        <div className="pl-title">
          CALENDAR {d.year}{" "}
          <small className="pl-muted">
            <span className="pl-star">★</span> วันฤกษ์ดี · <span className="pl-dia">◆</span> วันต้องระวัง
          </small>
        </div>
        <div className="pl-year-grid">
          {d.months.map((mo) => (
            <div key={mo.m} className="pl-mini">
              <b>{MONTH_EN[mo.m - 1]}</b>
              <div className="pl-mini-grid">
                {WD.map((w) => (
                  <i key={w}>{w.slice(0, 2)}</i>
                ))}
                {monthGrid(d.year, mo.m).map((c, i) => {
                  const day = c ? mo.days[c - 1] : null;
                  return (
                    <span key={i} className={day?.mark ?? ""}>
                      {c ?? ""}
                    </span>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Page>
  );
}

function MonthCalendar({ d, mo }: { d: PlannerData; mo: PlannerMonth }) {
  const cells = monthGrid(d.year, mo.m);
  return (
    <Page bg="month" month={mo.m}>
      <div className="pl-full">
        <div className="pl-month-head">
          <span className="pl-ribbon">
            {MONTH_EN[mo.m - 1]} {d.year}
          </span>
          <span>
            <span className="pl-star">★</span> วันฤกษ์ดี / มงคล สำหรับคุณ
          </span>
          <span>
            <span className="pl-dia">◆</span> วันที่ต้องระมัดระวัง
          </span>
        </div>
        <div className="pl-cal">
          {WD.map((w) => (
            <i key={w}>{w}</i>
          ))}
          {cells.map((c, i) => {
            const day = c ? mo.days[c - 1] : null;
            return (
              <div key={i} className={`pl-cell ${day?.mark ?? ""}`} style={{ height: `${(150 - 8) / (cells.length / 7)}mm` }}>
                {day ? (
                  <>
                    <div className="pl-cell-top">
                      <span className="pl-dnum">
                        <Mark mark={day.mark} />
                        {day.d}
                      </span>
                      <b style={{ color: pctColor(day.pct) }}>{day.pct == null ? "" : `${Math.round(day.pct)}%`}</b>
                    </div>
                    {day.shirt.length ? <div className="pl-shirt">เสื้อ: {day.shirt.join(" · ")}</div> : null}
                    {day.activities.map((a, ai) => (
                      <div key={ai} className="pl-act">
                        • {a}
                      </div>
                    ))}
                  </>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </Page>
  );
}

function MonthOverview({ d, mo }: { d: PlannerData; mo: PlannerMonth }) {
  return (
    <Page bg="month-overview" month={mo.m}>
      <Half>
        <div className="pl-ribbon pl-ribbon-c">
          {MONTH_EN[mo.m - 1]} {d.year}
        </div>
        <Card title="สิ่งที่ควรทำ">
          <ul className="pl-check">
            {mo.doList.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </Card>
        <Card title="สิ่งที่ควรเลี่ยง">
          <ul className="pl-cross">
            {mo.avoidList.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </Card>
      </Half>
      <Half>
        <div className="pl-two">
          <Card title="Goals of this month" style={{ background: "#eefbe7", minHeight: "70mm" }}>
            {null}
          </Card>
          <Card title="Focus on" style={{ background: "#f5efff", minHeight: "70mm" }}>
            {null}
          </Card>
        </div>
        <Card title="Notes">
          <Lines n={6} dots />
        </Card>
      </Half>
    </Page>
  );
}

function WeekPage({ mo }: { mo: PlannerMonth }) {
  return (
    <Page bg="week" month={mo.m}>
      <Half>
        <div className="pl-title-l">THIS WEEK</div>
        {WD.map((w) => (
          <div key={w} className="pl-weekrow">
            <b>{w}</b>
            <Lines n={1} />
          </div>
        ))}
      </Half>
      <Half>
        <div className="pl-two">
          <Card title="Priorities">
            <Lines n={5} />
          </Card>
          <Card title="Reminder">
            <Lines n={5} />
          </Card>
        </div>
        <Card title="Notes">
          <Lines n={4} />
        </Card>
        <Card title="Next Week">
          <Lines n={2} />
        </Card>
      </Half>
    </Page>
  );
}

function DailyPage({ d, mo }: { d: PlannerData; mo: PlannerMonth }) {
  return (
    <Page bg="daily" month={mo.m}>
      <Half>
        <div className="pl-title-l">
          ____ {MONTH_EN[mo.m - 1]} {d.year}
        </div>
        <div className="pl-two">
          <Card title="Schedule">
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i} className="pl-hour">
                {String(7 + i).padStart(2, "0")}:00
              </div>
            ))}
          </Card>
          <Card title="Top Priorities">
            <Lines n={4} />
            <h4>To Do List</h4>
            <Lines n={6} />
          </Card>
        </div>
      </Half>
      <Half>
        <Card title="Note">
          <Lines n={8} />
        </Card>
        <div className="pl-two">
          <Card title="Gratitude">
            <Lines n={3} />
          </Card>
          <Card title="Mood of the Day">
            <p style={{ fontSize: "16pt", letterSpacing: "4mm" }}>☺ ☻ ☹ ✿ ☼</p>
          </Card>
        </div>
      </Half>
    </Page>
  );
}

function ManifestPage({ mo }: { mo: PlannerMonth }) {
  return (
    <Page bg="manifest" month={mo.m}>
      <Half>
        <div className="pl-title-l">MANIFESTATION</div>
        <Card title="3 Things I'm Manifesting Today">
          <Lines n={3} />
        </Card>
        <Card title="Today I am grateful for">
          <Lines n={3} />
        </Card>
        <Card title="Action Steps">
          <Lines n={3} />
        </Card>
      </Half>
      <Half>
        <Card title="เป้าหมายของฉัน">
          <Lines n={5} />
        </Card>
        <Card title="ฉันเชื่อว่า…">
          <Lines n={5} />
        </Card>
      </Half>
    </Page>
  );
}

function ReviewPage({ d, mo }: { d: PlannerData; mo: PlannerMonth }) {
  return (
    <Page bg="review" month={mo.m}>
      <Half>
        <div className="pl-title-l">
          MONTHLY REVIEW · {MONTH_TH[mo.m - 1]} {d.yearBE}
        </div>
        <div className="pl-two">
          <Card title="This Month I Learned">
            <Lines n={6} />
          </Card>
          <Card title="I Appreciate">
            <Lines n={6} />
          </Card>
        </div>
      </Half>
      <Half>
        <Card title="Next Month I Will">
          <Lines n={6} />
        </Card>
        <Card title="Habit Tracker">
          <div className="pl-habit">
            {Array.from({ length: 5 * 32 }, (_, i) => (
              <span key={i} className={i % 32 === 0 ? "lbl" : ""} />
            ))}
          </div>
        </Card>
      </Half>
    </Page>
  );
}

function NotesPage({ month }: { month?: number }) {
  return (
    <Page bg="notes" month={month}>
      <Half>
        <div className="pl-title-l">DAILY NOTES</div>
        <Lines n={15} dots />
      </Half>
      <Half>
        <Lines n={16} dots />
      </Half>
    </Page>
  );
}

function Book({ d }: { d: PlannerData }) {
  return (
    <div className="pl-root">
      <Cover d={d} />
      <Letter d={d} />
      <ChartA d={d} />
      <ChartB d={d} />
      <YearLife d={d} />
      <Worship d={d} />
      <HowTo />
      <YearCalendar d={d} />
      {d.months.map((mo) => (
        <div key={mo.m}>
          <MonthCalendar d={d} mo={mo} />
          <MonthOverview d={d} mo={mo} />
          <WeekPage mo={mo} />
          <DailyPage d={d} mo={mo} />
          <ManifestPage mo={mo} />
          <ReviewPage d={d} mo={mo} />
          <NotesPage month={mo.m} />
        </div>
      ))}
      <NotesPage />
    </div>
  );
}

// ───────────────────────── admin shell ─────────────────────────

/** สถานะงานสร้างเล่มแบบ Canva (status.json ของ planner-canva/book.js) */
type BookJob = {
  id: string;
  state: "running" | "done" | "failed";
  stage: string;
  done: number;
  total: number;
  name?: string;
  pdf?: string | null;
  error?: string | null;
  warnings?: string[];
  verify?: { pages: number; over: number; list: string[] } | null;
};
const BOOK_STAGE: Record<string, string> = { start: "กำลังเริ่ม", data: "1/4 คำนวณดวงและเขียนคำแนะนำ (1–2 นาที)", remark: "2/4 ใส่เครื่องหมายวัน", pdf: "3/4 พิมพ์ PDF", verify: "4/4 ตรวจทุกหน้า" };

export default function PlannerAdminPage() {
  const [secret, setSecret] = useState<string | null>(null);
  const [login, setLogin] = useState({ username: "", password: "" });
  const [form, setForm] = useState({ name: "", birthDate: "", birthTime: "", gender: "female", year: "2027", useAi: true });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [data, setData] = useState<PlannerData | null>(null);

  useEffect(() => {
    // dev only: /ops/planner?sample=1 โหลดเล่มตัวอย่างจาก public/planner/sample.json (ไม่ต้องล็อกอิน) ไว้ตรวจหน้าตา
    if (process.env.NODE_ENV !== "production" && new URLSearchParams(window.location.search).has("sample")) {
      void fetch("/planner/sample.json").then((r) => r.json()).then((j: PlannerData) => setData(j)).catch(() => undefined);
    }
    try {
      // อ่าน localStorage ได้หลัง mount เท่านั้น (SSR ไม่มี) — set ครั้งเดียว
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSecret(localStorage.getItem("ops_secret") ?? (process.env.NODE_ENV !== "production" ? "local" : null)); // บนเครื่องตัวเองไม่ต้องล็อกอิน (API ยอมรับ localhost ตอน dev)
    } catch {
      setSecret(null);
    }
  }, []);

  // เล่มแบบ Canva (448 หน้า): สร้างเป็นงานเบื้องหลังบนเครื่องนี้ผ่าน /api/ops/planner/book — ปุ่มแสดงเฉพาะเมื่อเครื่องนี้สร้างได้
  const [canvaOk, setCanvaOk] = useState(false);
  const [job, setJob] = useState<BookJob | null>(null);
  const jobRunning = job?.state === "running";
  const jobId = job?.id;

  useEffect(() => {
    if (!secret) return;
    void fetch("/api/ops/planner/book", { headers: { "x-ops-secret": secret } })
      .then((r) => r.json())
      .then((j: { available?: boolean }) => setCanvaOk(Boolean(j.available)))
      .catch(() => undefined);
    // กลับมาดูงานที่ค้างอยู่ได้หลังรีเฟรชหน้า
    const last = localStorage.getItem("planner_book_job");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (last) setJob({ id: last, state: "running", stage: "start", done: 0, total: 0 });
  }, [secret]);

  useEffect(() => {
    if (!secret || !jobId || !jobRunning) return;
    const t = setInterval(() => {
      void fetch(`/api/ops/planner/book?id=${jobId}`, { headers: { "x-ops-secret": secret } })
        .then((r) => r.json())
        .then((j: BookJob) => (j.state ? setJob(j) : undefined))
        .catch(() => undefined);
    }, 4000);
    return () => clearInterval(t);
  }, [secret, jobId, jobRunning]);

  async function startBook() {
    if (!secret) return;
    setErr(null);
    try {
      const r = await fetch("/api/ops/planner/book", {
        method: "POST",
        headers: { "content-type": "application/json", "x-ops-secret": secret },
        body: JSON.stringify({ name: form.name, birthDate: form.birthDate, birthTime: form.birthTime, gender: form.gender, year: Number(form.year) }),
      });
      const j = (await r.json()) as { id?: string; error?: string };
      if (!r.ok || !j.id) throw new Error(j.error ?? `HTTP ${r.status}`);
      localStorage.setItem("planner_book_job", j.id);
      setJob({ id: j.id, state: "running", stage: "start", done: 0, total: 0, name: form.name });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "เริ่มสร้างเล่มไม่สำเร็จ");
    }
  }

  async function openBookPdf() {
    if (!secret || !job) return;
    const r = await fetch(`/api/ops/planner/book?id=${job.id}&pdf=1`, { headers: { "x-ops-secret": secret } });
    if (!r.ok) return setErr("เปิด PDF ไม่สำเร็จ");
    window.open(URL.createObjectURL(await r.blob()), "_blank");
  }

  const pages = useMemo(() => (data ? 8 + data.months.length * 7 + 1 : 0), [data]);

  async function doLogin() {
    setErr(null);
    const r = await fetch("/api/ops/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(login) });
    const j = (await r.json().catch(() => ({}))) as { secret?: string; error?: string };
    if (!r.ok || !j.secret) return setErr(j.error ?? "เข้าสู่ระบบไม่สำเร็จ");
    try {
      localStorage.setItem("ops_secret", j.secret);
    } catch {
      /* ignore */
    }
    setSecret(j.secret);
  }

  async function generate() {
    if (!secret) return;
    setBusy(true);
    setErr(null);
    setData(null);
    try {
      const r = await fetch("/api/ops/planner", {
        method: "POST",
        headers: { "content-type": "application/json", "x-ops-secret": secret },
        body: JSON.stringify({ ...form, year: Number(form.year) }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
      setData(j as PlannerData);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "สร้างไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  const input: CSSProperties = { padding: "8px 10px", border: "1px solid #cbd5e1", borderRadius: 8, fontSize: 14, width: "100%" };

  return (
    <>
      <style>{CSS}</style>
      <div className="pl-admin">
        <h1>📒 แพลนเนอร์ tailor made (MU MY PLAN)</h1>
        {!secret ? (
          <div className="pl-form">
            <input style={input} placeholder="username" value={login.username} onChange={(e) => setLogin({ ...login, username: e.target.value })} />
            <input style={input} type="password" placeholder="password" value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} />
            <button onClick={doLogin}>เข้าสู่ระบบ</button>
          </div>
        ) : (
          <div className="pl-form">
            <label>
              ชื่อบนเล่ม (ไม่ต้องใส่ “คุณ”)
              <input style={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="กิตติพล" />
            </label>
            <label>
              วันเกิด (ค.ศ.)
              <input style={input} type="date" value={form.birthDate} onChange={(e) => setForm({ ...form, birthDate: e.target.value })} />
            </label>
            <label>
              เวลาเกิด (ไม่ทราบเว้นว่าง)
              <input style={input} type="time" value={form.birthTime} onChange={(e) => setForm({ ...form, birthTime: e.target.value })} />
            </label>
            <label>
              เพศ
              <select style={input} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <option value="female">หญิง</option>
                <option value="male">ชาย</option>
                <option value="unspecified">ไม่ระบุ</option>
              </select>
            </label>
            <label>
              ปีของเล่ม (ค.ศ.)
              <input style={input} type="number" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} />
            </label>
            <label className="pl-checkbox">
              <input type="checkbox" checked={form.useAi} onChange={(e) => setForm({ ...form, useAi: e.target.checked })} /> ใช้ AI เขียน “ควรทำ/ควรเลี่ยง” รายเดือน (~1 บาท/เล่ม)
            </label>
            <button disabled={busy || !form.name || !form.birthDate} onClick={generate}>
              {busy ? "กำลังคำนวณทั้งปี…" : "สร้างเล่ม"}
            </button>
            {canvaOk ? (
              <button className="pl-canva" disabled={jobRunning || !form.name || !form.birthDate} onClick={startBook}>
                {jobRunning ? "กำลังสร้างเล่ม Canva…" : "สร้างเล่มแบบ Canva (448 หน้า ~8 นาที)"}
              </button>
            ) : null}
            {data ? (
              <button className="pl-print" onClick={() => window.print()}>
                🖨 พิมพ์ / บันทึก PDF ({pages} หน้า)
              </button>
            ) : null}
          </div>
        )}
        {err ? <p className="pl-err">{err}</p> : null}
        {job ? (
          <div className="pl-job">
            <b>
              เล่มแบบ Canva{job.name ? ` · คุณ${job.name}` : ""} · งาน {job.id}
            </b>
            {job.state === "running" ? (
              <>
                <span>{BOOK_STAGE[job.stage] ?? job.stage}{job.stage === "pdf" && job.total ? ` ${job.done}/${job.total} หน้า` : ""} — ปิดหน้านี้ได้ งานยังทำต่อ</span>
                <progress max={job.total || 1} value={job.stage === "verify" ? job.total : job.done} />
              </>
            ) : job.state === "done" ? (
              <>
                <span>
                  เสร็จแล้ว · ตรวจ {job.verify?.pages} หน้า ผ่านทั้งหมด · ไฟล์อยู่ที่ {job.pdf}
                </span>
                <button onClick={openBookPdf}>เปิด PDF</button>
              </>
            ) : (
              <>
                <span className="pl-err">ไม่สำเร็จ: {job.error}</span>
                {job.verify?.list?.length ? <pre>{job.verify.list.join("\n")}</pre> : null}
                {job.pdf ? <button onClick={openBookPdf}>เปิด PDF ที่ได้ (ยังไม่ผ่านการตรวจ)</button> : null}
              </>
            )}
            {job.warnings?.map((w) => (
              <span key={w} className="pl-err">
                ⚠ {w}
              </span>
            ))}
          </div>
        ) : null}
        {data ? (
          <p className="pl-hint">
            ตอนบันทึก PDF: เลือก <b>Save as PDF</b> · ขนาดกระดาษ <b>A4 แนวนอน</b> · ระยะขอบ <b>ไม่มี (None)</b> · ติ๊ก <b>Background graphics</b> ·{" "}
            {data.aiUsed ? "คำแนะนำรายเดือนเขียนโดย AI" : "คำแนะนำรายเดือนจากตัวเลขวัน (ไม่ได้ใช้ AI)"}
          </p>
        ) : null}
      </div>
      {data ? <Book d={data} /> : null}
    </>
  );
}

const CSS = `
@font-face { font-family: "PL Sarabun"; src: url(/ylc/fonts/Sarabun-Regular.ttf) format("truetype"); font-weight: 400; }
@font-face { font-family: "PL Sarabun"; src: url(/ylc/fonts/Sarabun-Bold.ttf) format("truetype"); font-weight: 700; }
@font-face { font-family: "PL Display"; src: url(/ylc/fonts/IBMPlexSansThai-Bold.ttf) format("truetype"); font-weight: 700; }
@page { size: 297mm 210mm; margin: 0; }
body { margin: 0; background: #e5e7eb; }
.pl-admin { max-width: 1100px; margin: 0 auto; padding: 16px; font-family: system-ui, sans-serif; }
.pl-admin h1 { font-size: 20px; margin: 0 0 12px; }
.pl-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; align-items: end; background: #fff; padding: 14px; border-radius: 12px; }
.pl-form label { display: grid; gap: 4px; font-size: 13px; color: #334155; }
.pl-form button { padding: 10px 14px; border: 0; border-radius: 10px; background: #2c4fa1; color: #fff; font-size: 14px; cursor: pointer; }
.pl-form button:disabled { opacity: .5; cursor: default; }
.pl-form .pl-print { background: #0f9d58; }
.pl-form .pl-canva { background: #7c3aed; }
.pl-job { display: grid; gap: 6px; background: #fff; padding: 12px 14px; border-radius: 12px; margin-top: 10px; font-size: 14px; }
.pl-job progress { width: 100%; } .pl-job pre { margin: 0; font-size: 12px; max-height: 160px; overflow: auto; }
.pl-job button { justify-self: start; padding: 8px 14px; border: 0; border-radius: 10px; background: #0f9d58; color: #fff; cursor: pointer; }
.pl-checkbox { grid-column: 1 / -1; display: flex !important; gap: 8px; align-items: center; }
.pl-err { color: #b91c1c; } .pl-hint { font-size: 13px; color: #475569; }
.pl-root { display: flex; flex-direction: column; align-items: center; gap: 8mm; padding: 8mm 0; }

.pl-page { width: 297mm; height: 210mm; position: relative; overflow: hidden; box-sizing: border-box; padding: 9mm 9mm 9mm 9mm;
  font-family: "PL Sarabun", sans-serif; color: #1f2a44; font-size: 9pt; line-height: 1.45;
  background: var(--bg) center / cover no-repeat, linear-gradient(135deg, #cfe3ff 0%, #e8dcff 45%, #ffe1ec 100%);
  -webkit-print-color-adjust: exact; print-color-adjust: exact; box-shadow: 0 4px 18px rgba(0,0,0,.12); }
.pl-book { position: absolute; inset: 11mm 12mm 9mm 9mm; background: #fffdf8; border-radius: 4mm; box-shadow: 0 2mm 6mm rgba(60,60,120,.12); }
.pl-top-tabs { position: absolute; top: -7mm; right: 12mm; display: flex; gap: 2mm; }
.pl-top-tabs span { background: #fff; border-radius: 3mm 3mm 0 0; padding: 1.2mm 4mm; font-size: 7.5pt; color: #2c4fa1; }
.pl-side-tabs { position: absolute; top: 2mm; right: -9mm; width: 9mm; display: flex; flex-direction: column; gap: .6mm; }
.pl-side-tabs span { writing-mode: vertical-rl; font-size: 6pt; text-align: center; padding: 1.3mm 0; border-radius: 0 2mm 2mm 0; background: #eef2ff; color: #334; }
.pl-side-tabs span.on { background: #fff !important; font-weight: 700; box-shadow: 0 .5mm 1.5mm rgba(0,0,0,.15); }
.pl-spread { position: absolute; inset: 0; display: flex; }
.pl-half { flex: 1; padding: 8mm 9mm; display: flex; flex-direction: column; gap: 3.5mm; overflow: hidden; }
.pl-half + .pl-half { border-left: .3mm solid #ece6da; }
.pl-full { position: absolute; inset: 0; padding: 7mm 9mm; display: flex; flex-direction: column; }
.pl-card { background: #fff; border-radius: 3mm; padding: 3.5mm 4.5mm; box-shadow: 0 .6mm 2.2mm rgba(40,50,90,.10); }
.pl-card h4 { font-family: "PL Display", sans-serif; font-size: 10.5pt; margin: 0 0 1.5mm; color: #1f2a44; }
.pl-card p { margin: 0 0 1.2mm; }
.pl-head { font-family: "PL Display"; letter-spacing: 1.2mm; text-align: center; color: #b4553a; font-size: 10pt; }
.pl-title { font-family: "PL Display"; font-size: 16pt; text-align: center; margin-bottom: 2mm; }
.pl-title-l { font-family: "PL Display"; font-size: 15pt; }
.pl-tag { font-size: 10pt; color: #475569; }
.pl-muted { color: #64748b; } .pl-center { text-align: center; } .pl-small { font-size: 7.6pt; }
.pl-ul, .pl-ol { margin: 0; padding-left: 4.5mm; display: grid; gap: 1mm; }
.pl-clamp4, .pl-clamp6, .pl-clamp7, .pl-clamp8 { display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; }
.pl-clamp4 { -webkit-line-clamp: 4; } .pl-clamp6 { -webkit-line-clamp: 6; } .pl-clamp7 { -webkit-line-clamp: 7; } .pl-clamp8 { -webkit-line-clamp: 8; }
.pl-chips { display: flex; flex-wrap: wrap; gap: 1.5mm; }
.pl-chips span { background: #2f7f8f; color: #fff; border-radius: 4mm; padding: .8mm 3mm; font-size: 8pt; }
.pl-life { display: grid; grid-template-columns: repeat(6, 1fr); gap: 1.5mm; }
.pl-life div { border: .3mm solid #e2e8f0; border-radius: 2mm; padding: 1.2mm; text-align: center; }
.pl-life div.on { background: #2c4fa1; color: #fff; border-color: #2c4fa1; }
.pl-life b { display: block; font-size: 8.5pt; } .pl-life small { font-size: 6.5pt; }
.pl-years { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2mm; }
.pl-years div { background: #fff; border-radius: 3mm; padding: 2mm; text-align: center; display: grid; gap: .5mm; box-shadow: 0 .6mm 2mm rgba(40,50,90,.1); }
.pl-years div.on { outline: .6mm solid #f29d38; }
.pl-years b { font-size: 12pt; } .pl-years small { color: #f29d38; font-weight: 700; height: 3mm; }
.pl-gz { font-size: 16pt; line-height: 1.1; color: #b4553a; }
.pl-two { display: grid; grid-template-columns: 1fr 1fr; gap: 3mm; }
.pl-lines { background: repeating-linear-gradient(to bottom, transparent 0 8.6mm, #d8dee9 8.6mm 8.9mm); }
.pl-dots { background: radial-gradient(circle, #c5cbd6 .35mm, transparent .4mm) 0 0 / 5mm 5mm; }
.pl-star { color: #f5b301; margin-right: .6mm; } .pl-dia { color: #2bb5a5; margin-right: .6mm; }
.pl-check, .pl-cross { list-style: none; margin: 0; padding: 0; display: grid; gap: 2mm; }
.pl-check li::before { content: "✔"; color: #fff; background: #5cb85c; border-radius: 50%; display: inline-grid; place-items: center; width: 4.2mm; height: 4.2mm; font-size: 7pt; margin-right: 2mm; }
.pl-cross li::before { content: "✕"; color: #fff; background: #e5484d; border-radius: 50%; display: inline-grid; place-items: center; width: 4.2mm; height: 4.2mm; font-size: 7pt; margin-right: 2mm; }
.pl-ribbon { font-family: "PL Display"; font-size: 15pt; background: #fbd3dc; padding: 1mm 6mm; letter-spacing: .6mm; }
.pl-ribbon-c { align-self: center; }
.pl-month-head { display: flex; align-items: center; gap: 6mm; margin-bottom: 3mm; font-size: 8.5pt; }
.pl-cal { display: grid; grid-template-columns: repeat(7, 1fr); gap: 1.4mm; }
.pl-cal > i { font-style: normal; text-align: center; font-family: "PL Display"; font-size: 9pt; }
.pl-cell { background: #fff; border: .3mm solid #e3e7ee; border-radius: 1.8mm; padding: 1mm 1.4mm; overflow: hidden; font-size: 6.4pt; line-height: 1.3; }
.pl-cell.star { background: #fffbea; } .pl-cell.diamond { background: #ecfbf8; }
.pl-cell-top { display: flex; justify-content: space-between; align-items: baseline; }
.pl-dnum { font-size: 10pt; font-family: "PL Display"; }
.pl-cell-top b { font-size: 7.5pt; }
.pl-shirt { color: #64748b; } .pl-act { color: #334155; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.pl-year-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 3mm; flex: 1; }
.pl-mini { background: #fff; border-radius: 3mm; padding: 2mm 3mm; box-shadow: 0 .6mm 2mm rgba(40,50,90,.08); text-align: center; }
.pl-mini b { font-size: 9pt; }
.pl-mini-grid { display: grid; grid-template-columns: repeat(7, 1fr); font-size: 7pt; row-gap: .4mm; }
.pl-mini-grid i { font-style: normal; color: #64748b; font-size: 6pt; }
.pl-mini-grid span.star { background: #fdf3b8; border-radius: 50%; } .pl-mini-grid span.diamond { background: #c9f1ea; border-radius: 1mm; transform: rotate(0deg); }
.pl-weekrow { display: grid; grid-template-columns: 12mm 1fr; align-items: end; gap: 2mm; }
.pl-hour { border-bottom: .3mm solid #e2e8f0; height: 7mm; font-size: 7pt; color: #64748b; }
.pl-habit { display: grid; grid-template-columns: repeat(32, 1fr); gap: .5mm; }
.pl-habit span { aspect-ratio: 1; border: .25mm solid #d5dbe5; border-radius: .6mm; }
.pl-habit span.lbl { border: 0; border-bottom: .25mm solid #d5dbe5; }
.pl-cover { display: grid; place-items: center; }
.pl-cover-in { text-align: center; color: #fff; text-shadow: 0 .6mm 2mm rgba(80,60,140,.35); }
.pl-cover-cn { font-size: 22pt; color: #c0392b; text-shadow: none; }
.pl-cover-title { font-family: "PL Display"; font-size: 54pt; letter-spacing: 2mm; color: #fff; }
.pl-cover-sub { font-size: 14pt; color: #4b3f8f; text-shadow: none; }
.pl-cover-year { font-family: "PL Display"; font-size: 34pt; letter-spacing: 4mm; color: #f5b301; margin-top: 3mm; }
.pl-cover-name { display: inline-block; margin-top: 6mm; background: #fff; color: #1f2a44; border-radius: 6mm; padding: 2mm 14mm; font-size: 16pt; text-shadow: none; }
.pl-letter { display: grid; place-items: center; }
.pl-letter-card { width: 150mm; background: #fffdf6; border-radius: 3mm; padding: 10mm 12mm; text-align: center; box-shadow: 0 2mm 8mm rgba(60,60,120,.18); font-size: 11pt; }
.pl-letter-card h2 { font-family: "PL Display"; font-size: 20pt; margin: 2mm 0; }
.pl-letter-card hr { width: 14mm; border: 0; border-top: .4mm solid #e0a96d; }
.pl-eyebrow { letter-spacing: 1.4mm; color: #b4553a; font-size: 9pt; }
.pl-seal { display: inline-block; margin-top: 3mm; background: #1f8a8a; color: #fff; border-radius: 50%; width: 22mm; height: 22mm; line-height: 22mm; font-family: "PL Display"; }

@media print {
  body { background: #fff; }
  .pl-admin { display: none; }
  .pl-root { display: block; padding: 0; gap: 0; }
  .pl-page { box-shadow: none; break-before: page; page-break-before: always; }
  .pl-root > .pl-page:first-child { break-before: auto; page-break-before: auto; }
}
`;
