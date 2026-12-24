/**
 * บทที่ 1 ข้อ 10 — สิ่งพึงระวัง (ฉบับร่างของซินแสนุ้ย 2026-12-21)
 * ลำดับ: ชง/ไห่/เฮ้งรายคู่ → จื่อเฮ้ง → ซำเฮ้ง → ผั่ว → ขุมทรัพย์ → ตัวทำลายขุมทรัพย์ → เจ๊าะ/ซวย/ซี่
 */
import data from "@/lib/bazi/ylc/content/ylc-cautions.json";
import { BRANCH_COMBINATION_TRANSFORMS } from "@/lib/bazi/symbolic-engine.constants";
import { elementIndex, isPhua, roleOf, stageOf, type PillarTh, type YlcChart } from "@/lib/bazi/ylc/chart";

type Dict = Record<string, string>;
const at = (map: unknown, key: string): string => (map as Dict)[key] ?? "";
const pairText = (map: Dict, a: string, b: string): string => map[a + b] ?? map[b + a] ?? "";

const TRANSFORM_INDEX: Record<string, number> = { wood: 0, fire: 1, earth: 2, metal: 3, water: 4 };

/** ประโยคสั้นเรื่องขุมทรัพย์ ตามที่ซินแสใช้ในดวงที่ตรวจแล้ว */
const TREASURY_BASE: Dict = {
  甲: "เงินทองของคุณมักมาช้า ต้องอดทนทั้งตอนหาและตอนเก็บ",
  丙: "ทรัพย์สินของคุณโตจากการเก็บเล็กผสมน้อย",
  丁: "คุณมีแววสะสมทรัพย์สินอย่างที่ดินหรือบ้าน",
  乙: "ความรู้และวิชาคือทางหาเงินของคุณ",
  戊: "ความรู้และวิชาคือทางหาเงินของคุณ",
  庚: "ความรู้และวิชาคือทางหาเงินของคุณ",
  壬: "ความรู้และวิชาคือทางหาเงินของคุณ",
  己: "เงินทองของคุณมักมาช้า ต้องอดทนเก็บสะสม",
  辛: "เงินทองของคุณมักมาช้า ต้องอดทนเก็บสะสม",
  癸: "เงินทองของคุณมักมาช้า ต้องอดทนเก็บสะสม",
};
const TREASURY_PILLAR: Record<PillarTh, string> = {
  ปี: "ปู่ย่าตายายหรือลูกค้า",
  เดือน: "พ่อแม่ ธุรกิจ หรือที่ทำงาน",
  วัน: "คู่ครอง พี่น้อง หรือหุ้นส่วน",
  ยาม: "ลูกหลานหรือบริวาร",
};
const LEAK_PILLAR: Dict = {
  ปี: "ลูกค้าหรือสังคมภายนอก",
  เดือน: "ครอบครัวหรือธุรกิจ",
  ยาม: "ลูกหลานหรือลูกน้อง",
};
const LEAK_ROLE: Dict = {
  output: "คุณชอบลงทุนและจับจ่าย",
  resource: "มักหมดไปกับผู้ใหญ่หรือคนที่พึ่งพา",
  power: "มักหมดไปกับภาระ หน้าที่ หรือหนี้สิน",
};
/** ย่อจาก chaikho_destroyer_stage_extra — ลิ่มกัว เชี่ยงแซ เจ๊าะ มาจากดวงที่ตรวจแล้ว */
const LEAK_STAGE: Dict = {
  เชี่ยงแซ: "โดยเฉพาะเรื่องใหม่ ๆ",
  หมกยก: "โดยเฉพาะเรื่องที่หลงใหลจนยั้งไม่อยู่",
  กวงตั่ว: "โดยเฉพาะเรื่องความรู้หรือการเรียน",
  ลิ่มกัว: "โดยเฉพาะเรื่องหน้าตา",
  ตี้อ๋วง: "โดยเฉพาะเรื่องอำนาจหรือการอยากเป็นใหญ่",
  ซวย: "โดยเฉพาะของเก่าหรือวิธีเดิมที่ไม่ทันสมัย",
  แป่: "และเปลี่ยนไปเรื่อยจนเงินกระจัดกระจาย",
  ซี่: "เพราะปล่อยปละ ไม่ได้ดูแล",
  หมอ: "โดยเฉพาะเรื่องที่ปิดบังหรือเก็บซ่อนไว้",
  เจ๊าะ: "และบางครั้งเสียหายจนต้องเริ่มใหม่",
  ทอ: "โดยเฉพาะเรื่องเล็ก ๆ ที่ต้องคอยดูแล",
  เอี๊ยง: "โดยเฉพาะเรื่องที่ต้องคอยประคับประคองดูแล",
};

