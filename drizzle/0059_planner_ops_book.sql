-- 0059 · คิวสร้างเล่ม MU MY PLAN จากหลังบ้าน (/ops/planner) — แอดมินสั่ง ไม่ผ่านการจ่ายเงิน จึงแยกจาก planner_order
-- engine สร้างตารางเองตอนใช้ครั้งแรกด้วย (CREATE IF NOT EXISTS) — รันไฟล์นี้ซ้ำได้ไม่พัง
CREATE TABLE IF NOT EXISTS planner_ops_book (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  theme       smallint NOT NULL CHECK (theme IN (1, 2)),
  cover_name  text NOT NULL,
  birth_date  date NOT NULL,
  birth_time  text,
  gender      text NOT NULL CHECK (gender IN ('male', 'female')),
  status      text NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'BUILDING', 'READY', 'FAILED')),
  attempts    integer NOT NULL DEFAULT 0,
  claimed_at  timestamptz,
  progress    integer NOT NULL DEFAULT 0,
  last_error  text,
  pdf_key     text,
  ready_at    timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS planner_ops_book_created_idx ON planner_ops_book (created_at DESC);
