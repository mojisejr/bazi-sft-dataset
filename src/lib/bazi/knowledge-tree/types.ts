/**
 * ต้นไม้ความรู้ (BIG TREE) ของซินแสนุ้ย — ใช้ตอบคำถามเรื่องชีวิตในแชทเสี่ยวมู่/เสี่ยวมี่ (ซินแสนุ้ย 2026-12-23:
 * "ที่ต้องตอบลูกดวง ปลอบใจให้คำแนะนำทั้งเต๋า พุทธ Mindset" · "คำถามมันจะเลือกกิ่งความรู้เอง").
 *
 * ⚠️ repo นี้เปิดสาธารณะ — เนื้อหาต้นไม้ห้ามอยู่ใน repo. ตัวบทอยู่ในตาราง bazi_knowledge_tree
 * (นำเข้าด้วย scripts/import-knowledge-tree.ts); ใน repo มีแต่โค้ดเลือกกิ่ง.
 */
export const TREE_BRANCHES = ["mind", "sinsae", "home", "dharma", "love", "health", "work", "money", "self"] as const;
export type TreeBranch = (typeof TREE_BRANCHES)[number];

/** เลขนำหน้าโฟลเดอร์ของต้นไม้ → กิ่ง */
export const BRANCH_BY_PREFIX: Record<string, TreeBranch> = {
  "01": "mind", "02": "sinsae", "03": "home", "04": "dharma", "05": "love",
  "06": "health", "07": "work", "08": "money", "09": "self",
};

/** มุมมองที่ซินแสให้หยิบมาปลอบใจ/แนะนำ */
export type TreeLens = "tao" | "buddha" | "mindset";

/** owner = บันทึกซินแส · general = ความรู้รอบตัวของซินแส · reference = เพจ · funqi = ต้นเดิม (น้ำหนักลดหลั่น) */
export type TreeTier = "owner" | "general" | "reference" | "funqi";

/** counsel = ใช้ปลอบใจ/แนะนำได้ · know = ใช้เฉพาะตอนถามความรู้ตรง ๆ */
export type TreeUse = "counsel" | "know";

export type TreeLeaf = {
  /** path เดิมในต้นไม้ (คีย์) */
  id: string;
  branch: TreeBranch;
  title: string;
  tier: TreeTier;
  use: TreeUse;
  lens: TreeLens | null;
  body: string;
};
