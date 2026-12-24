/**
 * Your Life Code → กล่องคำอ่านของ 15 บท (ใช้ใน chapter-newdata-map)
 * ข้อความที่ดึงตรง ๆ อยู่ในกลุ่ม ylc_* ของ NewData · ข้อที่ต้องประกอบประโยคตามกฎอยู่ในไฟล์ของข้อนั้น
 */
import { chartStrengthId, type ChartFacts, type NewdataBlock } from "@/lib/bazi/newdata-lookup";
import type { NewdataMap } from "@/lib/bazi/newdata-repository";
import { adviceParagraphs } from "@/lib/bazi/ylc/advice";
import { cautionParagraphs } from "@/lib/bazi/ylc/cautions";
import { toYlcChart } from "@/lib/bazi/ylc/chart";
import { elementStoryKey } from "@/lib/bazi/ylc/elements";
import { toYlcInput, YLC_SECTIONS, type YlcSection } from "@/lib/bazi/ylc/sections";
import { readStars } from "@/lib/bazi/ylc/stars";
import { wealthChapter, type WealthChapter } from "@/lib/bazi/ylc/wealth";

const STAR_MEANING: Record<string, string> = {
  จิ้งซิ้ง: "ดาวเด่นดัง",
  หักตึ้ง: "ดาววิชาการ",
  บุ้งเชียง: "ดาวบัณฑิต",
  กุ้ยนั้ง: "ดาวอุปถัมภ์",
  ลกซิ้ง: "ดาวกำลัง",
  เอี๊ยะยิ่ม: "ดาวเด็ดเดี่ยว",
};

function pick(map: NewdataMap, group: string, key: string): NewdataBlock[] {
  const value = map[group]?.[key];
  return value?.text.trim() ? [{ group, itemKey: key, label: value.label, text: value.text }] : [];
}

const composed = (itemKey: string, paragraphs: string[]): NewdataBlock[] =>
  paragraphs.length ? [{ group: "ylc_rules", itemKey, text: paragraphs.join("\n\n") }] : [];

/** ราศีบนหลักวัน × ราศีล่างหลักเดือน (120 คู่) */
export function matchYlcMonthPair(map: NewdataMap, facts: ChartFacts): NewdataBlock[] {
  const month = facts.pillars.find((p) => p.position === "month");
  return month ? pick(map, "ylc_month_pair", `${facts.dayMaster}|${month.branch}`) : [];
}

export function matchYlcElementStory(map: NewdataMap, facts: ChartFacts): NewdataBlock[] {
  const chart = toYlcChart(facts.pillars);
  return chart ? pick(map, "ylc_element_story", elementStoryKey(chart, chartStrengthId(facts))) : [];
}

export function matchYlcStars(facts: ChartFacts): NewdataBlock[] {
  const chart = toYlcChart(facts.pillars);
  if (!chart) return [];
  return readStars(chart, facts.gender).readings.map(({ name, text }) => ({
    group: "ylc_rules",
    itemKey: `ดาว${name}`,
    label: `ดาว${name}${STAR_MEANING[name] ? ` (${STAR_MEANING[name]})` : name.includes("เต็ก") || name.includes("ง้วย") ? " (เทพคุ้มครอง)" : ""}`,
    text,
  }));
}

export function matchYlcCautions(facts: ChartFacts): NewdataBlock[] {
  const chart = toYlcChart(facts.pillars);
  return chart ? composed("สิ่งพึงระวัง", cautionParagraphs(chart)) : [];
}

export function matchYlcAdvice(facts: ChartFacts): NewdataBlock[] {
  const chart = toYlcChart(facts.pillars);
  return chart ? composed("ข้อเสนอแนะ", adviceParagraphs(chart, chartStrengthId(facts))) : [];
}

export function matchYlcWealth(facts: ChartFacts, section: keyof WealthChapter): NewdataBlock[] {
  const chart = toYlcChart(facts.pillars);
  const text = chart ? wealthChapter(chart, chartStrengthId(facts))[section] : "";
  return text ? composed(`โชคลาภ:${section}`, [text]) : [];
}

/** กล่องของบท 4–15 และข้อดิถีถ่ายเทของบท 1 */
export function matchYlcSection(facts: ChartFacts, section: YlcSection): NewdataBlock[] {
  const input = toYlcInput(facts);
  const text = input ? YLC_SECTIONS[section](input) : "";
  return text.trim() ? composed(section, [text]) : [];
}
