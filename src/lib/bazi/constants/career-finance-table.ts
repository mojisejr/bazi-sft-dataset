/**
 * ตารางหาอาชีพ/ธุรกิจตามธาตุ (บท 2) — สกัดจาก knownlage/NewData/หาอาชีพ.txt (ตารางใหญ่ B)
 *
 * กฎ: ธาตุดิถี (ราศีบนหลักวัน) × กำลังดิถี (3 ระดับ) × ธาตุราศีบนหลักเดือน
 *      → "ธาตุที่ควรทำอาชีพ/ธุรกิจ" (เรียงลำดับความเหมาะ 1..n)
 * นี่คือ "กฎโหร" (ค่าคงที่) ไม่ใช่เนื้อหาที่ซินแสแก้ — เนื้อรายชื่ออาชีพต่อธาตุอยู่ใน
 * NewData group `career_by_element` (แก้ในแอดมินได้)
 *
 * pure + client-safe
 */
import { BRANCH_TO_ELEMENT, STEM_TO_ELEMENT } from "@/lib/bazi/symbolic-engine.constants";
import { classifyOperatorStrengthScore } from "@/lib/bazi/constants/operator-strength";

/** ธาตุไทย 5 ธาตุ — ใช้เป็นคีย์ทั้งตารางนี้และ group career_by_element */
export type ElementTh = "ไม้" | "ไฟ" | "ดิน" | "ทอง" | "น้ำ";

/** กำลังดิถี 3 ระดับตามตาราง B (รวม 5 band ของ engine → 3) */
export type CareerBand = "weak" | "balanced" | "veryStrong";

const EN_TO_TH: Record<string, ElementTh> = {
  wood: "ไม้",
  fire: "ไฟ",
  earth: "ดิน",
  metal: "ทอง",
  water: "น้ำ",
};

/** ธาตุไทยของราศีบน (ก้าน) ตัวหนึ่ง — null ถ้าก้านไม่รู้จัก */
export function elementThOfStem(stem: string): ElementTh | null {
  const en = STEM_TO_ELEMENT[stem as keyof typeof STEM_TO_ELEMENT];
  return en ? EN_TO_TH[en] ?? null : null;
}

/** จัด band 3 ระดับของตาราง B จาก id 5-band ของ engine (operator-strength) */
export function careerBandFromId(id: string): CareerBand {
  if (id === "very-weak" || id === "weak") return "weak";
  if (id === "very-strong") return "veryStrong";
  return "balanced"; // balanced | strong
}

/** จัดกำลังดิถี (คะแนน engine 5 band) → 3 band ของตาราง B */
export function careerBandFromScore(score: number): CareerBand {
  return careerBandFromId(classifyOperatorStrengthScore(score).id);
}

/**
 * ตารางใหญ่ B — [ธาตุดิถี][กำลัง][ธาตุราศีบนหลักเดือน] = ธาตุที่ควรทำ (เรียงลำดับ)
 * สกัดตรงจาก หาอาชีพ.txt (จุดที่ต้นฉบับพิมพ์เพี้ยน ใช้ดุลพินิจตามบริบทบรรทัดข้างเคียง)
 */
export const CAREER_FINANCE_TABLE: Record<
  ElementTh,
  Record<CareerBand, Record<ElementTh, ElementTh[]>>
