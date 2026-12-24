/**
 * แพลนเนอร์ tailor made (MU MY PLAN) — ข้อมูลรายคนสำหรับพิมพ์เล่ม A4 แนวนอน (2026-12-10)
 * แบบเล่มจาก Canva ของฟิว (88 หน้า). ข้อมูลเกือบทั้งหมดมาจาก engine (ไม่ใช้ AI):
 *   ธาตุ/บุคลิก/นิสัย/ความรัก/ข้อควรระวัง/อาชีพ/เทพ/สี/ปีจร/Life Path/ปฏิทินรายวัน
 * ใช้ AI แค่ "สิ่งที่ควรทำ / ควรเลี่ยง" รายเดือน (1 call ทั้งปี) — ล้มก็ fallback เป็นข้อความจากตัวเลขวัน
 */
import { calculateBaziStateFromRawInput } from "@/features/bazi-math/bazi-engine-adapter";
import { elementThOfStem, type ElementTh } from "@/lib/bazi/constants/career-finance-table";
import { COLOR_BY_ELEMENT, MU_LOCATIONS, type MuLocation } from "@/lib/bazi/constants/mu-fengshui";
import { annualGanzhi } from "@/lib/bazi/annual-ganzhi";
import { buildAlmanacDay } from "@/lib/bazi/almanac/almanac-engine";
import { resolveChapterBoxes } from "@/lib/bazi/chapter-newdata-map";
import { cautionHighlights } from "@/lib/bazi/ylc/cautions";
import { buildLifePath, QI_STAGE } from "@/lib/bazi/life-path";
import { buildManVsDayMonth, type ManPillars } from "@/lib/bazi/manvsday";
import { applyMatchingOverrides } from "@/lib/bazi/matching-overlay";
import { getMatchingMap } from "@/lib/bazi/matching.server";
import { extractChartFacts, favorableElements, matchAnnualYears, matchCareer, matchElementNisai } from "@/lib/bazi/newdata-lookup";
import { getNewdataMap } from "@/lib/bazi/newdata.server";
import { resolveDisplayTwelveQiStage } from "@/lib/bazi/pillar-display";
import { generateProseLlm } from "@/lib/bazi/reading-llm";
import { createDbKnowledgeRepository } from "@/lib/bazi/symbolic-engine.repository";
import { primaryGuardianDeity } from "@/lib/bazi/topic-knowledge";

export type PlannerInput = {
  name: string;
  birthDate: string; // YYYY-MM-DD (ค.ศ.)
  birthTime?: string; // HH:mm
  gender: "male" | "female" | "unspecified";
  year: number; // ค.ศ. ของเล่ม (2027 = พ.ศ. 2570)
  useAi?: boolean;
};

export type PlannerDay = {
  d: number;
  weekday: number; // 0=อา
  pct: number | null;
  mark: "star" | "diamond" | null;
  shirt: string[];
  activities: string[];
};

export type PlannerMonth = {
  m: number;
  days: PlannerDay[];
  doList: string[];
  avoidList: string[];
};

export type PlannerData = {
  name: string;
  year: number;
  yearBE: number;
  yearGanzhi: string;
  element: string; // "ไม้หยิน"
  elementTh: ElementTh | null;
  tagline: string;
  personality: string | null;
  habit: string | null;
  love: string | null;
  cautions: string[];
  careers: string[];
  nisai5: { element: string; text: string }[];
  deity: string | null;
  luckyColors: string;
  favorable: string[];
  annual: { year: number; yearBE: number; stem: string; branch: string; stage: string; age: number; current: boolean }[];
  annualText: string | null;
  lifePath: { label: string; stage: string; ageStart?: number; ageEnd?: number; current: boolean }[];
  lifeStageNow: string | null;
  worshipOpen: MuLocation[];
  worshipGuard: MuLocation[];
  months: PlannerMonth[];
  aiUsed: boolean;
};

