/**
 * chapter → primitive map — "กาวเชื่อม" ระหว่าง 15 บท กับก้อนความรู้ NewData
 *
 * โครง box ของแต่ละบท = "หัวข้อย่อยมาตรฐาน (bullets)" ใน chapter-outline.ts ครบทุกข้อ
 * แต่ละ bullet = 1 box (หัว box = ข้อความ bullet เต็ม) → NewData เติมอัตโนมัติช่องที่ map ได้
 * ช่องที่ยังไม่มี NewData = กล่องว่าง รอซินแสเติมในตัวแก้ PDF
 *
 * pure + client/server-safe
 */
import { CHAPTER_OUTLINE } from "@/lib/bazi/chapter-outline";
import { getNewdataGroup } from "@/lib/bazi/newdata-groups";
import {
  matchBranchPairs,
  matchCareer,
  matchDaYun,
  matchDayElement,
  matchFixed,
  matchDeityByRasi,
  matchDayMasterStrength,
  matchDithiTransfer,
  matchDithiTransferPrioritized,
  matchElementCategory,
  matchAnnualYears,
  matchElementAdvice,
  matchFamilyState,
  matchLuckyAnimal,
  matchElementNisai,
  matchElementRoleGanzhi,
  matchElementRoleState,
  matchFameHonor,
  matchFortune,
  matchHealthElement,
  matchFriendTrue,
  matchHealthZoah,
  matchHiddenTransfer,
  matchLoveBase,
  matchLoveChance,
  matchLoveTiming,
  matchLuckStars,
  matchMerit,
  matchSpouseStar,
  matchPhua,
  matchPillarBranch,
  matchPillarGanzhi,
  matchPillarState,
  matchPillarStem,
  matchSamHeng,
  matchSelfPunish,
  matchStemPairs,
  matchTrinity,
  type ChartFacts,
  type NewdataBlock,
  type PillarPosition,
} from "@/lib/bazi/newdata-lookup";
import type { NewdataMap } from "@/lib/bazi/newdata-repository";
import {
  matchYlcAdvice,
  matchYlcCautions,
  matchYlcElementStory,
  matchYlcMonthPair,
  matchYlcSection,
  matchYlcStars,
  matchYlcWealth,
} from "@/lib/bazi/ylc/matchers";
import type { YlcSection } from "@/lib/bazi/ylc/sections";
import type { WealthChapter } from "@/lib/bazi/ylc/wealth";

/** ตัวดึง NewData 1 ชนิด (ไม่มี title — title มาจาก bullet ของ outline) */
type Resolver =
  | { kind: "state"; group: string; pillar: PillarPosition; tier?: "upper" | "lower" }
  | { kind: "branchPairs"; group: string }
  | { kind: "stemPairs" }
  | { kind: "selfPunish" }
  | { kind: "samHeng" }
  | { kind: "trinity" }
  | { kind: "phua" }
  | { kind: "daYun" }
  | { kind: "career"; role: "do" | "avoid"; order: number; group?: string }
  | { kind: "dayMasterStrength"; group: string }
  | { kind: "dayElement"; group: string; onlyExtremeStrength?: boolean }
  | { kind: "fameHonor"; group: string }
  | { kind: "deityRasi"; group: string; role: "protect" | "career" | "wealth" }
  | { kind: "branchOf"; group: string; pillar: PillarPosition }
  | { kind: "stemOf"; group: string; pillar: PillarPosition }
  | { kind: "ganzhiOf"; group: string; pillar: PillarPosition }
  | { kind: "dithiTransfer"; group: string; scope?: "all" | "stems" | "branches" }
  | { kind: "dithiTransferPrioritized"; group: string }
  | { kind: "fortune"; group: string; role: "dithi" | "business" | "month" }
  | { kind: "hiddenTransfer"; group: string }
  | { kind: "merit"; group: string }
  | { kind: "loveBase"; group: string }
  | { kind: "loveChance"; group: string }
  | { kind: "loveTiming" }
  | { kind: "spouseStar"; group: string }
  | { kind: "elementRoleState"; group: string; role: "output" | "wealth" | "resource" }
  | { kind: "elementRoleGanzhi"; group: string; role: "output" | "wealth" | "resource" | "peer" }
  | { kind: "healthElement"; group: string }
  | { kind: "healthZoah"; group: string }
  | { kind: "friendTrue"; group: string }
  | { kind: "elementCategory"; group: string; category: string }
  | { kind: "luckyAnimal" }
  | { kind: "elementAdvice"; table: "wealth" | "health" | "talent" }
  | { kind: "familyState"; pillar: PillarPosition; tier?: "upper" | "lower" }
  | { kind: "annualYears" }
  | { kind: "luckStars"; group: string }
  | { kind: "fixed"; group: string }
  | { kind: "elementNisai" }
  | { kind: "ylcMonthPair" }
  | { kind: "ylcElementStory" }
  | { kind: "ylcStars" }
  | { kind: "ylcCautions" }
  | { kind: "ylcAdvice" }
  | { kind: "ylcWealth"; section: keyof WealthChapter }
  | { kind: "ylcSection"; section: YlcSection };

