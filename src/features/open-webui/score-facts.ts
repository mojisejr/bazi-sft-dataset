/**
 * คะแนนสกิล 4 แถบสำหรับแชทเสี่ยวมู่ — เลขเดียวกับหน้า "ดวงของฉัน" และเล่ม Planner (สูตร Ver1)
 * กราฟเส้นทางชีวิตไม่ใส่เลข เพราะบนเว็บเปิดให้เฉพาะสมาชิกที่จ่ายเงิน
 */
import { type CalculatedStateValue } from "@/lib/bazi/schema-types";

type Skill = "wealth" | "career" | "friends" | "learning";

/** ชื่อบนหน้าเว็บ + เรื่องที่ชื่อนั้นหมายถึง + คำที่หน้าเว็บขึ้นเมื่อไม่มีคะแนน */
const SKILLS: ReadonlyArray<{ key: Skill; name: string; none: string }> = [
  { key: "wealth", name: "สกิลเรียกทรัพย์ (การเงิน)", none: "ยังไม่มีคะแนน เพราะไม่มีลาภในเสาให้คำนวณ หน้าเว็บขึ้นว่า ค่อย ๆ สร้าง" },
  { key: "career", name: "ตัวท็อป (การงาน)", none: "ยังไม่มีคะแนน" },
  { key: "friends", name: "สกิลอินฟลู (เพื่อนและสังคม)", none: "ยังไม่มีคะแนน" },
  { key: "learning", name: "สกิลเรียนรู้", none: "ยังไม่มีคะแนน เพราะต้องทราบเวลาเกิด" },
];

export function formatSkillScores(state: Pick<CalculatedStateValue, "domainPower"> | null | undefined): string | null {
  const power = state?.domainPower;
  if (!power) {
    return null;
  }
  const items = SKILLS.map(({ key, name, none }) => {
    const score = power[key].score;
    return `${name} ${score == null ? none : `${Math.round(score)}%`}`;
  });
  return [
    `- คะแนนสกิล (เลขเดียวกับหน้า ดวงของฉัน): ${items.join(" · ")}`,
    "  ใช้เมื่อถูกถามถึงคะแนนหรือสกิล และต้องตรงตามนี้ ห้ามแต่งเลขหรือเกรดเอง ถ้าถามเลขของกราฟเส้นทางชีวิต ให้ชวนเปิดดูในหน้า ดวงของฉัน",
  ].join("\n");
}
