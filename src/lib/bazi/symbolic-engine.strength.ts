import type {
  CalculatedStateValue,
  ExplainableValue,
} from "@/lib/bazi/schema-types";
import {
  STEM_METAPHORS,
  STEM_TO_ELEMENT,
  SUPPORT_ELEMENT_METAPHORS,
  CLASH_PAIRS,
  GENERATES,
} from "@/lib/bazi/symbolic-engine.constants";
import {
  OPERATOR_FAVORABLE_BRANCHES,
  OPERATOR_FAVORABLE_STEMS,
  OPERATOR_HENG_PAIRS,
  OPERATOR_PO_STEM_BRANCH,
  OPERATOR_RELATION_PENALTIES,
  OPERATOR_STRENGTH_POSITION_WEIGHTS,
} from "@/lib/bazi/constants";
import type {
  BranchInteractionResolution,
  StrengthStageSnapshot,
  SupportedElement,
} from "@/lib/bazi/symbolic-engine.types";
import {
  TRACE_RULE_NAMES,
  TRACE_STEP_KEYS,
} from "@/lib/bazi/trace-keys";
import { resolveCanonicalStemPairStage } from "@/lib/bazi/pillar-display";

function getElement(stem: string): SupportedElement {
  const element = STEM_TO_ELEMENT[stem as keyof typeof STEM_TO_ELEMENT];

  if (!element) {
    throw new Error(`Unsupported heavenly stem: ${stem}`);
  }

  return element;
}

type OperatorContribution = {
  label: string;
  symbol: string;
  weight: number;
  source: "stem" | "branch" | "zone" | "relation";
};

type OperatorStrengthBreakdown = {
  score: number;
  stageContribution: number;
  visibleContributions: OperatorContribution[];
  hiddenContributions: OperatorContribution[];
  qiAdjustments: OperatorContribution[];
  relationAdjustments: OperatorContribution[];
  penalties: {
    clashes: number;
    punishments: number;
    harms: number;
    destructions: number;
  };
};

function isOperatorContribution(
  value: OperatorContribution | null,
): value is OperatorContribution {
  return value !== null;
}

// เชี่ยงแซตัวดีตามสเปก: เชี่ยงแซ(长生) กวงตั่ว(冠带) ลิ่มกัว(临官) ตี้อ๋วง(帝旺) ทอ(胎) เอี้ยง(养)
const GOOD_QI_STAGE_LABELS = new Set(["长生", "冠带", "临官", "帝旺", "胎", "养"]);
const BAD_QI_STAGE_LABELS = new Set(["沐浴", "衰", "病", "死", "绝"]);

function hasFavorableStem(dayMasterElement: SupportedElement, stem: string) {
  return OPERATOR_FAVORABLE_STEMS[dayMasterElement].includes(stem);
}

function hasFavorableBranch(dayMasterElement: SupportedElement, branch: string) {
  return OPERATOR_FAVORABLE_BRANCHES[dayMasterElement].includes(branch);
}

/** ราศีล่างคู่นี้ "ชง" หรือ "เฮ้ง" (12 คู่ตามตำรา) กันไหม — ซำเฮ้ง/จื่อเฮ้ง ซินแสยังไม่ให้หักคะแนน */
function isClashOrHeng(left: string, right: string) {
  return [`${left}|${right}`, `${right}|${left}`].some((key) => CLASH_PAIRS.has(key) || OPERATOR_HENG_PAIRS.has(key));
}

/**
 * "ผั่ว" (破) ตามตำราเคี้ยงคุง = คู่ "ราศีบน(ก้าน) × ราศีล่าง(กิ่ง)" เฉพาะคู่
 * เช่น 戊×寅, 乙×巳, 丙×辰 — ใช้ตรวจ "ดิถี (ก้านหลักวัน) ผั่วกับราศีล่าง" ของตำแหน่งนั้น
 */
function isPoStemBranch(stem: string, branch: string) {
  return (OPERATOR_PO_STEM_BRANCH[stem] ?? []).includes(branch);
}

/**
 * โซนเชี่ยงแซ ±0.25 (ข้อ 8.2–8.7): โซนละครั้งเดียว มีตัวดีอย่างน้อย 1 ตำแหน่ง +0.25 · มีตัวเสีย −0.25
 * สองฝั่งอิสระต่อกัน และสมาชิกต่างกันได้ (ราศีบนหลักเดือนนับเฉพาะฝั่งดี)
 */