> = {
  ไม้: {
    weak: { ไม้: ["น้ำ", "ไม้"], ไฟ: ["ไม้"], ดิน: ["น้ำ", "ไม้"], ทอง: ["น้ำ"], น้ำ: ["น้ำ"] },
    balanced: { ไม้: ["ไฟ", "ดิน"], ไฟ: ["ไฟ", "ดิน"], ดิน: ["ดิน"], ทอง: ["ไม้"], น้ำ: ["ไม้", "ไฟ"] },
    veryStrong: { ไม้: ["ไฟ"], ไฟ: ["ไฟ"], ดิน: ["ไฟ"], ทอง: ["ดิน"], น้ำ: ["ไฟ"] },
  },
  ไฟ: {
    weak: { ไม้: ["ไม้"], ไฟ: ["ไม้", "ไฟ"], ดิน: ["ไฟ"], ทอง: ["ไม้"], น้ำ: ["ไม้", "ไฟ"] },
    balanced: { ไม้: ["ดิน"], ไฟ: ["ดิน", "ทอง"], ดิน: ["ไฟ"], ทอง: ["ไม้", "ดิน", "ทอง"], น้ำ: ["ไฟ", "ทอง"] },
    veryStrong: { ไม้: ["ดิน"], ไฟ: ["ดิน"], ดิน: ["ดิน"], ทอง: ["ดิน"], น้ำ: ["ทอง"] },
  },
  ดิน: {
    weak: { ไม้: ["ไฟ", "ดิน"], ไฟ: ["ไฟ"], ดิน: ["ไฟ", "ดิน"], ทอง: ["ดิน"], น้ำ: ["ไฟ"] },
    balanced: { ไม้: ["ไฟ", "ดิน", "น้ำ"], ไฟ: ["ดิน", "ทอง"], ดิน: ["น้ำ"], ทอง: ["ทอง", "น้ำ"], น้ำ: ["น้ำ"] },
    veryStrong: { ไม้: ["น้ำ"], ไฟ: ["ทอง"], ดิน: ["ทอง"], ทอง: ["ทอง"], น้ำ: ["ทอง"] },
  },
  ทอง: {
    weak: { ไม้: ["ดิน"], ไฟ: ["ทอง"], ดิน: ["ดิน"], ทอง: ["ดิน", "ทอง"], น้ำ: ["ทอง"] },
    balanced: { ไม้: ["ไม้"], ไฟ: ["ไม้"], ดิน: ["ดิน", "น้ำ"], ทอง: ["ไม้"], น้ำ: ["ทอง", "น้ำ"] },
    veryStrong: { ไม้: ["น้ำ"], ไฟ: ["ทอง"], ดิน: ["น้ำ"], ทอง: ["น้ำ"], น้ำ: ["น้ำ"] },
  },
  น้ำ: {
    weak: { ไม้: ["น้ำ"], ไฟ: ["ทอง"], ดิน: ["ทอง"], ทอง: ["ทอง"], น้ำ: ["ทอง", "น้ำ"] },
    balanced: { ไม้: ["ไฟ"], ไฟ: ["ไฟ"], ดิน: ["ทอง"], ทอง: ["ไม้"], น้ำ: ["ไฟ"] },
    veryStrong: { ไม้: ["ไม้"], ไฟ: ["ไม้"], ดิน: ["ทอง", "น้ำ"], ทอง: ["ไม้"], น้ำ: ["ไม้"] },
  },
};

export type CareerPillar = { position: string; stem: string; branch: string };

export type CareerElements = {
  /** ธาตุที่ควรทำ เรียงอันดับ (ไม่เกิน 3) */
  do: ElementTh[];
  /** ธาตุที่ไม่ควรทำ เรียงอันดับ (ไม่เกิน 3 · ดวงอ่อนไม่เกิน 2) */
  avoid: ElementTh[];
  /** ธาตุใน do ที่เป็น "อาชีพเสริม" ช่วยลดธาตุพิฆาตดิถี (พิฆาตหลักเดือน จึงอยู่ท้าย) */
  side: ElementTh | null;
};

const CYCLE: readonly ElementTh[] = ["ไม้", "ไฟ", "ดิน", "ทอง", "น้ำ"];

function elementIndexOf(char: string): number {
  const en =
    STEM_TO_ELEMENT[char as keyof typeof STEM_TO_ELEMENT] ?? BRANCH_TO_ELEMENT[char as keyof typeof BRANCH_TO_ELEMENT];
  return en ? CYCLE.indexOf(EN_TO_TH[en]!) : -1;
}

/**
 * อาชีพ/ธุรกิจ ที่ควรทำ และไม่ควรทำ — กฎ Your Life Code บทที่ 2 (ซินแสนุ้ย 2026-12-21, ตรวจ 12 ดวง)
 * ใช้พื้นดวงอย่างเดียว ไม่แยกตามวัยจร · strengthId = ระดับ 5 ชั้นของ engine · คืน null ถ้าเสาไม่ครบ
 *
 * ศัพท์: "ได้ประโยชน์กับหลักเดือน" = เป็นคู่ธาตุ/ส่งเสริม/โชคลาภ ของราศีบนหลักเดือน
 *        "ทำให้หลักเดือนเสีย"      = พิฆาต หรือดูดกำลัง (ถ่ายเท) ราศีบนหลักเดือน
 */