/**
 * key = topic id · ค่า = array เรียงตาม bullets ใน CHAPTER_OUTLINE[id].bullets (ดัชนีตรงกัน)
 * แต่ละช่อง = Resolver[] (0..n) ที่เติม box ของ bullet นั้น · [] = กล่องว่าง (รอซินแสเติม)
 */
export const CHAPTER_BULLET_RESOLVERS: Record<string, Resolver[][]> = {
  // Your Life Code บทที่ 1 (ซินแสนุ้ย ธ.ค. 2026)
  // 9 bullets: [กำลังดิถี] [12นักษัตร] [60กะจื่อ] [ดิถี×เดือนเกิด] [ดิถี→ถ่ายเท→ผลลัพธ์] [5 ธาตุ+ด้านมืด] [ดาวพิเศษ] [สิ่งพึงระวัง] [ข้อเสนอแนะ]
  chart_foundation: [
    [{ kind: "dayMasterStrength", group: "ylc_dithi" }],
    [{ kind: "branchOf", group: "ylc_zodiac", pillar: "day" }],
    [{ kind: "ganzhiOf", group: "ylc_jiazi", pillar: "day" }],
    [{ kind: "ylcMonthPair" }],
    [{ kind: "ylcSection", section: "transfer" }],
    [{ kind: "ylcElementStory" }],
    [{ kind: "ylcStars" }],
    [{ kind: "ylcCautions" }],
    [{ kind: "ylcAdvice" }],
  ],
  // 5 bullets: [ควรทำ 1-3] [ไม่ควรทำ 1-2] — อันดับ 2-3 บางคนไม่มี
  career_potential: [
    [{ kind: "career", role: "do", order: 1 }],
    [{ kind: "career", role: "do", order: 2 }],
    [{ kind: "career", role: "do", order: 3 }],
    [{ kind: "career", role: "avoid", order: 1 }],
    [{ kind: "career", role: "avoid", order: 2 }],
  ],
  // Your Life Code บทที่ 3 (ซินแสนุ้ย ธ.ค. 2026) — ประโยคประกอบตามกฎใน ylc/wealth.ts
  // 8 bullets: [การลงทุน] [โชคลาภ] [ธุรกิจ] [ลูกค้า] [การใช้จ่าย] [เงินเก็บรั่วไหล] [เรื่องเงินที่ควรระวัง] [ข้อเสนอแนะ]
  wealth_and_investment: [
    [{ kind: "ylcWealth", section: "invest" }],
    [{ kind: "ylcWealth", section: "fortune" }],
    [{ kind: "ylcWealth", section: "business" }],
    [{ kind: "ylcWealth", section: "customers" }],
    [{ kind: "ylcWealth", section: "spending" }],
    [{ kind: "ylcWealth", section: "leaks" }],
    [{ kind: "ylcWealth", section: "hits" }],
    [{ kind: "ylcWealth", section: "advice" }],
  ],
  // Your Life Code บทที่ 4–15 — แต่ละกล่องคือ 1 ฟังก์ชันใน ylc/sections.ts
  benefactor: [
    [{ kind: "ylcSection", section: "patron.people" }],
    [{ kind: "ylcSection", section: "patron.advice" }],
  ],
  talent: [
    [{ kind: "ylcSection", section: "talent.main" }],
    [{ kind: "ylcSection", section: "talent.hidden" }],
    [{ kind: "ylcSection", section: "talent.advice" }],
  ],
  family: [
    [{ kind: "ylcSection", section: "family.grandparents" }],
    [{ kind: "ylcSection", section: "family.home" }],
    [{ kind: "ylcSection", section: "family.father" }],
    [{ kind: "ylcSection", section: "family.mother" }],
    [{ kind: "ylcSection", section: "family.caution" }],
    [{ kind: "ylcSection", section: "family.advice" }],
  ],
  love_partner: [
    [{ kind: "ylcSection", section: "love.marriage" }],
    [{ kind: "ylcSection", section: "love.spouse" }],
    [{ kind: "ylcSection", section: "love.timing" }],
    [{ kind: "ylcSection", section: "love.caution" }],
    [{ kind: "ylcSection", section: "love.advice" }],
  ],
  friends_foes: [
    [{ kind: "ylcSection", section: "friends.true" }],
    [{ kind: "ylcSection", section: "friends.caution" }],
    [{ kind: "ylcSection", section: "friends.enemies" }],
    [{ kind: "ylcSection", section: "friends.enemyCaution" }],
  ],
  partnership: [
    [{ kind: "ylcSection", section: "partner.who" }],
    [{ kind: "ylcSection", section: "partner.money" }],
    [{ kind: "ylcSection", section: "partner.advice" }],
  ],
  subordinates: [
    [{ kind: "ylcSection", section: "helper.who" }],
    [{ kind: "ylcSection", section: "helper.money" }],
    [{ kind: "ylcSection", section: "helper.advice" }],
  ],
  education: [
    [{ kind: "ylcSection", section: "study.style" }],
    [{ kind: "ylcSection", section: "study.subjects" }],
  ],
  turning_points: [
    [{ kind: "ylcSection", section: "life.periods" }],
    [{ kind: "ylcSection", section: "life.summary" }],
  ],
  health: [
    [{ kind: "ylcSection", section: "health.spots" }],
    [{ kind: "ylcSection", section: "health.elements" }],
    [{ kind: "ylcSection", section: "health.advice" }],
  ],
  colors_directions: [
    [{ kind: "ylcSection", section: "colors.colors" }],
    [{ kind: "ylcSection", section: "colors.clothes" }],
    [{ kind: "ylcSection", section: "colors.jewelry" }],
    [{ kind: "ylcSection", section: "colors.wallet" }],
    [{ kind: "ylcSection", section: "colors.car" }],
    [{ kind: "ylcSection", section: "colors.animals" }],
    [{ kind: "ylcSection", section: "colors.directions" }],
    [{ kind: "ylcSection", section: "colors.advice" }],
  ],
  guardian_deities: [
    [{ kind: "ylcSection", section: "deity.protect" }],
    [{ kind: "ylcSection", section: "deity.work" }],
    [{ kind: "ylcSection", section: "deity.wealth" }],
    [{ kind: "ylcSection", section: "deity.merit" }],
    [{ kind: "ylcSection", section: "deity.precepts" }],
  ],
};

