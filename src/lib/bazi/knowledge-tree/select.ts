/**
 * คำถาม → เลือกกิ่งเอง → หยิบใบมาให้เสี่ยวมู่ใช้ตอบ (ซินแสนุ้ย 2026-12-23). PURE.
 *
 * เลือกกิ่งจาก 2 ทาง: ผล triage ของแชท (เข้าใจประโยคอ้อม ๆ) + คำตรงตัวในคำถาม (กันกรณี triage ไม่ตอบ).
 * โหมด "ให้คำปรึกษา" หยิบเนื้อจากกิ่งของเรื่องนั้น + มุมเต๋า + มุมพุทธ + มุม mindset อย่างละท่อน.
 */
import { buildTreeIndex, searchTree, words, type TreeHit, type TreeIndex } from "@/lib/bazi/knowledge-tree/search";
import type { TreeBranch, TreeLens } from "@/lib/bazi/knowledge-tree/types";

export { buildTreeIndex };

type LifeRule = { branch: TreeBranch; match: RegExp };

const LIFE_RULES: readonly LifeRule[] = [
  { branch: "love", match: /แฟน|สามี|ภรรยา|เมีย|ผัว|คนรัก|ความรัก|อกหัก|เลิกกัน|บอกเลิก|คู่ครอง|นอกใจ|มือที่สาม|โสด|คนคุย|หย่า|แต่งงาน|พ่อแม่|ลูก(?!ค้า|น้อง|ดวง)|ครอบครัว|แม่|พ่อ|ญาติ|ปู่|ย่า|ตา ?ยาย/ },
  { branch: "work", match: /งาน(?!แต่ง|ศพ|บุญ|วัด)|เจ้านาย|หัวหน้า|ลูกน้อง|บริษัท|ธุรกิจ|ลูกค้า|ยอดขาย|ขายของ|ค้าขาย|ตกงาน|ลาออก|ไล่ออก|เลย์ออฟ|กิจการ/ },
  { branch: "money", match: /เงิน|หนี้|รายได้|รายจ่าย|ค่าใช้จ่าย|เก็บออม|ออมเงิน|ล้มละลาย|ผ่อน|กู้|เกษียณ|จน(?=\s|$)|ถังแตก/ },
  { branch: "health", match: /สุขภาพ|ป่วย|เจ็บ|โรค|นอนไม่หลับ|นอนน้อย|น้ำหนัก|ออกกำลัง|หมอ|รักษา/ },
  { branch: "mind", match: /เครียด|กังวล|วิตก|ซึมเศร้า|เศร้า|ร้องไห้|หมดไฟ|เหงา|โดดเดี่ยว|โกรธ|กลัว|คิดมาก|ฟุ้งซ่าน|เจ็บปวด|แผลใจ|เสียใจ|เหนื่อย|ท้อ/ },
  { branch: "self", match: /ขี้เกียจ|วินัย|ผัดวัน|เป้าหมาย|พัฒนาตัวเอง|ความมั่นใจ|ไม่มั่นใจ|ล้มเหลว|เริ่มใหม่|เริ่มต้นใหม่|เปลี่ยนตัวเอง|นิสัย|ไร้ค่า|ไม่เก่ง|อิจฉา/ },
  { branch: "dharma", match: /ทำบุญ|กรรม|ธรรมะ|สมาธิ|ภาวนา|ศีล|ปล่อยวาง|ให้อภัย|อโหสิ|เวร|เต๋า|พระพุทธ|สวดมนต์/ },
];

export function branchesFromText(message: string): TreeBranch[] {
  return LIFE_RULES.filter((r) => r.match.test(message)).map((r) => r.branch);
}