type Chaikho = {
  treasury: string;
  helpers: Array<{ branches: string[]; text: string }>;
  loss: { branches: string[] };
  destroyers: Dict;
};

/** คืน [] เมื่อไม่มีข้อควรระวัง */
export function cautionParagraphs(chart: YlcChart): string[] {
  const dm = chart[1].stem;
  const out: string[] = [];
  const people = (n: PillarTh) => at(data.people_by_pillar, n);

  // ── ซำเฮ้ง (มีครบ 3 ตัวของกลุ่ม) — คู่ที่อยู่ในกลุ่มนี้ไม่ทายซ้ำ
  const samHeng = Object.values(data.sam_heng).filter(
    (g) => new Set(chart.map((p) => p.branch).filter((b) => g.branches.includes(b))).size >= g.min_count,
  );
  const inSamHeng = (a: string, b: string) => samHeng.some((g) => g.branches.includes(a) && g.branches.includes(b));

  // ── ชง ไห่ เฮ้ง ทุกคู่ราศีล่าง
  for (let i = 0; i < 4; i += 1) {
    for (let j = i + 1; j < 4; j += 1) {
      const [a, b] = [chart[i]!, chart[j]!];
      if (a.branch === b.branch || inSamHeng(a.branch, b.branch)) continue;
      const often = at(data.frequency_with_day, `${a.name}-${b.name}`) || at(data.frequency_with_day, `${b.name}-${a.name}`);
      const say = (x: PillarTh, y: PillarTh, text: string) =>
        text && out.push([`เรื่องระหว่าง${people(x)}กับ${people(y)}: ${text}`, often].filter(Boolean).join(" "));
      say(a.name, b.name, pairText(data.chong, a.branch, b.branch));
      say(a.name, b.name, pairText(data.hai, a.branch, b.branch));
      say(a.name, b.name, at(data.heng_type1, `${a.branch}→${b.branch}`));
      say(b.name, a.name, at(data.heng_type1, `${b.branch}→${a.branch}`));
    }
  }

  for (const [branch, text] of Object.entries(data.ji_heng)) {
    if (chart.filter((p) => p.branch === branch).length >= 2) out.push(text);
  }
  samHeng.forEach((g) => out.push(g.text));

  // ── ผั่ว
  const guiren = at(data.guiren_table, dm);
  for (const p of chart.filter(isPhua)) {
    const who = at(data.phua_people, p.name);
    out.push(data.phua_text.replace("{w}", who));
    const stages = (p.name === "วัน" ? [p.branch] : [p.stem, p.branch])
      .filter((c) => guiren.includes(c))
      .map((c) => at(data.guiren_in_phua_by_stage, stageOf(dm, c)));
    if (stages.length) {
      out.push([data.guiren_in_phua.replace("{w}", who), stages.find(Boolean)].filter(Boolean).join(" "));
    }
    if (p.name !== "วัน") out.push(data.phua_cross.replace("{r}", data.roles[roleOf(dm, p.stem)]));
  }

  out.push(...treasuryParagraphs(chart));

  // ── เจ๊าะ ซวย ซี่ ทั้งราศีบน (ยกเว้นก้านวัน) และราศีล่าง
  for (const p of chart) {
    if (p.name !== "วัน") {
      const role = data.roles[roleOf(dm, p.stem)];
      const stage = stageOf(dm, p.stem);
      if (stage === "เจ๊าะ") out.push(at(data.jok_stem_by_role, role));
      if (stage === "ซวย") out.push(data.suai_stem.replace("{r}", role));
      if (stage === "ซี่") out.push(`เรื่อง${role}มักเฉื่อยหรือเบื่อง่าย ควรตั้งเป้าเล็ก ๆ ให้ขยับต่อเนื่อง`);
    }
    if (isTransformed(chart, p.branch)) continue;
    const stage = stageOf(dm, p.branch);
    if (stage === "เจ๊าะ") out.push(data.jok.replace("{w}", people(p.name)));
    if (stage === "ซวย") out.push(data.suai.replace("{w}", people(p.name)));
    if (stage === "ซี่") out.push(`เรื่องเกี่ยวกับ${people(p.name)}มักเฉื่อยหรือเบื่อง่าย ควรค่อย ๆ ขยับทีละนิด`);
  }

  const unique = [...new Set(out)];
  return unique.length ? [data.opening, ...unique] : [];
}