const ELEMENT_TAGLINE: Record<ElementTh, string> = {
  ไม้: "สัญลักษณ์แห่งการเติบโตและการเริ่มต้นใหม่ คุณคือผู้สร้างและพัฒนาไม่หยุดนิ่ง",
  ไฟ: "สัญลักษณ์แห่งพลัง ความอบอุ่น และการส่องสว่าง คุณคือผู้จุดประกายและนำทางผู้อื่น",
  ดิน: "สัญลักษณ์แห่งความมั่นคงและความน่าเชื่อถือ คุณคือรากฐานที่ผู้คนพึ่งพิงได้",
  ทอง: "สัญลักษณ์แห่งความเด็ดเดี่ยวและระเบียบ คุณคือผู้มีหลักการและลงมือทำจริง",
  น้ำ: "สัญลักษณ์แห่งปัญญาและการปรับตัว คุณคือผู้ยืดหยุ่น มองเห็นโอกาสก่อนใคร",
};
const YANG = new Set(["甲", "丙", "戊", "庚", "壬"]);

/** ⭐ วันดีมาก ≥ 65% · 💎 วันต้องระวัง ≤ 30% หรือวันชง (ประชุม 24 พ.ย. 2569) */
export const STAR_MIN = 65;
export const DIAMOND_MAX = 30;

type Box = { title?: string; body?: string };
const hasBody = (b?: Box) => typeof b?.body === "string" && b.body.trim().length > 0;
function bodyText(boxes: Box[], match?: string): string | null {
  const pick = match
    ? boxes.find((b) => b?.title?.includes(match) && hasBody(b))
    : (boxes.find((b) => hasBody(b) && b?.title !== "ภาพรวม") ?? boxes.find((b) => hasBody(b)));
  return pick?.body?.trim() || null;
}

function splitList(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .split(/\n|•|·|,|、/)
    .map((s) => s.replace(/^[-*\d.)\s]+/, "").trim())
    .filter((s) => s.length > 1);
}

function fallbackAdvice(days: PlannerDay[]): { doList: string[]; avoidList: string[] } {
  const stars = days.filter((d) => d.mark === "star").map((d) => d.d);
  const diamonds = days.filter((d) => d.mark === "diamond").map((d) => d.d);
  const doList = stars.length
    ? [`วันที่ ${stars.slice(0, 6).join(", ")} เป็นวันดีสำหรับคุณ เหมาะเริ่มงานสำคัญ เจรจา หรือตัดสินใจเรื่องใหญ่`]
    : ["เดือนนี้ค่อย ๆ ทำทีละขั้น วางแผนให้ชัดก่อนลงมือ"];
  doList.push("ใช้ปฏิทินเลือกวันที่ % สูงสำหรับนัดสำคัญ และจดเป้าหมายของเดือนไว้ให้เห็นทุกวัน");
  const avoidList = diamonds.length
    ? [`วันที่ ${diamonds.slice(0, 6).join(", ")} ควรระมัดระวัง เลี่ยงการตัดสินใจใหญ่ เซ็นสัญญา หรือเดินทางไกล`]
    : ["ไม่มีวันที่ต้องระวังเป็นพิเศษ แต่อย่าประมาทกับเรื่องเงินและคำพูด"];
  return { doList, avoidList };
}