export function careerElementsTh(pillars: readonly CareerPillar[], strengthId: string): CareerElements | null {
  const day = pillars.find((p) => p.position === "day");
  const month = pillars.find((p) => p.position === "month");
  const d = day ? elementIndexOf(day.stem) : -1;
  const m = month ? elementIndexOf(month.stem) : -1;
  if (d < 0 || m < 0) return null;

  /** ธาตุที่อยู่ห่างจากดิถี n ก้าว: 0 คู่ธาตุ · 1 ถ่ายเท · 2 โชคลาภ · 3 พิฆาต · 4 ส่งเสริม */
  const fromDay = (step: number) => (d + step) % 5;
  /** บทบาทของธาตุ e ต่อราศีบนหลักเดือน (เลขเดียวกับข้างบน) */
  const toMonth = (e: number) => (e - m + 5) % 5;
  const benefitsMonth = (e: number) => [0, 2, 4].includes(toMonth(e));
  const harmsMonth = (e: number) => [1, 3].includes(toMonth(e));

  // ดวงมีธาตุพิฆาตดิถีไหม (ไม่นับตัวดิถีเอง)
  const otherChars = pillars.flatMap((p) => (p.position === "day" ? [p.branch] : [p.stem, p.branch]));
  const threatened = otherChars.some((c) => elementIndexOf(c) === fromDay(3));

  const band = careerBandFromId(strengthId);
  let good: number[];
  let side: number | null = null;
  let bad: number[];

  if (band === "weak") {
    const candidates: Array<{ e: number; rank: number }> = [];
    for (const e of [fromDay(0), fromDay(4)]) {
      const killsMonth = toMonth(e) === 3;
      if (killsMonth && !(e === fromDay(4) && threatened)) continue;
      if (killsMonth) side = e;
      candidates.push({ e, rank: killsMonth ? 2 : benefitsMonth(e) ? 0 : 1 });
    }
    // อันดับเท่ากันและมีธาตุพิฆาตดิถี → ธาตุส่งเสริมก่อน
    const tie = (e: number) => (threatened && e === fromDay(4) ? 0 : 1);
    good = candidates.sort((a, b) => a.rank - b.rank || tie(a.e) - tie(b.e)).map((c) => c.e);
    // ดิถีกับหลักเดือนธาตุเดียวกัน → ธาตุโชคลาภยังได้ลาภ เป็นอันดับท้าย
    if (m === d) good.push(fromDay(2));

    const order = [fromDay(3), m === d ? fromDay(1) : fromDay(2), fromDay(2), fromDay(1), fromDay(4), fromDay(0)];
    bad = [...new Set(order)].filter((e) => !good.includes(e)).slice(0, 2);
  } else {
    good = CAREER_FINANCE_TABLE[CYCLE[d]!][band][CYCLE[m]!].map((th) => CYCLE.indexOf(th));
    // ดวงสมดุล: เพิ่มคู่ธาตุเป็นอันดับท้าย ถ้าได้ประโยชน์กับหลักเดือน
    if (strengthId === "balanced" && !good.includes(d) && benefitsMonth(d) && good.length < 3) good.push(d);
    // มีธาตุพิฆาตดิถี: ธาตุโชคลาภจะไปเลี้ยงธาตุพิฆาต → เลื่อนไปท้าย
    const wealth = fromDay(2);
    if (threatened && good.includes(wealth)) good = [...good.filter((e) => e !== wealth), wealth];

    // ใส่เฉพาะธาตุที่ทำให้เสีย: พิฆาตดิถี → พิฆาตหลักเดือน → ธาตุถ่ายเทของดิถีถ้าทำให้หลักเดือนเสีย
    const order = [fromDay(3), (m + 3) % 5, ...(harmsMonth(fromDay(1)) ? [fromDay(1)] : [])];
    bad = [...new Set(order)].filter((e) => !good.includes(e));
    // คู่ธาตุ ถ้าทำให้หลักเดือนเสีย หรือธาตุดิถีครองดวง (≥5 จาก 8 ตัว) — ครองดวงขึ้นก่อนธาตุโชคลาภ
    const dominant = pillars.flatMap((p) => [p.stem, p.branch]).filter((c) => elementIndexOf(c) === d).length >= 5;
    if (!good.includes(d) && !bad.includes(d) && (harmsMonth(d) || dominant)) {
      const at = bad.indexOf(wealth);
      if (dominant && at >= 1) bad.splice(at, 0, d);
      else bad.push(d);
    }
    bad = bad.slice(0, 3);
  }

  const th = (e: number) => CYCLE[e]!;
  return { do: good.map(th), avoid: bad.map(th), side: side === null ? null : th(side) };
}
