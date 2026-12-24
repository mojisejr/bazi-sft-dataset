/** บทที่ 11 — การเรียน = ธาตุถ่ายเทของดิถี (ไล่ระดับ 1→4 พบแล้วหยุด) */
import { DAY, HOUR, adjustElements, paragraphs, sentence, type YlcInput } from "@/lib/bazi/ylc/relations";
import { ELEMENTS_TH, isStem, stageOf, type YlcChart } from "@/lib/bazi/ylc/chart";
import data from "@/lib/bazi/ylc/content/ylc-study.json";
import { transfers } from "@/lib/bazi/ylc/wealth";

type Style = { style: string; plus: string; minus: string; inner: string; fix: string };
const stages = data.stages as Record<string, Style>;
const subjects = data.subjects as Record<string, string[]>;

/** main = ตัวที่ชัดที่สุด (หลักปีก่อน) · inner = ราศีบนหลักยาม (ความคิดภายใน) */
export function studyStages(chart: YlcChart): { main: string; inner: string | null } | null {
  const items = transfers(chart);
  const inner = items.find((t) => t.col === HOUR && t.level === 1 && isStem(t.char));
  const main = items.find((t) => t !== inner) ?? inner;
  if (!main) return null;
  const innerStage = inner && inner !== main ? stageOf(chart[DAY].stem, inner.char) : null;
  return { main: main.a, inner: innerStage === main.a ? null : innerStage };
}

export function studyText(chart: YlcChart): string {
  const found = studyStages(chart);
  if (!found) {
    return "ในพื้นดวงของคุณ พลังด้านการเรียนยังไม่เด่นชัด การเรียนจึงขึ้นกับจังหวะชีวิตและสภาพแวดล้อมเป็นหลัก วิธีที่จะทำให้ก้าวหน้าคือ เลือกเรียนทักษะที่ใช้ในงานได้จริง เรียนทีละเรื่องให้จบ และอยู่ใกล้คนที่รักการเรียนรู้";
  }
  const main = stages[found.main]!;
  const inner = found.inner ? stages[found.inner]! : null;
  return sentence([
    `การเรียนของคุณเป็นแบบ${main.style}`,
    `จุดดีคือ${main.plus}`,
    `จุดด้อยคือ${main.minus}`,
    inner && `ลึก ๆ ในใจคุณ${inner.inner}`,
    `วิธีที่จะทำให้โชคลาภเพิ่มพูนและหน้าที่การงานก้าวหน้า คือ ${main.fix}`,
    inner && `พร้อมทั้งนำความคิดในใจออกมาใช้จริง โดย${inner.fix}`,
  ]);
}

/** วิชาตามธาตุปรับดวง */
export function subjectsText(input: YlcInput): string {
  const groups = adjustElements(input).map((e) => subjects[ELEMENTS_TH[e]!]!);
  return paragraphs([
    "วิชาที่เหมาะกับคุณและช่วยเสริมดวง มีดังนี้",
    ...groups.map(
      (list, i) =>
        `**${groups.length === 1 || i === 0 ? "กลุ่มแรก (ช่วยเสริมดวงมากที่สุด)" : "กลุ่มที่สอง"}**\n${list.map((x) => `• ${x}`).join("\n")}`,
    ),
  ]);
}