async function aiAdvice(
  data: Pick<PlannerData, "element" | "annualText" | "lifeStageNow" | "yearBE">,
  months: { m: number; days: PlannerDay[] }[],
): Promise<Record<number, { do: string[]; avoid: string[] }> | null> {
  const summary = months
    .map((mo) => {
      const pcts = mo.days.map((d) => d.pct ?? 0);
      const avg = Math.round(pcts.reduce((a, b) => a + b, 0) / Math.max(1, pcts.length));
      const stars = mo.days.filter((d) => d.mark === "star").map((d) => d.d);
      const dia = mo.days.filter((d) => d.mark === "diamond").map((d) => d.d);
      return `เดือน ${mo.m}: เฉลี่ย ${avg}% · วันดี ${stars.join(",") || "-"} · วันระวัง ${dia.join(",") || "-"}`;
    })
    .join("\n");
  const prompt = `ข้อมูลดวงจาก engine (ห้ามแต่งข้อเท็จจริงเพิ่ม):
ธาตุเจ้าชะตา: ${data.element}
ช่วงชีวิตตอนนี้: ${data.lifeStageNow ?? "-"}
ภาพรวมปี พ.ศ. ${data.yearBE}:
${data.annualText ?? "-"}

คะแนนรายเดือน:
${summary}

เขียน "สิ่งที่ควรทำ" 3 ข้อ และ "สิ่งที่ควรเลี่ยง" 2 ข้อ ของแต่ละเดือน (1-12) ภาษาไทยอบอุ่น กระชับ ข้อละไม่เกิน 70 ตัวอักษร อ้างวันที่ดี/วันระวังได้
ตอบเป็น JSON เท่านั้น: {"1":{"do":["..."],"avoid":["..."]},...,"12":{...}}`;
  try {
    const { text } = await generateProseLlm({
      systemInstruction: "คุณคือซินแสผู้เขียนแพลนเนอร์ดวงรายปี เขียนคำแนะนำที่ใช้ได้จริง ไม่ขู่ ไม่ฟันธงเกินข้อมูล",
      userPrompt: prompt,
      temperature: 0.6,
      feature: "planner",
    } as Parameters<typeof generateProseLlm>[0]);
    const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    const parsed = JSON.parse(json) as Record<string, { do?: unknown; avoid?: unknown }>;
    const out: Record<number, { do: string[]; avoid: string[] }> = {};
    for (let m = 1; m <= 12; m += 1) {
      const v = parsed[String(m)];
      const dl = Array.isArray(v?.do) ? v.do.map(String).filter(Boolean).slice(0, 3) : [];
      const al = Array.isArray(v?.avoid) ? v.avoid.map(String).filter(Boolean).slice(0, 2) : [];
      if (dl.length && al.length) out[m] = { do: dl, avoid: al };
    }
    return Object.keys(out).length === 12 ? out : null;
  } catch {
    return null;
  }
}