// ระบายความรู้สึก/กำลังทุกข์ → ต้องปลอบใจก่อน
const DISTRESS_RE =
  /ท้อ(?!ง)|เหนื่อย(ใจ|มาก|จัง|กับ|ล้า|เหลือเกิน)|เครียด|เสียใจ|ร้องไห้|อกหัก|เจ็บปวด|หมด(กำลังใจ|ไฟ|แรง|หนทาง)|ทุกข์|ทรมาน|กังวล|กลัวว่า|วิตก|ซึมเศร้า|เศร้า|เหงา|โดดเดี่ยว|ผิดหวัง|ล้มเหลว|ล้มละลาย|รู้สึก(แย่|ผิด|ไร้ค่า|ไม่ดีพอ|ว่างเปล่า|หมด)|ไร้ค่า|ไม่มีใคร(เข้าใจ|รัก|สนใจ)|ทำใจ|นอนไม่หลับ|คิดมาก|โดน(ไล่ออก|โกง|หักหลัง|เท|ทิ้ง|บอกเลิก|หลอก)|ถูก(ไล่ออก|โกง|หักหลัง|ทิ้ง|บอกเลิก|หลอก)|บอกเลิก|เป็นหนี้|หนี้(เยอะ|ท่วม|สิน)|ไปต่อไม่ไหว|ไม่มีความสุข|ชีวิต(พัง|แย่|ตกต่ำ)/;
// ขอทางออก/ข้อคิดเรื่องชีวิต
const ADVICE_RE =
  /ทำ(ยังไง|อย่างไร|ไง)(ดี|ให้)|ต้องทำ(ยังไง|อย่างไร)|รับมือ|จัดการ(กับ|ยังไง)|แก้(นิสัย|ปัญหา)|ก้าวผ่าน|ผ่าน(ช่วงนี้|ไปได้)|ให้กำลังใจ|ขอ(กำลังใจ|ข้อคิด|คำปรึกษา|คำแนะนำ)|ปรึกษา|ปล่อยวาง|ให้อภัย|เริ่มต้นใหม่|เริ่มใหม่/;

/** กำลังทุกข์ใจ (ไม่ใช่แค่ขอคำแนะนำ) */
export function isDistressed(message: string): boolean {
  return DISTRESS_RE.test(message);
}

/** ทุกข์ใจ หรือขอคำแนะนำเรื่องชีวิต → ตอบแบบปลอบใจ+ให้ทางออก */
export function wantsLifeCounsel(message: string | null | undefined): boolean {
  if (typeof message !== "string") return false;
  if (DISTRESS_RE.test(message)) return true;
  return ADVICE_RE.test(message) && branchesFromText(message).length > 0;
}

// คำขยาย: ภาษาพูดของลูกดวง → คำที่ใช้ในต้นไม้
const EXPAND: readonly { match: RegExp; add: string }[] = [
  { match: /ท้อ|หมดกำลังใจ|หมดแรง|ไปต่อไม่ไหว/, add: "ท้อ ล้ม ลุก อุปสรรค อดทน ความหวัง กำลังใจ" },
  { match: /เหนื่อย|หมดไฟ/, add: "เหนื่อย พัก หมดไฟ ความเครียด" },
  { match: /เครียด|กังวล|วิตก|คิดมาก|ฟุ้งซ่าน|นอนไม่หลับ/, add: "เครียด ความคิด กังวล ลมหายใจ สงบ" },
  { match: /อกหัก|เลิก|ทำใจ|ทิ้ง|แฟนเก่า|เท(?=\s|$)/, add: "อกหัก ปล่อยมือ ปล่อยวาง วาสนา จากกัน" },
  { match: /เหงา|โดดเดี่ยว|ไม่มีใคร/, add: "เหงา อยู่คนเดียว โดดเดี่ยว" },
  { match: /หนี้/, add: "หนี้ ชำระ รายจ่าย ออม วางแผน" },
  { match: /ตกงาน|ไล่ออก|เลย์ออฟ/, add: "ตกงาน เริ่มใหม่ ทักษะ โอกาส" },
  { match: /ล้มเหลว|ผิดหวัง|ล้มละลาย|ชีวิตพัง|ตกต่ำ/, add: "ล้มเหลว ล้ม เริ่มใหม่ บทเรียน แตกสลาย" },
  { match: /ไร้ค่า|ไม่ดีพอ|ไม่มั่นใจ|ไม่เก่ง/, add: "คุณค่า มั่นใจ รักตัวเอง เปรียบเทียบ" },
  { match: /โกรธ|โมโห|ทะเลาะ/, add: "โกรธ อารมณ์ ให้อภัย ใจเย็น" },
  { match: /โกง|หักหลัง|หลอก|นอกใจ/, add: "ให้อภัย อโหสิ ขอบเขต เจ็บปวด" },
  { match: /ไม่มีความหมาย|ไร้ความหมาย|ว่างเปล่า|อยู่ไปทำไม/, add: "ความหมายของชีวิต ความหมาย ทัศนคติ ความทุกข์ เหตุผล" },
  { match: /ขี้เกียจ|ผัดวัน/, add: "ขี้เกียจ ลงมือ วินัย ผัดวันประกันพรุ่ง" },
];