/**
 * บทนำรายบทที่ซินแสเขียนไว้ (fix ทุกคน) → กลุ่ม NewData ที่เก็บบทนำของบทนั้น
 * ใช้แทนข้อความกล่อง "ภาพรวม" (ที่เดิมมาจาก outline.intro 1 ประโยคย่อ)
 * บทที่ไม่อยู่ในนี้ (หรือกลุ่มยังไม่มีเนื้อ) = ใช้ outline.intro เหมือนเดิม
 */
export const CHAPTER_INTRO_GROUP: Record<string, string> = {
  career_potential: "ylc_career_intro",
  wealth_and_investment: "ylc_wealth_intro",
  benefactor: "ylc_benefactor_intro",
  talent: "ylc_talent_intro",
  family: "ylc_family_intro",
  love_partner: "ylc_love_partner_intro",
  friends_foes: "ylc_friends_foes_intro",
  partnership: "ylc_partnership_intro",
  subordinates: "ylc_subordinates_intro",
  education: "ylc_education_intro",
  turning_points: "ylc_turning_points_intro",
  health: "ylc_health_intro",
  colors_directions: "ylc_colors_directions_intro",
  guardian_deities: "ylc_guardian_deities_intro",
};

/** ข้อความกล่อง "ภาพรวม" ของบท — บทนำจาก NewData ถ้ามี ไม่มีก็ย่อจาก outline */
export function resolveChapterIntro(chapterId: string, map: NewdataMap): string {
  const group = CHAPTER_INTRO_GROUP[chapterId];
  const fromNewdata = group ? matchFixed(map, group)[0]?.text?.trim() : "";
  return fromNewdata || CHAPTER_OUTLINE[chapterId]?.intro || "";
}