/** ฮะสำเร็จ: มีคู่ฮะในดวงและธาตุที่แปรมีในราศีบน — แก้เชี่ยงแซเสียได้เฉพาะตัวที่ถูกแปรธาตุจริง */
function isTransformed(chart: YlcChart, branch: string): boolean {
  return chart.some((p) => {
    const en = BRANCH_COMBINATION_TRANSFORMS.get(`${branch}|${p.branch}`);
    if (en === undefined) return false;
    const to = TRANSFORM_INDEX[en]!;
    return to !== elementIndex(branch) && chart.some((q) => elementIndex(q.stem) === to);
  });
}

function treasuryParagraphs(chart: YlcChart): string[] {
  const dm = chart[1].stem;
  const rule = (data.chaikho.by_dm as unknown as Record<string, Chaikho>)[dm]!;
  const out: string[] = [];

  // ขุมทรัพย์มีทุกคน — เสาที่มีขุมคลัง ตัวช่วยเสาติดกัน และขุมคลังอื่นที่ทำให้เสียหาย เพิ่มเมื่อพบในดวง
  const parts = [TREASURY_BASE[dm]!];
  const seats = chart.flatMap((p, i) => (p.branch === rule.treasury ? [i] : []));
  if (seats.length) {
    parts.push(`มักมาทาง${seats.map((i) => TREASURY_PILLAR[chart[i]!.name]).join(" และ")}`);
    for (const h of rule.helpers) {
      const near = seats.some((i) => [i - 1, i + 1].some((k) => h.branches.includes(chart[k]?.branch ?? "")));
      if (near) parts.push(dm === "己" ? "ยิ่งพัฒนาฝีมือ ยิ่งต่อยอดทรัพย์สินได้" : h.text);
    }
    const lossy = chart.some((p, i) => i !== seats[0] && rule.loss.branches.includes(p.branch));
    if (lossy) parts.push("แต่เงินเก็บมักรั่วไหล ควรแยกบัญชีออมไว้");
  }
  out.push(parts.join(" "));

  // ตัวทำลายขุมทรัพย์ (100% และ 80%) ดูราศีบนหลักยาม เดือน ปี
  for (const char of Object.keys(rule.destroyers)) {
    const seen = chart.filter((p) => p.name !== "วัน" && p.stem === char);
    if (!seen.length) continue;
    out.push(
      [
        "ระวังเรื่องเงิน",
        LEAK_ROLE[roleOf(dm, char)],
        LEAK_STAGE[stageOf(dm, char)],
        `ส่วนใหญ่รั่วไหลทาง${seen.map((p) => LEAK_PILLAR[p.name]).join(" และ")}`,
        "ไม่ควรให้คนกลุ่มนี้ดูแลเงินแทนคุณ",
      ].join(" "),
    );
  }
  return out;
}

/** ข้อความสั้นรายข้อสำหรับการ์ด/เล่มที่พื้นที่จำกัด (ตัดประโยคเปิดออก) */
export function cautionHighlights(body: string): string[] {
  return body.split(/\n{2,}/).map((s) => s.trim()).filter((s) => s && s !== data.opening);
}
