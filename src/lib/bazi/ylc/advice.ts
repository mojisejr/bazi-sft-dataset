/**
 * บทที่ 1 ข้อ 11 — ข้อเสนอแนะ: ปรับนิสัยด้วยธาตุที่เสริมดวง (ฉบับร่างของซินแสนุ้ย 2026-12-21)
 */
import data from "@/lib/bazi/ylc/content/ylc-advice.json";
import {
  ELEMENTS_TH,
  elementIndex,
  isMotherFlooded,
  roleOf,
  type Role,
  type YlcChart,
  type YlcElement,
} from "@/lib/bazi/ylc/chart";

const STEP: Record<Role, number> = { same: 0, output: 1, wealth: 2, power: 3, resource: 4 };

/** ธาตุส่งเสริมล้น: ใช้ธาตุตามธรรมชาติของดิถี แทนระดับจากคะแนน (ดินที่ไฟเยอะ ใช้กฎปกติ) */
const FLOODED: Partial<Record<YlcElement, Role[]>> = {
  ไม้: ["same"], // ไม้ลอยน้ำ ต้องการเสาไม้ให้ยึดเกาะ
  ไฟ: ["same", "output"], // ป่าดงดิบ แสงส่องไม่ถึง ใช้ไฟและดิน
  ทอง: ["same"], // ดินขาดแร่ธาตุ ต้องเติมแร่
  น้ำ: ["same", "output"], // น้ำเจือจาง แล้วให้ต้นไม้ดูดแร่ธาตุ
};

export function adviceParagraphs(chart: YlcChart, strengthId: string): string[] {
  const dm = chart[1].stem;
  const self = ELEMENTS_TH[elementIndex(dm)]!;
  const weak = strengthId === "weak" || strengthId === "very-weak";
  const flooded = isMotherFlooded(chart) ? FLOODED[self] : undefined;
  const threatened = chart.some((p) => roleOf(dm, p.stem) === "power" || roleOf(dm, p.branch) === "power");

  const roles: Role[] =
    flooded ??
    (weak
      ? threatened
        ? ["resource", "same"] // มีธาตุพิฆาตดิถี = มีภัยคุกคาม ต้องเน้นธาตุส่งเสริมก่อน
        : ["same", "resource"]
      : strengthId === "very-strong"
        ? ["output"]
        : ["output", "wealth"]);

  return roles.map((role, i) => {
    const el = ELEMENTS_TH[(elementIndex(dm) + STEP[role]) % 5]!;
    const lead = !flooded && weak && threatened && i === 0 ? "เน้นพัฒนานิสัย" : "พัฒนานิสัย";
    return `${lead}ธาตุ${el}: ${data.develop_texts[el]}`;
  });
}