const LENS_SEED: Record<TreeLens, string> = {
  tao: "เต๋า ธรรมชาติ ปล่อยวาง สมดุล สงบ",
  buddha: "กรรม สติ ปล่อยวาง ปัจจุบัน เมตตา ทุกข์",
  mindset: "ความคิด ลงมือ เริ่ม เปลี่ยน",
};

type TermWeights = { message: number; expand: number; keywords: number; seed?: string };

function termsOf(message: string, keywords: readonly string[], w: TermWeights): Map<string, number> {
  const terms = new Map<string, number>();
  const add = (text: string, weight: number) => {
    for (const w of words(text)) terms.set(w, Math.max(terms.get(w) ?? 0, weight));
  };
  add(message, w.message);
  for (const e of EXPAND) if (e.match.test(message)) add(e.add, w.expand);
  add(keywords.join(" "), w.keywords);
  if (w.seed) add(w.seed, 0.3);
  return terms;
}

export type TreeMode = "counsel" | "know";
export type TreePick = { mode: TreeMode; branches: TreeBranch[]; hits: TreeHit[] };

const COUNSEL_USE = new Set(["counsel"] as const);
const KNOW_USE = new Set(["counsel", "know"] as const);
/** คะแนนต่ำกว่านี้ = ไม่ตรงคำถามพอ (โหมดความรู้) */
const KNOW_MIN_SCORE = 9;
/** ถามความรู้ตรง ๆ (ไม่ใช่ถามดวงตัวเอง) */
const KNOWLEDGE_ASK_RE = /คืออะไร|คือ ?อะไร|หมายถึง|หมายความว่า|แปลว่า|สอน(อะไร|ว่า|เรื่อง)|มีกี่|ต่างกัน|อธิบาย|เล่าเรื่อง|เล่าให้ฟัง|ความเชื่อ|ปรัชญา|หลักธรรม|ทำไมต้อง|มีอะไรบ้าง/;
/** คำถามความรู้: เรื่องที่ถามต้องอยู่ในหัวข้อใบครบทุกคำ — "กฎแห่งกรรม" ต้องไม่ได้ใบ "กฎแห่งพลังงาน" */
function titleMatches(hit: TreeHit, message: string): boolean {
  const title = new Set(words(`${hit.chunk.leaf.title} ${hit.chunk.heading}`));
  const subject = words(message.replace(new RegExp(KNOWLEDGE_ASK_RE, "g"), " "));
  return subject.length > 0 && subject.every((w) => title.has(w));
}

/** พูดถึง MBTI หรือรหัสบุคลิก 16 แบบ (INFP, ESTJ …) */
const MBTI_RE = /mbti|เอ็มบีทีไอ|16 ?personalit|(?<![a-z])[ie][ns][tf][jp](?![a-z])/i;
const isMbtiHit = (hit: TreeHit) => /\/MBTI_/.test(hit.chunk.leaf.id);

function mbtiHits(index: TreeIndex, message: string, limit: number): TreeHit[] {
  if (!MBTI_RE.test(message)) return [];
  const about = [
    "mbti",
    ...(/แฟน|คู่|เข้ากัน|สามี|ภรรยา|รัก/.test(message) ? ["คู่รัก ความเข้ากัน"] : []),
    ...(/งาน|อาชีพ|เจ้านาย|หัวหน้า|ลูกน้อง/.test(message) ? ["อาชีพ ที่ทำงาน"] : []),
    ...(/เชื่อ|แม่น|จริงไหม|วิจัย/.test(message) ? ["สรุปสั้น งานวิจัย น่าเชื่อ ความนิ่งของคะแนน"] : []),
  ];
  const mbti = { ...index, chunks: index.chunks.filter((chunk) => /\/MBTI_/.test(chunk.leaf.id)) };
  return searchTree(mbti, { terms: termsOf(message, about, { message: 1, expand: 0.5, keywords: 0.7 }), uses: KNOW_USE }, limit);
}

