/**
 * ค้นต้นไม้: ตัดใบเป็นท่อน → คะแนนคำ (BM25) → คูณน้ำหนักกิ่ง/ชั้นความน่าเชื่อถือ. PURE.
 * ใช้ Intl.Segmenter ตัดคำไทย (มีใน Node) — ไม่ต้องเรียก embedding จึงไม่มีต้นทุนต่อคำถาม.
 */
import type { TreeBranch, TreeLeaf, TreeLens, TreeTier, TreeUse } from "@/lib/bazi/knowledge-tree/types";

export type TreeChunk = {
  leaf: Omit<TreeLeaf, "body">;
  heading: string;
  text: string;
  length: number;
  tf: Map<string, number>;
};

export type TreeIndex = { chunks: TreeChunk[]; idf: Map<string, number>; avgLength: number };

const MAX_CHUNK = 700;
const TITLE_WEIGHT = 3;
const TIER_WEIGHT: Record<TreeTier, number> = { owner: 1, general: 0.9, reference: 0.85, funqi: 0.8 };

const segmenter = new Intl.Segmenter("th", { granularity: "word" });
const STOP = new Set(
  ("ที่ และ การ ความ เป็น ให้ ได้ ไม่ มี ของ ใน ว่า จะ ไป มา กับ ก็ แต่ หรือ คือ อยู่ แล้ว นี้ นั้น ต้อง อย่า เรา ผม ฉัน หนู คุณ เขา " +
    "เค้า ครับ ค่ะ คะ นะ จาก โดย เพราะ ถ้า เมื่อ ทำ คน ๆ ข้อ อย่าง เลย มาก ไหม มั้ย ยังไง อะไร ทำไม ดี หน่อย ช่วย ขอ อยาก รู้ ยัง ด้วย " +
    "ตัว ใจ กัน ขึ้น ลง ออก เข้า ทุก บาง หลาย เดือน วัน ปี ตอน ช่วง แบบ เท่า จน ถึง ซึ่ง อีก แค่ นี่ สิ่ง เรื่อง อาจ ควร กว่า ที เอง สุด ทั้ง บ้าง แห่ง").split(" "),
);

export function words(text: string): string[] {
  const out: string[] = [];
  for (const s of segmenter.segment(text.toLowerCase())) {
    if (!s.isWordLike) continue;
    const w = s.segment.trim();
    if (w.length < 2 || STOP.has(w) || /^[\d๐-๙]+$/.test(w)) continue;
    out.push(w);
  }
  return out;
}

/** ตัดตามหัวข้อก่อน แล้วค่อยตัดตามย่อหน้า/ข้อ ให้ไม่เกิน MAX_CHUNK */
export function splitBody(body: string): { heading: string; text: string }[] {
  const out: { heading: string; text: string }[] = [];
  let heading = "";
  let buf = "";
  const flush = () => {
    const text = buf.trim();
    if (text.length >= 60) out.push({ heading, text });
    buf = "";
  };
  for (const line of body.split("\n")) {
    const h = line.match(/^#{1,6}\s+(.+)$/);
    if (h) {
      flush();
      heading = h[1].trim();
      continue;
    }
    if (buf.length + line.length > MAX_CHUNK) flush();
    if (line.length > MAX_CHUNK) {
      for (let i = 0; i < line.length; i += MAX_CHUNK) {
        buf = line.slice(i, i + MAX_CHUNK);
        flush();
      }
      continue;
    }
    buf += `${line}\n`;
  }
  flush();
  return out;
}

export function buildTreeIndex(leaves: readonly TreeLeaf[]): TreeIndex {
  const chunks: TreeChunk[] = [];
  const df = new Map<string, number>();
  let total = 0;
  for (const { body, ...leaf } of leaves) {
    const titleWords = words(leaf.title);
    for (const part of splitBody(body)) {
      const tf = new Map<string, number>();
      const add = (w: string, n: number) => tf.set(w, (tf.get(w) ?? 0) + n);
      for (const w of titleWords) add(w, TITLE_WEIGHT);
      for (const w of words(part.heading)) add(w, TITLE_WEIGHT);
      const bodyWords = words(part.text);
      for (const w of bodyWords) add(w, 1);
      for (const w of tf.keys()) df.set(w, (df.get(w) ?? 0) + 1);
      total += bodyWords.length;
      chunks.push({ leaf, heading: part.heading, text: part.text, length: bodyWords.length, tf });
    }
  }
  const idf = new Map<string, number>();
  for (const [w, n] of df) idf.set(w, Math.log(1 + (chunks.length - n + 0.5) / (n + 0.5)));
  return { chunks, idf, avgLength: chunks.length ? total / chunks.length : 1 };
}

export type TreeHit = { chunk: TreeChunk; score: number };

export type TreeQuery = {
  /** คำ → น้ำหนัก (คำจากคำถาม = 1, คำขยายความ < 1) */
  terms: Map<string, number>;
  branches?: ReadonlySet<TreeBranch>;
  lens?: TreeLens;
  uses: ReadonlySet<TreeUse>;
};

export function searchTree(index: TreeIndex, query: TreeQuery, limit: number): TreeHit[] {
  const hits: TreeHit[] = [];
  for (const chunk of index.chunks) {
    if (!query.uses.has(chunk.leaf.use)) continue;
    if (query.lens && chunk.leaf.lens !== query.lens) continue;
    if (query.branches && !query.branches.has(chunk.leaf.branch)) continue;
    let score = 0;
    for (const [w, weight] of query.terms) {
      const tf = chunk.tf.get(w);
      if (!tf) continue;
      const norm = tf + 1.2 * (0.4 + 0.6 * (chunk.length / index.avgLength));
      score += weight * (index.idf.get(w) ?? 0) * ((tf * 2.2) / norm);
    }
    if (score > 0) hits.push({ chunk, score: score * TIER_WEIGHT[chunk.leaf.tier] });
  }
  hits.sort((a, b) => b.score - a.score);
  // ใบเดียวกันเอาท่อนที่ดีที่สุดท่อนเดียว — ให้ได้มุมที่ต่างกัน
  const seen = new Set<string>();
  const out: TreeHit[] = [];
  for (const h of hits) {
    if (seen.has(h.chunk.leaf.id)) continue;
    seen.add(h.chunk.leaf.id);
    out.push(h);
    if (out.length >= limit) break;
  }
  return out;
}