function resolveOne(r: Resolver, facts: ChartFacts, map: NewdataMap): NewdataBlock[] {
  switch (r.kind) {
    case "state": {
      const block = matchPillarState(map, r.group, facts, r.pillar, r.tier ?? "lower");
      return block ? [block] : [];
    }
    case "branchPairs":
      return matchBranchPairs(map, r.group, facts);
    case "stemPairs":
      return matchStemPairs(map, facts);
    case "selfPunish":
      return matchSelfPunish(map, facts);
    case "samHeng":
      return matchSamHeng(map, facts);
    case "trinity":
      return matchTrinity(map, facts);
    case "phua":
      return matchPhua(map, facts);
    case "career":
      return matchCareer(map, facts, r.role, r.order, r.group);
    case "dayMasterStrength":
      return matchDayMasterStrength(map, r.group, facts);
    case "dayElement":
      return matchDayElement(map, r.group, facts, { onlyExtremeStrength: r.onlyExtremeStrength });
    case "fameHonor":
      return matchFameHonor(map, r.group, facts);
    case "deityRasi":
      return matchDeityByRasi(map, r.group, facts, r.role);
    case "branchOf":
      return matchPillarBranch(map, r.group, facts, r.pillar);
    case "stemOf":
      return matchPillarStem(map, r.group, facts, r.pillar);
    case "ganzhiOf":
      return matchPillarGanzhi(map, r.group, facts, r.pillar);
    case "dithiTransfer":
      return matchDithiTransfer(map, r.group, facts, r.scope ?? "all");
    case "dithiTransferPrioritized":
      return matchDithiTransferPrioritized(map, r.group, facts);
    case "fortune":
      return matchFortune(map, r.group, facts, r.role);
    case "hiddenTransfer":
      return matchHiddenTransfer(map, r.group, facts);
    case "merit":
      return matchMerit(map, r.group, facts);
    case "loveBase":
      return matchLoveBase(map, r.group, facts);
    case "loveChance":
      return matchLoveChance(map, r.group, facts);
    case "loveTiming":
      return matchLoveTiming(facts);
    case "spouseStar":
      return matchSpouseStar(map, r.group, facts);
    case "elementRoleState":
      return matchElementRoleState(map, r.group, facts, r.role);
    case "elementRoleGanzhi":
      return matchElementRoleGanzhi(map, r.group, facts, r.role);
    case "healthElement":
      return matchHealthElement(map, r.group, facts);
    case "healthZoah":
      return matchHealthZoah(map, r.group, facts);
    case "friendTrue":
      return matchFriendTrue(map, r.group, facts);
    case "elementCategory":
      return matchElementCategory(map, r.group, facts, r.category);
    case "luckyAnimal":
      return matchLuckyAnimal(facts);
    case "elementNisai":
      return matchElementNisai(facts);
    case "ylcMonthPair":
      return matchYlcMonthPair(map, facts);
    case "ylcElementStory":
      return matchYlcElementStory(map, facts);
    case "ylcStars":
      return matchYlcStars(facts);
    case "ylcCautions":
      return matchYlcCautions(facts);
    case "ylcAdvice":
      return matchYlcAdvice(facts);
    case "ylcWealth":
      return matchYlcWealth(facts, r.section);
    case "ylcSection":
      return matchYlcSection(facts, r.section);
    case "elementAdvice":
      return matchElementAdvice(facts, r.table);
    case "familyState":
      return matchFamilyState(facts, r.pillar, r.tier ?? "lower");
    case "annualYears":
      return matchAnnualYears(facts);
    case "luckStars":
      return matchLuckStars(map, r.group, facts);
    case "fixed":
      return matchFixed(map, r.group);
    case "daYun":
      return matchDaYun(map, facts);
    default:
      return [];
  }
}

