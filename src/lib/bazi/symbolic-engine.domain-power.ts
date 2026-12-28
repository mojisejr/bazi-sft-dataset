/**
 * ค่าพลัง 4 ด้าน (แถบสกิลในหน้าดวงของฉัน) = สูตรช่อง 3B ของเล่ม Planner Ver1
 *   career   ตัวท็อป        วัน × เดือน
 *   friends  สกิลอินฟลู      วัน × ปี
 *   learning สกิลเรียนรู้     วัน × ยาม (null เมื่อไม่ทราบเวลาเกิด)
 *   wealth   สกิลเรียกทรัพย์  วัน/เดือน × เสาที่มีลาภ (null เมื่อดวงไม่มีลาภให้คำนวณ)
 *
 * เดิม (ก่อน 28 ธ.ค. 2569) เปิดตารางจาก Excel "การหาค่าพลัง" — ด้านเพื่อนดูแค่เสาวันตัวเดียว
 * คนละสูตรกับเล่ม จึงได้เลขไม่ตรงกัน. สูตรจริงอยู่ที่ ver1-scores.ts
 */
import friendsJson from "@/lib/bazi/data/domain-power/friends.json";
import type { DomainPowerBandValue, DomainPowerScoreValue, DomainPowerValue } from "@/lib/bazi/schema-types";
import { skillScores, type Ver1Chart, type Ver1Skill } from "@/lib/bazi/ver1-scores";

export type DomainPowerChart = Ver1Chart;

/** แปลงค่า 0–1 เป็นช่วงพลัง (quintile) */
export function classifyDomainPowerBand(coefficient: number): DomainPowerBandValue {
  if (coefficient < 0.2) return "very-weak";
  if (coefficient < 0.4) return "weak";
  if (coefficient < 0.6) return "balanced";
  if (coefficient < 0.8) return "strong";
  return "very-strong";
}

function toScore(skill: Ver1Skill): DomainPowerScoreValue {
  if (!skill) return { score: null, coefficient: null, band: null, basis: [] };
  return {
    score: skill.percent,
    coefficient: Math.round(skill.value * 1e6) / 1e6,
    band: classifyDomainPowerBand(skill.value),
    basis: skill.basis,
  };
}

export const computeCareerPower = (chart: DomainPowerChart) => toScore(skillScores(chart).career);
export const computeLearningPower = (chart: DomainPowerChart) => toScore(skillScores(chart).learning);
export const computeFriendsPower = (chart: DomainPowerChart) => toScore(skillScores(chart).friends);
export const computeWealthPower = (chart: DomainPowerChart) => toScore(skillScores(chart).wealth);

const FRIENDS_TEXT = friendsJson as Record<string, { interpretation: string | null }>;
/** ข้อความเรื่องเพื่อนตามเสาวัน (ใช้เฉพาะข้อความ — ตัวเลขของตารางนี้เลิกใช้แล้ว) */
export function friendsText(day: Ver1Chart["day"]): string | null {
  return FRIENDS_TEXT[`${day.stem}${day.branch}`.normalize("NFKC")]?.interpretation ?? null;
}

/** คำนวณค่าพลังครบทั้ง 4 ด้านจากเสาของดวง */
export function computeDomainPower(chart: DomainPowerChart): DomainPowerValue {
  const s = skillScores(chart);
  return { career: toScore(s.career), learning: toScore(s.learning), friends: toScore(s.friends), wealth: toScore(s.wealth) };
}