function resolveZoneQiAdjustments(
  zoneLabel: string,
  members: { good: string[]; bad: string[] },
): OperatorContribution[] {
  const out: OperatorContribution[] = [];
  if (members.good.some((stage) => GOOD_QI_STAGE_LABELS.has(stage))) {
    out.push({ label: `${zoneLabel}:good`, symbol: members.good.join(","), weight: 0.25, source: "zone" });
  }
  if (members.bad.some((stage) => BAD_QI_STAGE_LABELS.has(stage))) {
    out.push({ label: `${zoneLabel}:bad`, symbol: members.bad.join(","), weight: -0.25, source: "zone" });
  }
  return out;
}

function computeStrengthScoreBreakdown(
  dayMasterStem: string,
  pillars: CalculatedStateValue["fourPillars"],
  stages: StrengthStageSnapshot,
): OperatorStrengthBreakdown {
  const dayMasterElement = getElement(dayMasterStem);
  let score = 0;

  const visibleContributions = [
    {
      source: "branch" as const,
      label: "monthBranch",
      symbol: pillars.month.branch,
      weight: hasFavorableBranch(dayMasterElement, pillars.month.branch)
        ? OPERATOR_STRENGTH_POSITION_WEIGHTS.monthBranch
        : 0,
    },
    {
      source: "branch" as const,
      label: "dayBranch",
      symbol: pillars.day.branch,
      weight: hasFavorableBranch(dayMasterElement, pillars.day.branch)
        ? OPERATOR_STRENGTH_POSITION_WEIGHTS.dayBranch
        : 0,
    },
    {
      source: "stem" as const,
      label: "yearStem",
      symbol: pillars.year.stem,
      weight: hasFavorableStem(dayMasterElement, pillars.year.stem)
        ? OPERATOR_STRENGTH_POSITION_WEIGHTS.yearStem
        : 0,
    },
    {
      source: "stem" as const,
      label: "monthStem",
      symbol: pillars.month.stem,
      weight: hasFavorableStem(dayMasterElement, pillars.month.stem)
        ? OPERATOR_STRENGTH_POSITION_WEIGHTS.monthStem
        : 0,
    },
    {
      source: "stem" as const,
      label: "hourStem",
      symbol: pillars.hour.stem,
      weight: hasFavorableStem(dayMasterElement, pillars.hour.stem)
        ? OPERATOR_STRENGTH_POSITION_WEIGHTS.hourStem
        : 0,
    },
    {
      source: "branch" as const,
      label: "hourBranch",
      symbol: pillars.hour.branch,
      weight: hasFavorableBranch(dayMasterElement, pillars.hour.branch)
        ? OPERATOR_STRENGTH_POSITION_WEIGHTS.hourBranch
        : 0,
    },
    {
      source: "branch" as const,
      label: "yearBranch",
      symbol: pillars.year.branch,
      weight: hasFavorableBranch(dayMasterElement, pillars.year.branch)
        ? OPERATOR_STRENGTH_POSITION_WEIGHTS.yearBranch
        : 0,
    },
  ];

  for (const contribution of visibleContributions) {
    score += contribution.weight;
  }

  // สเปกความแข็งแรงไม่นับโบนัสรากธาตุ (通根) — ใช้เฉพาะคะแนนตำแหน่ง 7 ช่อง + เชี่ยงแซ + ความสัมพันธ์
  const hiddenContributions: OperatorContribution[] = [];

  // ราศีบน: เทียบเชี่ยงแซของดิถีกับก้านนั้น
  const hourStemStage = resolveCanonicalStemPairStage(dayMasterStem, pillars.hour.stem);
  const monthStemStage = resolveCanonicalStemPairStage(dayMasterStem, pillars.month.stem);
  const yearStemStage = resolveCanonicalStemPairStage(dayMasterStem, pillars.year.stem);

  const qiAdjustments = [
    // 8.2 / 8.5
    ...resolveZoneQiAdjustments("dayMonthBranchZone", {
      good: [stages.day, stages.month],
      bad: [stages.day, stages.month],
    }),
    // 8.3 / 8.6
    ...resolveZoneQiAdjustments("hourMonthStemZone", {
      good: [hourStemStage, stages.hour, monthStemStage],
      bad: [hourStemStage, stages.hour],
    }),
    // 8.4 / 8.7
    ...resolveZoneQiAdjustments("yearZone", {
      good: [yearStemStage, stages.year],
      bad: [yearStemStage, stages.year],
    }),
  ];

  for (const adjustment of qiAdjustments) {
    score += adjustment.weight;
  }

  // ความสัมพันธ์ที่หักคะแนน (−0.25 ต่อรายการ ตามสเปก):
  //  • ดิถี (ก้านหลักวัน) "ผั่ว" (破) กับราศีล่างหลักวัน และ/หรือ ราศีล่างหลักเดือน (ก้าน×กิ่ง)
  //  • ราศีล่างหลักเดือน–หลักวัน และ ราศีล่างหลักวัน–หลักยาม "ชง/เฮ้ง" (冲/刑)
  const relationAdjustments = [
    isPoStemBranch(dayMasterStem, pillars.day.branch)
      ? {
          label: "dayBranchVsDayMasterPo",
          symbol: `${dayMasterStem}破${pillars.day.branch}`,
          weight: -OPERATOR_RELATION_PENALTIES.dayBranchVsDayMasterPo,
          source: "relation" as const,
        }
      : null,
    isPoStemBranch(dayMasterStem, pillars.month.branch)
      ? {
          label: "monthBranchVsDayMasterPo",
          symbol: `${dayMasterStem}破${pillars.month.branch}`,
          weight: -OPERATOR_RELATION_PENALTIES.monthBranchVsDayMasterPo,
          source: "relation" as const,
        }
      : null,
    isClashOrHeng(pillars.month.branch, pillars.day.branch)
      ? {
          label: "monthBranchVsDayBranchConflict",
          symbol: `${pillars.month.branch}${pillars.day.branch}`,
          weight: -OPERATOR_RELATION_PENALTIES.monthBranchVsDayBranchConflict,
          source: "relation" as const,
        }
      : null,
    isClashOrHeng(pillars.day.branch, pillars.hour.branch)
      ? {
          label: "dayBranchVsHourBranchConflict",
          symbol: `${pillars.day.branch}${pillars.hour.branch}`,
          weight: -OPERATOR_RELATION_PENALTIES.dayBranchVsHourBranchConflict,
          source: "relation" as const,
        }
      : null,
  ].filter(isOperatorContribution) as OperatorContribution[];

  const penalties = {
    clashes: 0,
    punishments: 0,
    harms: 0,
    destructions: 0,
  };

  for (const adjustment of relationAdjustments) {
    score += adjustment.weight;
    penalties.clashes += Math.abs(adjustment.weight);
  }

  return {
    score: Number(score.toFixed(2)),
    stageContribution: 0,
    visibleContributions,
    hiddenContributions,
    qiAdjustments,
    relationAdjustments,
    penalties,
  };
}