/** จัดรูป block เป็นย่อหน้า markdown: **ป้าย** เนื้อ (ไม่ใส่บริบทห้อยท้าย — ซินแสไม่ต้องมาลบเอง) */
function blockToParagraph(b: NewdataBlock): string {
  // เนื้อที่ขึ้นต้นด้วยรายการ (* …) ต้องขึ้นบรรทัดใหม่ ไม่งั้นข้อแรกติดกับหัว
  const head = b.label ? `**${b.label}**${b.text?.startsWith("* ") ? "\n" : " "}` : "";
  return `${head}${b.text}`.trim();
}

export type ChapterBox = {
  title: string;
  body: string;
  /** true = เนื้อมาจากกลุ่ม pre-fill generic ล้วน (ยังไม่ curate) → โหมด AI ให้ generate ใหม่ */
  templatePrefill?: boolean;
};
export type ResolvedChapterBoxes = {
  chapterId: string;
  /** มี resolver ผูก NewData อย่างน้อย 1 ช่องหรือไม่ (false = บทยังไม่มีก้อนความรู้รองรับ) */
  defined: boolean;
  /** มี box ที่ NewData เติมจริงในดวงนี้หรือไม่ */
  hasContent: boolean;
  /** box เรียงตามหัวข้อย่อยมาตรฐาน (1 box ต่อ 1 bullet) — body ว่าง = รอซินแสเติม */
  boxes: ChapterBox[];
};

/** สร้าง box ครบทุก bullet ของบท (NewData เติมที่ map ได้, ที่เหลือว่างรอเติม) */
export function resolveChapterBoxes(
  chapterId: string,
  facts: ChartFacts,
  map: NewdataMap,
): ResolvedChapterBoxes {
  const bullets = CHAPTER_OUTLINE[chapterId]?.bullets ?? [];
  const resolvers = CHAPTER_BULLET_RESOLVERS[chapterId] ?? [];
  const defined = resolvers.some((rs) => rs.length > 0);
  let hasContent = false;

  const boxes: ChapterBox[] = bullets.map((bullet, i) => {
    // เดินทีละ resolver เพื่อรู้ว่าเนื้อในกล่องมาจากกลุ่ม pre-fill (template) หรือกลุ่ม curated
    let templateContent = false;
    let curatedContent = false;
    const parts: string[] = [];
    for (const r of resolvers[i] ?? []) {
      const blocks = resolveOne(r, facts, map);
      if (blocks.length === 0) continue;
      const text = blocks.map(blockToParagraph).join("\n\n");
      parts.push(text);
      // นับ template/curated เฉพาะ resolver ที่ให้ "เนื้อจริง" (ตัดหัวข้อ **...** ออกแล้วยังเหลือ)
      // — กล่องหัวข้อล้วน (เช่น customer_60 ที่ยังว่าง เหลือแต่หัวเสา) ไม่นับเป็น curated
      const meaningful = text.replace(/\*\*[^*]*\*\*/g, "").trim();
      if (!meaningful) continue;
      const groupKey = "group" in r ? (r as { group?: string }).group : undefined;
      if (groupKey && getNewdataGroup(groupKey)?.templatePrefill) templateContent = true;
      else curatedContent = true;
    }
    const body = parts.join("\n\n");
    if (body.trim()) hasContent = true;
    // กล่อง template ล้วน (มีเนื้อ แต่มาจาก pre-fill generic ทั้งหมด) → ให้โหมด AI generate ใหม่
    const templatePrefill = body.trim().length > 0 && templateContent && !curatedContent;
    return templatePrefill ? { title: bullet, body, templatePrefill: true } : { title: bullet, body };
  });

  return { chapterId, defined, hasContent, boxes };
}

