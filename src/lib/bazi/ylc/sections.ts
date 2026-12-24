/** Your Life Code — ข้อความของแต่ละกล่องในบท 1 (ดิถีถ่ายเท) และบท 4–15 */
import { chartStrengthId, type ChartFacts } from "@/lib/bazi/newdata-lookup";
import { toYlcChart } from "@/lib/bazi/ylc/chart";
import * as colors from "@/lib/bazi/ylc/colors";
import colorTexts from "@/lib/bazi/ylc/content/ylc-colors.json";
import deityTexts from "@/lib/bazi/ylc/content/ylc-deities.json";
import familyTexts from "@/lib/bazi/ylc/content/ylc-family.json";
import friendTexts from "@/lib/bazi/ylc/content/ylc-friends.json";
import healthTexts from "@/lib/bazi/ylc/content/ylc-health.json";
import lifetimeTexts from "@/lib/bazi/ylc/content/ylc-lifetime.json";
import loveTexts from "@/lib/bazi/ylc/content/ylc-love.json";
import partnerTexts from "@/lib/bazi/ylc/content/ylc-partners.json";
import patronTexts from "@/lib/bazi/ylc/content/ylc-patron.json";
import studyTexts from "@/lib/bazi/ylc/content/ylc-study.json";
import helperTexts from "@/lib/bazi/ylc/content/ylc-subordinates.json";
import talentTexts from "@/lib/bazi/ylc/content/ylc-talent.json";
import * as deities from "@/lib/bazi/ylc/deities";
import * as family from "@/lib/bazi/ylc/family";
import * as friends from "@/lib/bazi/ylc/friends";
import * as health from "@/lib/bazi/ylc/health";
import * as lifetime from "@/lib/bazi/ylc/lifetime";
import * as love from "@/lib/bazi/ylc/love";
import * as partners from "@/lib/bazi/ylc/partners";
import { patronText } from "@/lib/bazi/ylc/patron";
import type { YlcInput } from "@/lib/bazi/ylc/relations";
import { studyText, subjectsText } from "@/lib/bazi/ylc/study";
import { hiddenTalentText, talentText } from "@/lib/bazi/ylc/talent";
import { transferText } from "@/lib/bazi/ylc/transfer";

/** ข้อความภาพรวม (เหมือนกันทุกคน) — คีย์ = รหัสบทใน CHAPTER_OUTLINE */
export const YLC_INTROS: Record<string, string> = {
  benefactor: patronTexts.intro,
  talent: talentTexts.intro,
  family: familyTexts.intro,
  love_partner: loveTexts.intro,
  friends_foes: friendTexts.intro,
  partnership: partnerTexts.intro,
  subordinates: helperTexts.intro,
  education: studyTexts.intro,
  turning_points: lifetimeTexts.intro,
  health: healthTexts.intro,
  colors_directions: colorTexts.intro,
  guardian_deities: deityTexts.intro,
};

export const YLC_SECTIONS = {
  transfer: (i) => transferText(i.chart),
  "patron.people": patronText,
  "patron.advice": () => patronTexts.advice,
  "talent.main": (i) => talentText(i.chart),
  "talent.hidden": (i) => hiddenTalentText(i.chart),
  "talent.advice": () => talentTexts.advice,
  "family.grandparents": (i) => family.grandparentsText(i.chart),
  "family.home": (i) => family.parentsHomeText(i.chart),
  "family.father": (i) => family.parentText(i.chart, "father"),
  "family.mother": (i) => family.parentText(i.chart, "mother"),
  "family.caution": (i) => family.familyCautionText(i.chart),
  "family.advice": () => familyTexts.advice,
  "love.marriage": love.marriageText,
  // ลักษณะคู่และจังหวะมีคู่คิดต่างกันตามเพศ — ไม่รู้เพศ = ไม่ทาย
  "love.spouse": (i) => (i.gender ? love.spouseText(i) : ""),
  "love.timing": (i) => (i.gender ? love.loveTimingText(i) : ""),
  "love.caution": love.loveCautionText,
  "love.advice": love.loveAdviceText,
  "friends.true": (i) => friends.friendsText(i.chart),
  "friends.caution": (i) => friends.friendCautionText(i.chart),
  "friends.enemies": (i) => friends.enemiesText(i.chart),
  "friends.enemyCaution": (i) => friends.enemyCautionText(i.chart),
  "partner.who": (i) => partners.partnerText(i.chart),
  "partner.money": (i) => partners.partnerMoneyText(i.chart),
  "partner.advice": (i) => partners.partnerAdviceText(i.chart),
  "helper.who": (i) => partners.helperText(i.chart),
  "helper.money": (i) => partners.helperMoneyText(i.chart),
  "helper.advice": (i) => partners.helperAdviceText(i.chart),
  "study.style": (i) => studyText(i.chart),
  "study.subjects": subjectsText,
  "life.periods": lifetime.lifetimeText,
  "life.summary": lifetime.lifetimeSummaryText,
  "health.spots": health.healthSpotsText,
  "health.elements": health.healthElementsText,
  "health.advice": health.healthAdviceText,
  "colors.colors": colors.colorsText,
  "colors.clothes": colors.clothesText,
  "colors.jewelry": (i) => colors.jewelryText(i.chart),
  "colors.wallet": (i) => colors.walletText(i.chart),
  "colors.car": (i) => colors.carText(i.chart),
  "colors.animals": colors.animalsText,
  "colors.directions": colors.directionsText,
  "colors.advice": colors.colorAdviceText,
  "deity.protect": deities.protectorText,
  "deity.work": deities.workDeityText,
  "deity.wealth": deities.wealthDeityText,
  "deity.merit": deities.meritText,
  "deity.precepts": deities.preceptText,
} satisfies Record<string, (input: YlcInput) => string>;

export type YlcSection = keyof typeof YLC_SECTIONS;

/** ผังดวงของระบบ → ข้อมูลที่บท Your Life Code ใช้ (null = เสาไม่ครบ) */
export function toYlcInput(facts: ChartFacts, thisYear = new Date().getFullYear()): YlcInput | null {
  const chart = toYlcChart(facts.pillars);
  if (!chart) return null;
  return {
    chart,
    strengthId: chartStrengthId(facts),
    strengthScore: facts.strengthScore,
    gender: facts.gender === "male" || facts.gender === "female" ? facts.gender : undefined,
    birthYear: facts.birthYear,
    age: facts.birthYear ? thisYear - facts.birthYear + 1 : undefined,
    luck: facts.daYun.flatMap((d) =>
      d.phases.map((p) => ({ char: p.symbol, startAge: p.startAge, endAge: p.endAge, isCurrent: p.isCurrent })),
    ),
  };
}
