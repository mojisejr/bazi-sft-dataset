/**
 * NewData (ข้อมูลหลักแบบใหม่) admin API — ซินแสแก้/เพิ่ม/ลบ คำอ่านชุดใหม่ได้ live
 *   GET    → ทุกกลุ่ม (merge กับ catalog: โชว์ครบ 14 กลุ่มแม้ DB ยังว่าง) พร้อม items
 *   POST   → upsert 1 item { groupKey, itemKey, value, ordinal? }
 *   DELETE → ลบ 1 item ?groupKey=&itemKey=
 * เขียนตรงตาราง bazi_newdata (live) — ไม่มี draft/publish flow
 */
import { NEWDATA_GROUPS } from "@/lib/bazi/newdata-groups";
import { createDbNewdataRepository, type NewdataRow } from "@/lib/bazi/newdata-repository";
import { invalidateNewdataCache } from "@/lib/bazi/newdata.server";
import type { NewdataValue } from "@/db/schema";
import { YLC_DEFAULTS } from "@/lib/bazi/ylc/defaults";
import { isAdminAuthorized } from "@/lib/admin-token";

export const runtime = "nodejs";

function authorized(req: Request): boolean {
  return isAdminAuthorized(req);
}

function actorOf(req: Request): string | undefined {
  return req.headers.get("x-actor")?.trim() || undefined;
}

type AdminItem = Pick<NewdataRow, "itemKey" | "ordinal" | "value" | "updatedBy"> & { updatedAt: Date | null };

/** แถวใน DB + เนื้อหาตั้งต้นที่มากับโค้ด (ylc_*) ของคีย์ที่ยังไม่ถูกแก้ — ตามลำดับของเนื้อหาตั้งต้น */
function itemsOf(groupKey: string, rows: NewdataRow[]): AdminItem[] {
  const saved: AdminItem[] = rows.map(({ itemKey, ordinal, value, updatedBy, updatedAt }) => ({
    itemKey, ordinal, value, updatedBy, updatedAt,
  }));
  const defaults = Object.entries(YLC_DEFAULTS[groupKey] ?? {});
  if (!defaults.length) return saved;
  const savedByKey = new Map(saved.map((item) => [item.itemKey, item]));
  const merged = defaults.map(
    ([itemKey, value], ordinal) =>
      savedByKey.get(itemKey) ?? { itemKey, ordinal, value, updatedBy: null, updatedAt: null },
  );
  return [...merged, ...saved.filter((item) => !YLC_DEFAULTS[groupKey]![item.itemKey])];
}

export async function GET(req: Request) {
  if (!authorized(req)) {
    return Response.json({ error: { message: "unauthorized" } }, { status: 401 });
  }

  let rows: Awaited<ReturnType<ReturnType<typeof createDbNewdataRepository>["listRaw"]>> = [];
  let unavailable = false;
  try {
    rows = await createDbNewdataRepository().listRaw();
  } catch {
    unavailable = true; // DB ยังไม่พร้อม — โชว์ catalog เปล่าได้
  }

  const byGroup = new Map<string, typeof rows>();
  for (const row of rows) {
    const bucket = byGroup.get(row.groupKey) ?? [];
    bucket.push(row);
    byGroup.set(row.groupKey, bucket);
  }

  const groups = NEWDATA_GROUPS.map((g) => ({
    key: g.key,
    label: g.label,
    description: g.description,
    keyKind: g.keyKind,
    sourceFile: g.sourceFile,
    items: itemsOf(g.key, byGroup.get(g.key) ?? []),
  }));

  return Response.json({ groups, unavailable });
}

type UpsertBody = {
  groupKey?: string;
  itemKey?: string;
  ordinal?: number;
  value?: NewdataValue;
};

export async function POST(req: Request) {
  if (!authorized(req)) {
    return Response.json({ error: { message: "unauthorized" } }, { status: 401 });
  }

  let body: UpsertBody;
  try {
    body = (await req.json()) as UpsertBody;
  } catch {
    return Response.json({ error: { message: "invalid json" } }, { status: 400 });
  }

  const groupKey = body.groupKey?.trim();
  const itemKey = body.itemKey?.trim();
  if (!groupKey || !itemKey || !body.value || typeof body.value.text !== "string") {
    return Response.json(
      { error: { message: "groupKey, itemKey, value.text จำเป็น" } },
      { status: 400 },
    );
  }
  if (!NEWDATA_GROUPS.some((g) => g.key === groupKey)) {
    return Response.json({ error: { message: `ไม่รู้จักกลุ่ม ${groupKey}` } }, { status: 400 });
  }

  // กันค่าแปลกปลอม: เก็บเฉพาะ field ที่รู้จัก
  const value: NewdataValue = {
    text: body.value.text,
    ...(body.value.label !== undefined ? { label: body.value.label } : {}),
    ...(body.value.category !== undefined ? { category: body.value.category } : {}),
    ...(body.value.branches !== undefined ? { branches: body.value.branches } : {}),
    ...(body.value.combos !== undefined ? { combos: body.value.combos } : {}),
  };

  try {
    await createDbNewdataRepository().upsert(
      groupKey,
      itemKey,
      value,
      Number.isFinite(body.ordinal) ? Number(body.ordinal) : 0,
      actorOf(req),
    );
  } catch (error) {
    return Response.json(
      { error: { message: (error as Error).message ?? "save failed" } },
      { status: 500 },
    );
  }

  invalidateNewdataCache();
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!authorized(req)) {
    return Response.json({ error: { message: "unauthorized" } }, { status: 401 });
  }

  const url = new URL(req.url);
  const groupKey = url.searchParams.get("groupKey")?.trim();
  const itemKey = url.searchParams.get("itemKey")?.trim();
  if (!groupKey || !itemKey) {
    return Response.json({ error: { message: "groupKey, itemKey จำเป็น" } }, { status: 400 });
  }

  try {
    await createDbNewdataRepository().remove(groupKey, itemKey);
  } catch (error) {
    return Response.json(
      { error: { message: (error as Error).message ?? "delete failed" } },
      { status: 500 },
    );
  }

  invalidateNewdataCache();
  return Response.json({ ok: true });
}
