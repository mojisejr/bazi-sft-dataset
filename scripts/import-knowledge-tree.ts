/**
 * นำเข้าต้นไม้ความรู้ (BIG TREE) → ตาราง bazi_knowledge_tree (แทนที่ทั้งชุดใน transaction เดียว)
 *
 *   npx tsx scripts/import-knowledge-tree.ts <โฟลเดอร์ BIG_TREE> --manifest <manifest.tsv>            # ดูผล ไม่เขียน DB
 *   node --env-file=.env --import tsx scripts/import-knowledge-tree.ts <โฟลเดอร์> --manifest <…> --write
 *
 * ⚠️ repo เปิดสาธารณะ: ห้ามคัดลอกโฟลเดอร์ต้นไม้หรือผลลัพธ์เข้ามาใน repo
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { createDbSqlClient } from "../src/db/client";
import { parseLeaf } from "../src/lib/bazi/knowledge-tree/parse";
import type { TreeLeaf } from "../src/lib/bazi/knowledge-tree/types";

const MIN_LEAVES = 100;

export function readTree(root: string, manifestPath?: string): TreeLeaf[] {
  const tiers = new Map<string, string>();
  if (manifestPath) {
    for (const line of readFileSync(manifestPath, "utf8").split(/\r?\n/).slice(1)) {
      const cols = line.split("\t");
      if (cols.length >= 4) tiers.set(cols[0].replace(/\\/g, "/").replace(/^\.?\//, "").replace(/^BIG_TREE_Ver1\//, "").normalize("NFC"), cols[3].trim());
    }
  }
  const leaves: TreeLeaf[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      const rel = path.relative(root, full).replace(/\\/g, "/").normalize("NFC");
      const fallback = /ต้นเดิม_?Funqi/i.test(rel) ? "funqi" : "owner";
      const leaf = parseLeaf(rel, readFileSync(full, "utf8"), tiers.get(rel) ?? fallback);
      if (leaf) leaves.push(leaf);
    }
  };
  walk(root);
  return leaves;
}

async function main() {
  const args = process.argv.slice(2);
  const root = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--manifest");
  const manifest = args.includes("--manifest") ? args[args.indexOf("--manifest") + 1] : undefined;
  if (!root) throw new Error("ต้องระบุโฟลเดอร์ BIG_TREE");

  const leaves = readTree(path.resolve(root), manifest);
  const count = (key: "branch" | "tier" | "use" | "lens") =>
    Object.entries(leaves.reduce<Record<string, number>>((m, l) => ({ ...m, [String(l[key])]: (m[String(l[key])] ?? 0) + 1 }), {}))
      .map(([k, n]) => `${k}=${n}`)
      .join(" ");
  console.log(`ใบทั้งหมด ${leaves.length}\n  กิ่ง: ${count("branch")}\n  ชั้น: ${count("tier")}\n  การใช้: ${count("use")}\n  มุม: ${count("lens")}`);
  if (!args.includes("--write")) {
    console.log("(ดูผลอย่างเดียว — ใส่ --write เพื่อเขียน DB)");
    return;
  }
  if (leaves.length < MIN_LEAVES) throw new Error(`ได้แค่ ${leaves.length} ใบ น่าจะชี้โฟลเดอร์ผิด — ไม่เขียน`);

  const version = new Date().toISOString();
  const sql = createDbSqlClient();
  await sql.unsafe(readFileSync(path.resolve(process.cwd(), "drizzle/0060_knowledge_tree.sql"), "utf8"));
  // คำสั่งเดียว = อะตอมมิก (ลบชุดเก่า + ใส่ชุดใหม่) ไม่มีช่วงที่ตารางว่าง
  await sql.unsafe(
    `WITH incoming AS (
       SELECT * FROM jsonb_to_recordset($1::text::jsonb)
         AS x(id text, branch text, title text, tier text, "use" text, lens text, body text)
     ), gone AS (
       DELETE FROM bazi_knowledge_tree WHERE id NOT IN (SELECT id FROM incoming)
     )
     INSERT INTO bazi_knowledge_tree (id, branch, title, tier, use_mode, lens, body, version)
     SELECT id, branch, title, tier, "use", lens, body, $2 FROM incoming
     ON CONFLICT (id) DO UPDATE SET branch = excluded.branch, title = excluded.title, tier = excluded.tier,
       use_mode = excluded.use_mode, lens = excluded.lens, body = excluded.body, version = excluded.version, updated_at = now()`,
    [JSON.stringify(leaves), version],
  );
  const rows = (await sql.unsafe("SELECT count(*)::int AS n FROM bazi_knowledge_tree")) as unknown as { n: number }[];
  console.log(`เขียนแล้ว ${rows[0]?.n} ใบ · รุ่น ${version}`);
}

if (process.argv[1]?.replace(/\\/g, "/").endsWith("scripts/import-knowledge-tree.ts")) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error("IMPORT FAILED:", error instanceof Error ? error.message : error);
      process.exit(1);
    });
}
