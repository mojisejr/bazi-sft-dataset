-- 0060 · ต้นไม้ความรู้ของซินแส (BIG TREE) สำหรับแชทเสี่ยวมู่ — เนื้อหาอยู่ใน DB เท่านั้น (repo เปิดสาธารณะ)
-- นำเข้าด้วย scripts/import-knowledge-tree.ts · รันไฟล์นี้ซ้ำได้ไม่พัง
CREATE TABLE IF NOT EXISTS bazi_knowledge_tree (
  id          text PRIMARY KEY,
  branch      text NOT NULL,
  title       text NOT NULL,
  tier        text NOT NULL,
  use_mode    text NOT NULL,
  lens        text,
  body        text NOT NULL,
  version     text NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
-- เนื้อหาซินแส ห้ามอ่านผ่าน API สาธารณะของ Supabase (แอปต่อด้วยเจ้าของตาราง จึงอ่านได้ตามปกติ)
ALTER TABLE bazi_knowledge_tree ENABLE ROW LEVEL SECURITY;