export async function buildPlanner(input: PlannerInput): Promise<PlannerData> {
  const person = {
    birthDate: input.birthDate,
    birthTime: input.birthTime || "12:00",
    gender: input.gender,
    province: "กรุงเทพมหานคร",
  };
  const state = await calculateBaziStateFromRawInput(person, { repository: createDbKnowledgeRepository() });
  const birthYear = Number(input.birthDate.slice(0, 4));
  const facts = extractChartFacts(state, input.gender, birthYear);
  const map = await getNewdataMap();

  const p = state.fourPillars;
  const dm = p.day.stem;
  const elTh = elementThOfStem(dm);
  const element = `${elTh ?? ""}${YANG.has(dm) ? "หยาง" : "หยิน"}`;

  const foundation = resolveChapterBoxes("chart_foundation", facts, map).boxes as Box[];
  const loveBoxes = resolveChapterBoxes("love_partner", facts, map).boxes as Box[];
  const habit =
    [bodyText(foundation, "ราศีบน"), bodyText(foundation, "จากราศีล่าง")].filter(Boolean).join("\n\n") ||
    bodyText(foundation, "นิสัย");
  const cautions = [
    ...cautionHighlights(bodyText(foundation, "ระวัง") ?? ""),
    ...loveBoxes.filter((b) => hasBody(b) && b.title?.includes("ระวัง")).map((b) => b.body!.trim()),
  ].slice(0, 3);

  const fav = favorableElements(facts);
  const careerBlock = matchCareer(map, facts, "do", 1)[0] ?? null;

  // ปีจร 4 ปี: ปีก่อน · ปีของเล่ม · 2 ปีถัดไป
  const annual = [input.year - 1, input.year, input.year + 1, input.year + 2].map((y) => {
    const g = annualGanzhi(y);
    return {
      year: y,
      yearBE: y + 543,
      stem: g.stem,
      branch: g.branch,
      stage: ((s) => QI_STAGE[s] ?? s)(resolveDisplayTwelveQiStage(dm, g.branch) ?? ""),
      age: y - birthYear + 1,
      current: y === input.year,
    };
  });
  const annualText = matchAnnualYears(facts, input.year)[0]?.text ?? null;

  const lp = buildLifePath(state, { gender: input.gender, birthYear, nowYear: input.year });
  // อายุในเล่มนับแบบซินแส: ปีของเล่ม - ปีเกิด + 1 (ตรงกับการ์ดปีจร annual[].age) — buildLifePath นับไม่บวก 1
  // จึงเลือกช่วงปัจจุบันเองที่นี่ ไม่งั้นคนที่อายุคร่อมรอยต่อช่วงจะเห็นหัวกราฟคนละช่วงกับการ์ดปี
  const bookAge = input.year - birthYear + 1;
  const inStage = (x: { ageStart?: number; ageEnd?: number }) => x.ageStart != null && x.ageEnd != null && bookAge >= x.ageStart && bookAge <= x.ageEnd;
  const anyStage = lp.series.all.some(inStage);
  const lifePath = lp.series.all.map((x) => ({
    label: x.label,
    stage: x.stage,
    ageStart: x.ageStart,
    ageEnd: x.ageEnd,
    current: anyStage ? inStage(x) : Boolean(x.isCurrent),
  }));
  const nowLp = lifePath.find((x) => x.current);

  // ปฏิทินรายวันทั้งปี
  const text = applyMatchingOverrides(await getMatchingMap());
  const lite = (x: { stem: string; branch: string }) => ({ stem: x.stem, branch: x.branch });
  const pillars: ManPillars = { hour: lite(p.hour), day: lite(p.day), month: lite(p.month), year: lite(p.year) };
  const months = [] as { m: number; days: PlannerDay[] }[];
  for (let m = 1; m <= 12; m += 1) {
    const mo = buildManVsDayMonth(pillars, lite(p.day), input.year, m, text);
    months.push({
      m,
      days: mo.days.map((d) => {
        const alm = buildAlmanacDay(input.year, m, d.dayOfMonth);
        const pct = d.overallPercent;
        const mark: PlannerDay["mark"] =
          pct != null && pct >= STAR_MIN ? "star" : (pct != null && pct <= DIAMOND_MAX) || d.dayClash ? "diamond" : null;
        return {
          d: d.dayOfMonth,
          weekday: new Date(Date.UTC(input.year, m - 1, d.dayOfMonth)).getUTCDay(),
          pct,
          mark,
          shirt: alm.shirtColors?.colors?.slice(0, 3) ?? [],
          activities: (alm.recommendedActivities ?? []).map((a) => a.title).slice(0, 2),
        };
      }),
    });
  }

  const yg = annualGanzhi(input.year);
  const base = {
    element,
    annualText,
    lifeStageNow: nowLp ? `${nowLp.ageStart ?? ""}-${nowLp.ageEnd ?? ""} · ${nowLp.stage}` : null,
    yearBE: input.year + 543,
  };
  const ai = input.useAi === false ? null : await aiAdvice(base, months);

  return {
    name: input.name.trim(),
    year: input.year,
    yearBE: input.year + 543,
    yearGanzhi: `${yg.stem}${yg.branch}`,
    element,
    elementTh: elTh,
    tagline: elTh ? ELEMENT_TAGLINE[elTh] : "",
    personality: bodyText(foundation),
    habit,
    love: bodyText(loveBoxes),
    cautions,
    careers: splitList(careerBlock?.text).slice(0, 12),
    nisai5: matchElementNisai(facts).map((b) => ({ element: b.label ?? b.itemKey, text: b.text })).slice(0, 5),
    deity: primaryGuardianDeity(state),
    luckyColors: fav.map((e) => COLOR_BY_ELEMENT[e]).join(" · "),
    favorable: fav,
    annual,
    annualText,
    lifePath,
    lifeStageNow: base.lifeStageNow,
    worshipOpen: [...MU_LOCATIONS.career, ...MU_LOCATIONS.wealth].slice(0, 3),
    worshipGuard: MU_LOCATIONS.fixluck.slice(0, 3),
    months: months.map((mo) => {
      const adv = ai?.[mo.m];
      const fb = fallbackAdvice(mo.days);
      return { ...mo, doList: adv?.do ?? fb.doList, avoidList: adv?.avoid ?? fb.avoidList };
    }),
    aiUsed: Boolean(ai),
  };
}