export function buildStrengthScoreExplainable(
  dayMasterStem: string,
  pillars: CalculatedStateValue["fourPillars"],
  stages: StrengthStageSnapshot,
  interactionResolution: BranchInteractionResolution,
): ExplainableValue<number> {
  const breakdown = computeStrengthScoreBreakdown(
    dayMasterStem,
    pillars,
    stages,
  );

  return {
    value: breakdown.score,
    trace: {
      engine: "orthodox-override",
      ruleName: TRACE_RULE_NAMES.strengthScore,
      steps: [],
      stepKeys: [
        TRACE_STEP_KEYS.strengthScore.weightStages,
        TRACE_STEP_KEYS.strengthScore.addRelations,
        TRACE_STEP_KEYS.strengthScore.applyPenalties,
      ],
      rawVariables: {
        dayMasterStem,
        stages,
        monthBranchTwelveQiStage: stages.month,
        activeCombinations: interactionResolution.activeCombinations,
        activeClashes: interactionResolution.activeClashes,
        activePunishments: interactionResolution.activePunishments,
        activeHarms: interactionResolution.activeHarms,
        activeDestructions: interactionResolution.activeDestructions,
        visibleContributions: breakdown.visibleContributions,
        qiAdjustments: breakdown.qiAdjustments,
        relationAdjustments: breakdown.relationAdjustments,
        result: breakdown.score,
      },
    },
  };
}

export function buildElementMetaphors(dayMasterStem: string) {
  const dayMasterElement = getElement(dayMasterStem);
  const resourceElement = Object.entries(GENERATES).find(([, produced]) => produced === dayMasterElement)?.[0];

  return [
    {
      element: dayMasterElement,
      metaphor: STEM_METAPHORS[dayMasterStem as keyof typeof STEM_METAPHORS],
    },
    ...(resourceElement
      ? [
          {
            element: resourceElement,
            metaphor:
              SUPPORT_ELEMENT_METAPHORS[
                resourceElement as keyof typeof SUPPORT_ELEMENT_METAPHORS
              ],
          },
        ]
      : []),
  ];
}