export function pickFromTree(
  index: TreeIndex,
  message: string,
  options: { branch?: TreeBranch | null; counsel: boolean; keywords?: readonly string[] },
): TreePick | null {
  if (index.chunks.length === 0) return null;
  const keywords = options.keywords ?? [];
  const branches = [...new Set([...(options.branch ? [options.branch] : []), ...branchesFromText(message)])];

  const mbti = mbtiHits(index, message, options.counsel ? 1 : 2);

  if (!options.counsel) {
    if (mbti.length) return { mode: "know", branches, hits: mbti };
    if (!KNOWLEDGE_ASK_RE.test(message)) return null;
    const top = searchTree(index, { terms: termsOf(message, [], { message: 1, expand: 0, keywords: 0 }), uses: KNOW_USE }, 6)
      // บล็อกนี้บอกบอตว่าเป็น "ความรู้จากซินแส" → ใช้เฉพาะบันทึกของซินแสเอง
      .filter((h) => (h.chunk.leaf.tier === "owner" || h.chunk.leaf.tier === "general") && h.score >= KNOW_MIN_SCORE && titleMatches(h, message))
      .slice(0, 2);
    return top.length ? { mode: "know", branches, hits: top } : null;
  }

  const hits: TreeHit[] = [];
  const take = (found: TreeHit[], n: number) => {
    for (const h of found) {
      if (n <= 0) return;
      if (hits.some((x) => x.chunk.leaf.id === h.chunk.leaf.id)) continue;
      hits.push(h);
      n -= 1;
    }
  };
  const lifeBranches = branches.length ? new Set(branches) : undefined;
  const life = termsOf(message, keywords, { message: 1, expand: 0.7, keywords: 0.7 });
  take(searchTree(index, { terms: life, uses: COUNSEL_USE, branches: lifeBranches }, 3), 2);
  // เต๋า/พุทธ พูดเป็นหลักคิด ไม่ใช่ศัพท์ของเหตุการณ์ → ให้น้ำหนักคำหลักคิดมากกว่าคำในคำถาม
  for (const [lens, n] of [["tao", 2], ["buddha", 2], ["mindset", 1]] as const) {
    const terms = termsOf(message, keywords, { message: 0.35, expand: 0.8, keywords: 1, seed: LENS_SEED[lens] });
    take(searchTree(index, { terms, uses: COUNSEL_USE, lens }, 6), n);
  }
  take(mbti, 1);
  return hits.length ? { mode: "counsel", branches, hits } : null;
}

const LENS_LABEL: Record<TreeLens, string> = { tao: "มุมเต๋า", buddha: "มุมพุทธ", mindset: "มุม mindset" };
const MAX_PASSAGE = 520;
const MBTI_NOTE =
  "MBTI เป็นความรู้ทั่วไป ไม่ใช่วิชาของซินแสและไม่เกี่ยวกับดวง: พูดเป็นแนวโน้มความถนัด ห้ามตัดสินคน ห้ามใช้ชี้ว่าควรคบ/ควรเลิก/ควรจ้างใคร และห้ามเดา MBTI ของผู้ใช้จากดวง";

/** ก้อนที่แนบเข้า prompt — ไม่ใส่ชื่อไฟล์/ที่มา (กันบอตอ้างว่าใครสอน) */
export function formatTreePick(pick: TreePick): string {
  const passages = pick.hits
    .map(({ chunk }) => {
      const label = /\/MBTI_/.test(chunk.leaf.id) ? "เรื่องบุคลิก" : chunk.leaf.lens ? LENS_LABEL[chunk.leaf.lens] : "เรื่องชีวิต";
      const head = [chunk.leaf.title, chunk.heading].filter((s, i, a) => s && a.indexOf(s) === i).join(" › ");
      const text = chunk.text.length > MAX_PASSAGE ? `${chunk.text.slice(0, MAX_PASSAGE).trimEnd()}…` : chunk.text;
      return `[${label}] ${head}\n${text}`;
    })
    .join("\n\n");
  return pick.hits.some(isMbtiHit) ? `${passages}\n\n${MBTI_NOTE}` : passages;
}
