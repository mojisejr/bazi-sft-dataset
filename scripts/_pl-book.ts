// สร้างข้อมูลเล่มแพลนเนอร์ (Canva clone) ต่อคน: node tsx scripts/_pl-book.ts <YYYY-MM-DD> <HH:mm> <male|female> <name> <out.json> [year]
import { writeFileSync } from "node:fs";
import { buildPlanner } from "@/lib/planner/build-planner";
import { calculateBaziStateFromRawInput } from "@/features/bazi-math/bazi-engine-adapter";
import { createDbKnowledgeRepository } from "@/lib/bazi/symbolic-engine.repository";
import { buildLifePath } from "@/lib/bazi/life-path";
import { buildManVsDay, type ManPillars } from "@/lib/bazi/manvsday";
import { applyMatchingOverrides } from "@/lib/bazi/matching-overlay";
import { getMatchingMap } from "@/lib/bazi/matching.server";
import { generateProseLlm } from "@/lib/bazi/reading-llm";
import { POST as elementSummary } from "@/app/api/bazi/element-summary/route";
import { POST as lifeTimeline } from "@/app/api/bazi/life-timeline/route";
import { POST as domainPower } from "@/app/api/bazi/domain-power/route";
import { POST as essence } from "@/app/api/reading/reading-essence/route";
import { POST as careerFin } from "@/app/api/reading/career-finance/route";

