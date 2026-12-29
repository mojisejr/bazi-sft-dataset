/**
 * โหลดต้นไม้จาก DB ครั้งแรกแล้วเก็บ index ไว้ในหน่วยความจำ — server-only.
 * โหลดไม่ได้/ยังไม่นำเข้า → index ว่าง แชทตอบตามเดิม (ลองใหม่หลัง RETRY_MS).
 */
import { createDbClient } from "@/db/client";
import { baziKnowledgeTree } from "@/db/schema";
import { buildTreeIndex, type TreeIndex } from "@/lib/bazi/knowledge-tree/search";
import type { TreeLeaf } from "@/lib/bazi/knowledge-tree/types";

const TTL_MS = 30 * 60_000;
const RETRY_MS = 60_000;

export type TreeLoader = () => Promise<TreeLeaf[]>;

async function loadFromDb(): Promise<TreeLeaf[]> {
  return createDbClient()
    .select({
      id: baziKnowledgeTree.id,
      branch: baziKnowledgeTree.branch,
      title: baziKnowledgeTree.title,
      tier: baziKnowledgeTree.tier,
      use: baziKnowledgeTree.use,
      lens: baziKnowledgeTree.lens,
      body: baziKnowledgeTree.body,
    })
    .from(baziKnowledgeTree);
}

let cache: { index: Promise<TreeIndex>; expiresAt: number } | null = null;

export function invalidateKnowledgeTree(): void {
  cache = null;
}

export function getKnowledgeTreeIndex(load: TreeLoader = loadFromDb, now = Date.now()): Promise<TreeIndex> {
  if (cache && cache.expiresAt > now) return cache.index;
  const entry = {
    expiresAt: now + TTL_MS,
    index: Promise.resolve()
      .then(load)
      .then(buildTreeIndex)
      .catch((error) => {
        console.warn("[knowledge-tree] load failed", error instanceof Error ? error.message : error);
        entry.expiresAt = now + RETRY_MS;
        return buildTreeIndex([]);
      }),
  };
  cache = entry;
  return entry.index;
}