/**
 * กล่องที่ส่งให้ผู้อ่าน: ภาพรวมนำหน้า + ตัดกล่องที่ดวงนี้ไม่มีข้อมูลทิ้ง (กติกาของ Your Life Code)
 * บทที่ยังไม่มีเนื้อเลยคงกล่องว่างไว้ให้กรอกเอง
 */
export function readerBoxes(chapterId: string, resolved: ResolvedChapterBoxes, map: NewdataMap): ChapterBox[] {
  const intro = resolveChapterIntro(chapterId, map);
  const boxes = resolved.hasContent ? resolved.boxes.filter((b) => b.body.trim()) : resolved.boxes;
  return [...(intro ? [{ title: "ภาพรวม", body: intro }] : []), ...boxes];
}

/** cell ต้นทางใน bazi_newdata ที่ประกอบเป็น body ของกล่อง (ว่าง = คำนวณล้วน/ไม่มี cell ในคลัง) */
export type ChapterBoxSource = { group: string; itemKey: string };
export type ChapterBoxDetailed = ChapterBox & { sources: ChapterBoxSource[] };
export type ResolvedChapterBoxesDetailed = {
  chapterId: string;
  defined: boolean;
  hasContent: boolean;
  boxes: ChapterBoxDetailed[];
};

/**
 * เหมือน resolveChapterBoxes แต่แนบ "ที่มา" (group_key/item_key) ของทุก block ที่ประกอบเป็นกล่อง
 * ใช้สำหรับเครื่องมือถอดคำแก้ซินแสกลับเข้าคลังกลาง (scripts/mine-shinse-corrections.ts) —
 * ต้องรู้ว่ากล่องที่ซินแสแก้ตรงกับ cell ไหนใน bazi_newdata (map cell เดียว = ถอดกลับได้ชัด)
 *
 * ตรรกะการประกอบ body/templatePrefill เหมือน resolveChapterBoxes ทุกประการ (ยึดของเดิมเป็นหลัก)
 */
export function resolveChapterBoxesDetailed(
  chapterId: string,
  facts: ChartFacts,
  map: NewdataMap,
): ResolvedChapterBoxesDetailed {
  const bullets = CHAPTER_OUTLINE[chapterId]?.bullets ?? [];
  const resolvers = CHAPTER_BULLET_RESOLVERS[chapterId] ?? [];
  const defined = resolvers.some((rs) => rs.length > 0);
  let hasContent = false;

  const boxes: ChapterBoxDetailed[] = bullets.map((bullet, i) => {
    let templateContent = false;
    let curatedContent = false;
    const parts: string[] = [];
    const sources: ChapterBoxSource[] = [];
    const seen = new Set<string>();
    for (const r of resolvers[i] ?? []) {
      const blocks = resolveOne(r, facts, map);
      if (blocks.length === 0) continue;
      const text = blocks.map(blockToParagraph).join("\n\n");
      parts.push(text);
      for (const b of blocks) {
        const id = `${b.group} ${b.itemKey}`;
        if (!seen.has(id)) {
          seen.add(id);
          sources.push({ group: b.group, itemKey: b.itemKey });
        }
      }
      const meaningful = text.replace(/\*\*[^*]*\*\*/g, "").trim();
      if (!meaningful) continue;
      const groupKey = "group" in r ? (r as { group?: string }).group : undefined;
      if (groupKey && getNewdataGroup(groupKey)?.templatePrefill) templateContent = true;
      else curatedContent = true;
    }
    const body = parts.join("\n\n");
    if (body.trim()) hasContent = true;
    const templatePrefill = body.trim().length > 0 && templateContent && !curatedContent;
    return templatePrefill
      ? { title: bullet, body, templatePrefill: true, sources }
      : { title: bullet, body, sources };
  });

  return { chapterId, defined, hasContent, boxes };
}