const [birthDate, birthTime, gender, name, out, yearArg] = process.argv.slice(2);
const year = Number(yearArg || 2027);
const raw = { birthDate, birthTime: birthTime || "12:00", gender: gender || "male", province: "กรุงเทพมหานคร" };
const call = async (fn: unknown, body: unknown) => {
  const res = await (fn as (r: Request) => Promise<Response>)(new Request("http://local/api", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
  return res.json();
};
const BR = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
// เทพไท้ส่วย 12 (ตำราเคี้ยงคุง): ลำดับนับจากกิ่งปีจร
const GODS = ["ไท้ส่วย", "ไท้เอี้ยง", "ซึงมึ้ง", "ไท้อิม", "โหงวกุ้ย", "ง้วยเต็ก", "ส่วยผั่ว", "เล่งเต็ก", "แปะโฮ่ว", "ฮกแช", "เทียนเก้า", "แป่ฮู้"];

(async () => {
  const t0 = Date.now();
  const planner = await buildPlanner({ name, birthDate, birthTime, gender: gender as "male", year, useAi: true });
  const state = await calculateBaziStateFromRawInput(raw, { repository: createDbKnowledgeRepository() });
  const [es, lt, dp, ess, cf] = await Promise.all([
    call(elementSummary, { person: raw }), call(lifeTimeline, { person: raw }), call(domainPower, raw), call(essence, raw), call(careerFin, raw),
  ]);
  const lp = buildLifePath(state, { gender, birthYear: Number(birthDate.slice(0, 4)), nowYear: year, nowMonth: 1, nowDay: 15 });

  // ปีจร 4 ปี เริ่มที่ปีของเล่ม (ปีของเล่ม..+3; ใบแรก = ปัจจุบัน) — เชี่ยงแซ = คำทับศัพท์ (ตาม Canva)
  const years = (lt.years ?? []) as { year: number; age: number; ganzhi: string; twelveQi: string }[];
  const annual = [year, year + 1, year + 2, year + 3].map((y) => {
    const r = years.find((x) => x.year === y);
    return { year: y, stem: r?.ganzhi?.[0] ?? "", branch: r?.ganzhi?.[1] ?? "", stage: r?.twelveQi ?? "", age: r?.age ?? 0 };
  });

  // ไหว้ประจำปี: เทพไท้ส่วยที่โคจรมาตกกิ่งในดวง (ปี/เดือน/วัน/ยาม/ลัคนา)
  const p = state.fourPillars as Record<string, { stem: string; branch: string }>;
  const yb = BR.indexOf(String(planner.yearGanzhi[1]));
  const godOf = (b: string) => GODS[(BR.indexOf(b) - yb + 12) % 12];
  const pos: [string, string][] = [["ปี", p.year.branch], ["เดือน", p.month.branch], ["วัน", p.day.branch], ["ยาม", p.hour.branch], ["ลัคนา", (state as unknown as { mingGong?: { branch: string } }).mingGong?.branch ?? ""]];
  const gods = pos.filter(([, b]) => b).map(([at, b]) => ({ at, branch: b, god: godOf(b) }));

  // รายละเอียดวัน (วันที่มี ⭐/💎): ด้านที่ส่งเสริม 2 อันดับแรก
  const text = applyMatchingOverrides(await getMatchingMap());
  const lite = (x: { stem: string; branch: string }) => ({ stem: x.stem, branch: x.branch });
  const pillars: ManPillars = { hour: lite(p.hour), day: lite(p.day), month: lite(p.month), year: lite(p.year) };
  for (const mo of planner.months) {
    for (const d of mo.days as (typeof mo.days[number] & { good?: string[] })[]) {
      if (!d.mark) continue;
      const r = buildManVsDay(pillars, lite(p.day), year, mo.m, d.d, text);
      d.good = [...r.facets].filter((f) => f.percent != null).sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0)).slice(0, 2).map((f) => f.label.replace(/[^\u0E00-\u0E7F\s/a-zA-Z0-9]/g, "").trim());
    }
  }

  // คำแนะนำประจำปี (หน้า 6) — AI จากข้อมูล engine
  let yearAdvice: { intro: string; do: string[]; avoid: string[] } | null = null;
  try {
    const prompt = `ข้อมูลดวงจาก engine (ห้ามแต่งข้อเท็จจริงเพิ่ม):
ธาตุเจ้าชะตา: ${planner.element}
ปีจร พ.ศ. ${year + 543} (${planner.yearGanzhi}): ${planner.annualText ?? "-"}
ช่วงชีวิต: ${planner.lifeStageNow ?? "-"}
กราฟรายเดือนปีนี้ (คะแนน/ช่วง): ${(lp.series["1y"] ?? []).map((x) => `${x.label} ${x.score} ${x.stage}`).join(", ")}
เทพไท้ส่วยที่โคจรมาตกดวง: ${gods.map((g) => `${g.god}(หลัก${g.at})`).join(", ")}

เขียนคำแนะนำประจำปีเฉพาะคนนี้ เป็นภาษาไทยอบอุ่น ไม่ขู่ ใช้ได้จริง
- intro: 1 ประโยค (ไม่เกิน 110 ตัวอักษร) บอกจังหวะครึ่งปีแรก/หลังตามกราฟ (ปีเริ่มที่ลิบชุน 4 ก.พ.)
- do: สิ่งที่ควรทำ 3 ข้อ ข้อละ 55-85 ตัวอักษร (ห้ามเกิน 85)
- avoid: สิ่งที่ควรเลี่ยง 3 ข้อ ข้อละ 50-90 ตัวอักษร (ห้ามเกิน 90)
ตอบ JSON เท่านั้น: {"intro":"...","do":["..."],"avoid":["..."]}`;
    const { text: t } = await generateProseLlm({ systemInstruction: "คุณคือซินแสผู้เขียนแพลนเนอร์ดวงรายปี", userPrompt: prompt, temperature: 0.6, feature: "planner" } as Parameters<typeof generateProseLlm>[0]);
    yearAdvice = JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
  } catch (e) { console.error("yearAdvice failed", e); }

  const book = {
    planner, annual, gods, yearAdvice,
    lifePath1y: lp.series["1y"], lifeStageNow: planner.lifeStageNow,
    elementSummary: es, domainPower: dp.domainPower, essence: ess, careerFinance: cf,
    favorableTh: lt.favorableElementsTh ?? planner.favorable,
    pillars: { year: p.year, month: p.month, day: p.day, hour: p.hour, mingGong: (state as unknown as { mingGong?: unknown }).mingGong },
    elementAnalysis: (state as unknown as { elementAnalysis?: unknown }).elementAnalysis,
    dayMasterStrengthProfile: (state as unknown as { dayMasterStrengthProfile?: unknown }).dayMasterStrengthProfile,
    corePersona: (state as unknown as { sixtyJiaziCorePersona?: unknown }).sixtyJiaziCorePersona,
    hasBirthTime: Boolean(birthTime),
  };
  writeFileSync(out, JSON.stringify(book));
  console.log("ok ms", Date.now() - t0, "ai", planner.aiUsed, Boolean(yearAdvice), gods.map((g) => g.at + g.branch + g.god).join(" "));
  process.exit(0);
})();
