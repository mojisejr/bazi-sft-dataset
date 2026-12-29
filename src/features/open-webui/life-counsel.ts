/**
 * ตัดสินว่าข้อความนี้ต้อง "ปลอบใจ+ให้ทางออก" ไหม แล้วหยิบใบจากต้นไม้ความรู้ (ซินแสนุ้ย 2026-12-23).
 * แยกจาก route เพื่อทดสอบได้โดยไม่ต้องเรียก LLM/DB.
 */
import { topicIdToDomain, type OpenWebUiTriageResult } from "@/features/open-webui/triage";
import { branchesFromText, formatTreePick, isDistressed, pickFromTree, wantsLifeCounsel } from "@/lib/bazi/knowledge-tree/select";
import type { TreeIndex } from "@/lib/bazi/knowledge-tree/search";
import { getKnowledgeTreeIndex } from "@/lib/bazi/knowledge-tree/tree.server";
import type { TreeBranch } from "@/lib/bazi/knowledge-tree/types";
import { plannerAsk } from "@/lib/bazi/planner2570/chat";

const TOPIC_BY_BRANCH: Partial<Record<TreeBranch, string>> = {
  love: "love_partner",
  work: "career_potential",
  money: "wealth_and_investment",
  health: "health",
};
const FAMILY_RE = /พ่อ|แม่|ลูก(?!ค้า|น้อง|ดวง)|ญาติ|ครอบครัว|พี่น้อง/;
const PARTNER_RE = /แฟน|สามี|ภรรยา|เมีย|ผัว|คนรัก|อกหัก|คู่ครอง/;

export function isLifeCounsel(message: string, triage: OpenWebUiTriageResult, now: Date = new Date()): boolean {
  // "เดือนหน้าการเงินทำยังไงดี" = ถามแผนของช่วงนั้น → Planner ตอบ (มีควรทำ/ควรเลี่ยงของดวงเอง). ทุกข์ใจอยู่ → ปลอบใจก่อนเสมอ
  if (!isDistressed(message) && plannerAsk(message, triage.timeframe, now)) return false;
  return triage.life?.counsel === true || wantsLifeCounsel(message);
}

/**
 * ปรับเส้นทางให้เข้ากับการให้คำปรึกษา:
 *  - รู้วันเกิดแล้ว → ขึ้นดวงหัวข้อที่ตรงเรื่อง (มีส่วน "ทางดวง" จริง) แทนการจั่วไพ่/คุยเล่น
 *  - ยังไม่รู้วันเกิด → ปลอบใจก่อน ไม่เปิดด้วยการทวงวันเกิด
 */
export function routeForCounsel(message: string, triage: OpenWebUiTriageResult, options: { keepCards: boolean }): void {
  if (triage.topicId === "card_reading" && options.keepCards) return;
  const setConsult = (value: boolean) => {
    triage.requiresBaziConsult = value;
    triage.classification.requiresBaziConsult = value;
  };
  const outsideChart = ["card_reading", "off_topic", "chit_chat"].includes(triage.topicId);
  if (!triage.extraction.isComplete) {
    if (outsideChart) triage.topicId = "chit_chat";
    setConsult(false);
    return;
  }
  if (!outsideChart) return;
  const branch = triage.life?.branch ?? branchesFromText(message)[0];
  const topic = branch === "love" && FAMILY_RE.test(message) && !PARTNER_RE.test(message)
    ? "family"
    : (branch && TOPIC_BY_BRANCH[branch]) || "turning_points";
  triage.topicId = topic;
  triage.classification.intent = topicIdToDomain(topic);
  setConsult(true);
}

export type LifeKnowledge = { counsel: string | null; knowledge: string | null };

/** หยิบใบจากต้นไม้ — โหลดไม่ได้/ไม่ตรง = null ทั้งคู่ (แชทตอบตามเดิม) */
export async function resolveLifeKnowledge(
  message: string,
  triage: OpenWebUiTriageResult,
  counsel: boolean,
  loadIndex: () => Promise<TreeIndex> = getKnowledgeTreeIndex,
): Promise<LifeKnowledge> {
  const pick = pickFromTree(await loadIndex(), message, {
    counsel,
    branch: triage.life?.branch ?? null,
    keywords: triage.life?.keywords ?? [],
  });
  if (!pick) return { counsel: null, knowledge: null };
  const text = formatTreePick(pick);
  return pick.mode === "counsel" ? { counsel: text, knowledge: null } : { counsel: null, knowledge: text };
}
