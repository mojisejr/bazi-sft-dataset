/**
 * บทที่ 3 — โชคลาภที่ถูกทาง (Your Life Code, ซินแสนุ้ย 2026-12-22 · ตรวจแล้ว 9 ดวง)
 * ข้อความทั้งหมดอยู่ใน content/ylc-wealth.json · ไฟล์นี้มีเฉพาะกฎเลือกและต่อประโยค
 *
 * คู่เชี่ยงแซ A/B: A = ดิถีเจอตัวนั้น · B = คุณภาพของตัวนั้น (นั่งบนราศีล่างของเสา)
 * ลำดับความชัดของเสา: ปี = เดือน → วัน → ยาม
 */
import caution from "@/lib/bazi/ylc/content/ylc-cautions.json";
import data from "@/lib/bazi/ylc/content/ylc-wealth.json";
import {
  ELEMENTS_TH,
  elementIndex,
  isPhua,
  isStem,
  roleIndex,
  stageOf,
  PHUA_PILLARS,
  type YlcChart,
} from "@/lib/bazi/ylc/chart";
import { isWealthStrong } from "@/lib/bazi/ylc/elements";
import { BRANCH_COMBINATION_TRANSFORMS, BRANCH_HIDDEN_STEMS } from "@/lib/bazi/symbolic-engine.constants";

export type WealthChapter = {
  /** 3.2.1 การลงทุน (คั่นย่อหน้าด้วยบรรทัดว่าง) */
  invest: string;
  /** 3.2.2 โชคลาภของคุณ */
  fortune: string;
  /** 3.3 ธุรกิจที่เหมาะ */
  business: string;
  /** 3.4 ลูกค้า */
  customers: string;
  /** 3.5 การใช้จ่าย */
  spending: string;
  /** 3.6.1 จุดที่ทำให้เงินเก็บรั่วไหล */
  leaks: string;
  /** 3.6.2 เรื่องเงินที่ควรระวัง */
  hits: string;
  /** 3.7 ข้อเสนอแนะ */
  advice: string;
};

type Dict = Record<string, string>;
const at = (map: unknown, key: string | number): string => (map as Dict)[key] ?? "";
const fill = (template: string, vars: Dict): string => template.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "");
const joinText = (parts: Array<string | false | undefined>): string => parts.filter(Boolean).join(" ");

const STEMS = "甲乙丙丁戊己庚辛壬癸";
const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
const isYang = (c: string): boolean => (isStem(c) ? STEMS : BRANCHES).indexOf(c) % 2 === 0;
/** ราศีหลักของราศีล่าง (ตัวแทนเวลานำราศีล่างไปนั่งบนราศีล่าง) */
const MAIN_STEM: Dict = Object.fromEntries([...BRANCHES].map((b, i) => [b, [..."癸己甲乙戊丙丁己庚辛戊壬"][i]!]));

const STAGES = ["เชี่ยงแซ", "หมกยก", "กวงตั่ว", "ลิ่มกัว", "ตี้อ๋วง", "ซวย", "แป่", "ซี่", "หมอ", "เจ๊าะ", "ทอ", "เอี๊ยง"];
const GOOD_STAGES = new Set(["เชี่ยงแซ", "กวงตั่ว", "ลิ่มกัว", "ตี้อ๋วง", "หมอ", "ทอ", "เอี๊ยง"]);

/** ลำดับเสาใน YlcChart */
const HOUR = 0;
const DAY = 1;
const MONTH = 2;
const YEAR = 3;
/** อ่านจากเสาที่ชัดก่อน */
const CLEAR_ORDER = [YEAR, MONTH, DAY, HOUR] as const;
const clarity = (i: number): number => (i === DAY ? 1 : i === HOUR ? 2 : 0);
/** ประโยคบอกความชัดของลาภ — เสาปี/เดือนชัดอยู่แล้ว ไม่ต้องบอก */
const clarityNote = (i: number): string =>
  i === DAY ? data.invest.w_clar.day : i === HOUR ? data.invest.w_clar.hour : "";

const SELF_HENG = "辰午酉亥";
const branchGap = (a: string, b: string): number => (BRANCHES.indexOf(b) - BRANCHES.indexOf(a) + 12) % 12;
const isChong = (a: string, b: string): boolean => branchGap(a, b) === 6;
const isSelfHeng = (a: string, b: string): boolean => a === b && SELF_HENG.includes(a);
/** a เฮ้ง b = ตัวที่ 3 ถัดไปจาก a (12 คู่) */
const isHeng = (a: string, b: string): boolean => branchGap(a, b) === 3;
/** เฮ้งชุดซำเฮ้ง + 子卯 (สองทาง) หรือจื่อเฮ้ง — ใช้กับ 3.2 และ 3.3 */
const CLASH_HENG = ["寅申", "申巳", "巳寅", "未戌", "戌丑", "丑未", "子卯"];
const isClashHeng = (a: string, b: string): boolean =>
  isSelfHeng(a, b) || CLASH_HENG.some((p) => p === a + b || p === b + a);

const TRANSFORM_INDEX: Record<string, number> = { wood: 0, fire: 1, earth: 2, metal: 3, water: 4 };
/** ธาตุที่ได้จากภาคีคู่ราศีล่าง (-1 = ไม่ใช่คู่ภาคี) */
function transformOf(a: string, b: string): number {
  const el = BRANCH_COMBINATION_TRANSFORMS.get(`${a}|${b}`);
  return el === undefined ? -1 : TRANSFORM_INDEX[el]!;
}

// ───────────────────────── ธาตุถ่ายเทของดิถี (3.2.1 และ 3.5) ─────────────────────────

/** ราศีบนหยางของแต่ละธาตุ — ตัวแทนธาตุถ่ายเทเมื่อเทียบเชี่ยงแซ */
const YANG_STEM = ["甲", "丙", "戊", "庚", "壬"];
/** ไตรภาคี (พร้อมตัวกลาง) / ไตรทิศ / ภาคีคู่ราศีล่าง / ราศีบนที่ภาคีแล้วได้ธาตุนั้น */
const TRINE: Record<number, [string, string]> = { 4: ["申子辰", "子"], 1: ["寅午戌", "午"], 3: ["巳酉丑", "酉"], 0: ["亥卯未", "卯"] };
const DIRECTION: Record<number, string> = { 4: "亥子丑", 0: "寅卯辰", 1: "巳午未", 3: "申酉戌" };
const BRANCH_PAIRS: Record<number, string[]> = { 4: ["巳申"], 0: ["寅亥"], 1: ["卯戌", "午未"], 3: ["辰酉"], 2: ["子丑"] };
const STEM_PARTNERS: Record<number, string> = { 1: "戊癸", 2: "甲", 3: "乙", 4: "丙辛", 0: "壬丁" };

export type Transfer = {
  /** ลำดับเสาใน YlcChart */
  col: number;
  char: string;
  a: string;
  b: string;
  /** 1 ธาตุแท้ · 2 ภาคี/ไตรภาคี/ไตรทิศ · 3 ตัวที่เป็นเชี่ยงแซของธาตุถ่ายเท · 4 ราศีแฝง */
  level: 1 | 2 | 3 | 4;
  phua: boolean;
  /** ทำลายขุมทรัพย์: full = 100% · semi = 80% */
  leak: "full" | "semi" | null;
  /** ราศีล่างที่รวมกลุ่มกันจนได้ธาตุถ่ายเท มีเสายามร่วมด้วย (ไม่นับตัวเอง) */
  linksHour: boolean;
};

/**
 * ตัวถ่ายเทของดวง เฉพาะระดับที่ชัดที่สุดที่มี เรียงตามความชัดของเสา
 * ตารางคู่ 60×60 ต้นฉบับ (day-pillar-vs-60-jiazi.json) ยังไม่ได้รับ จึงคำนวณจากกฎในตำราข้อดิถีถ่ายเท
 */
export function transfers(chart: YlcChart): Transfer[] {
  const dm = chart[DAY].stem;
  const out = (elementIndex(dm) + 1) % 5;
  const yangOut = YANG_STEM[out]!;
  const yearBranch = chart[YEAR].branch;
  const table = caution.chaikho.table as Record<string, { destroy: string; semi: string }>;
  const leakOf = (c: string): Transfer["leak"] =>
    c === table[dm]?.destroy ? "full" : c === table[dm]?.semi ? "semi" : null;
  /** ตัวถ่ายเทในเสาวันพัฒนาไปตามเสาปี (เสาที่ชัดที่สุดที่ดิถีไปเจอ) */
  const dayQuality = stageOf(yangOut, yearBranch);

  const found: Transfer[] = [];
  const add = (t: Omit<Transfer, "phua" | "leak" | "linksHour"> & Partial<Transfer>) => {
    if (found.some((f) => f.col === t.col && f.char === t.char)) return;
    found.push({ phua: isPhua(chart[t.col]!), leak: null, linksHour: false, ...t });
  };

  // ระดับ 1: ธาตุถ่ายเทปรากฏชัดในราศีบนหรือราศีล่าง
  for (const col of CLEAR_ORDER) {
    const { stem, branch } = chart[col];
    if (col !== DAY && elementIndex(stem) === out) {
      add({ col, char: stem, a: stageOf(dm, stem), b: stageOf(stem, branch), level: 1, leak: leakOf(stem) });
    }
    if (elementIndex(branch) === out) {
      add({
        col,
        char: branch,
        a: stageOf(dm, branch),
        b: col === DAY ? dayQuality : stageOf(MAIN_STEM[branch]!, branch),
        level: 1,
        phua: isPhua(chart[col]) || PHUA_PILLARS.has(dm + branch),
      });
    }
  }
  if (found.length) return found;

  // ระดับ 2: รวมกลุ่มกันแล้วได้ธาตุถ่ายเท
  const branches = chart.map((p) => p.branch);
  const has = (b: string) => branches.includes(b);
  const groups: string[] = [];
  const trine = TRINE[out];
  if (trine && has(trine[1]) && [...trine[0]].filter(has).length >= 2) groups.push(trine[0]);
  const direction = DIRECTION[out];
  if (direction && [...direction].every(has)) groups.push(direction);
  groups.push(...BRANCH_PAIRS[out]!.filter((g) => [...g].every(has)));
  for (const col of [YEAR, MONTH, HOUR]) {
    const { stem, branch } = chart[col]!;
    if (STEM_PARTNERS[out]!.includes(stem)) {
      add({ col, char: stem, a: stageOf(dm, stem), b: stageOf(stem, branch), level: 2 });
    }
    if (elementIndex(branch) !== out && groups.some((g) => g.includes(branch))) {
      const linksHour = col !== HOUR && groups.some((g) => g.includes(branch) && g.includes(branches[HOUR]!));
      add({ col, char: branch, a: stageOf(dm, branch), b: stageOf(yangOut, branch), level: 2, phua: false, linksHour });
    }
  }
  if (found.length) return found;

  // ระดับ 3: ตัวที่เป็นเชี่ยงแซของธาตุถ่ายเท
  const isSource = (c: string) => [...STEMS].some((s) => elementIndex(s) === out && stageOf(s, c) === "เชี่ยงแซ");
  for (const col of CLEAR_ORDER) {
    const { stem, branch } = chart[col];
    if (col !== DAY && isSource(stem)) {
      add({ col, char: stem, a: stageOf(dm, stem), b: stageOf(stem, branch), level: 3 });
    }
    if (isSource(branch)) add({ col, char: branch, a: "เชี่ยงแซ", b: stageOf(stem, branch), level: 3 });
  }
  if (found.length) return found;

  // ระดับ 4: ราศีแฝง
  for (const col of CLEAR_ORDER) {
    const { branch } = chart[col];
    const hidden = (BRANCH_HIDDEN_STEMS as Record<string, readonly string[]>)[branch] ?? [];
    for (const c of hidden.filter((s) => elementIndex(s) === out)) {
      add({
        col,
        char: c,
        a: stageOf(dm, c),
        b: col === DAY ? dayQuality : stageOf(c, branch),
        level: 4,
        leak: leakOf(c),
      });
    }
  }
  return found;
}

/** ข้อความของตัวถ่ายเทหนึ่งตัว: [นิสัย + การพัฒนา + คำแนะนำ, คำเตือน] */
function investSentence(t: Transfer): [string, string] {
  const { core, how, same, fix, own_fix, phua, pck, hpck, fran, hidden } = data.invest;
  const [fixedBy, fixText] = (fix as unknown as Record<string, [string[], string]>)[t.a]!;
  const hasRemedy = fixedBy.includes(t.b);
  const weakStages = ["ซวย", "ซี่", "เจ๊าะ"];

  const body = [(t.level === 4 && t.col !== HOUR ? hidden : "") + at(core, t.a)];
  if (t.a === t.b) {
    if (at(same, t.a)) body.push(at(same, t.a));
  } else if (!hasRemedy && t.a !== "ซี่") {
    // ซี่ = จมทุน ข้อดีของ B จะขัดกัน จึงไม่ใส่
    let h = at(how, t.b);
    if (h.startsWith("แต่") && body[0]!.includes("แต่")) h = `และ${h.slice(3)}`;
    else if (weakStages.includes(t.a) && !weakStages.includes(t.b) && !h.startsWith("แต่")) h = `แต่${h}`;
    body.push(h);
  }
  body.push(
    hasRemedy
      ? own_fix + fixText.replace("ทางแก้คือ", "คือ").replace("ทางแก้มีสามทาง คือ", "คือ")
      : fixText,
  );

  const warnings: string[] = [];
  if (t.phua) warnings.push(phua);
  if (t.leak) {
    const text = t.leak === "full" ? pck : hpck;
    warnings.push(t.level === 4 ? `ลึก ๆ แล้ว ท้ายที่สุดมักมีเรื่องแอบแฝงให้ต้องเสียเงิน ${text}` : text);
  }
  if ([t.a, t.b].includes("ทอ") && [t.a, t.b].includes("เอี๊ยง")) warnings.push(fran);
  return [body.join(" "), warnings.join(" ")];
}

function investing(chart: YlcChart, items: Transfer[]): string {
  const paragraphs: string[] = [];
  const usedPairs = new Set<string>();
  const usedStages = new Set<string>();
  const hourLinked = items.some((t) => t.linksHour);

  for (const t of items) {
    if (usedPairs.has(t.a + t.b) || usedPairs.has(t.char + t.a)) continue;
    usedPairs.add(t.a + t.b).add(t.char + t.a);
    let [body, warning] = investSentence(t);
    const how = at(data.invest.how, t.b);
    if (usedStages.has(t.a) && (t.col === YEAR || t.col === MONTH)) body = `และอีกแบบที่เห็นชัดคือ ${how}`;
    if (paragraphs.some((p) => p.includes(how))) body = body.replaceAll(`${how} `, "").replaceAll(` ${how}`, "");
    usedStages.add(t.a);

    let lead = "";
    if (t.linksHour) lead = "สิ่งที่คุณคิดไว้ในใจ คุณมักนำออกมาลงมือจริง แต่เวลาทำจะออกมาในแบบนี้ ";
    else if (t.col === HOUR && hourLinked) lead = "ในความคิด คุณมักคิดเรื่องการลงทุนแบบนี้อยู่เสมอ คือ ";
    else if (t.col === HOUR && !paragraphs.length) {
      lead = "ในความคิด คุณมีแนวการลงทุนที่อาจยังไม่ได้ลงมือ หรือทำไปเงียบ ๆ โดยไม่บอกใคร คือ ";
    } else if (t.col === HOUR) lead = data.invest.inv_lead.hour;
    else if (t.col === DAY) lead = data.invest.inv_lead.day;
    else if (paragraphs.length && !body.startsWith("และอีกแบบ")) lead = "อีกด้านหนึ่ง ";

    if (t.col === HOUR && hourLinked) {
      body += " และคุณเป็นคนคิดแล้วทำ จึงนำความคิดนี้ออกมาลงมือจริงในแบบที่กล่าวไว้ข้างต้น";
    }
    if (warning && paragraphs.some((p) => p.includes(warning))) warning = "";
    paragraphs.push(joinText([lead + body, warning]));
  }

  const out = (elementIndex(chart[DAY].stem) + 1) % 5;
  const shaken = pairsOf(chart).some(
    ([i, j]) =>
      isClashHeng(chart[i]!.branch, chart[j]!.branch) &&
      [chart[i]!, chart[j]!].some((p) => elementIndex(p.branch) === out),
  );
  if (shaken && paragraphs.length) {
    paragraphs[paragraphs.length - 1] +=
      " ข้อที่ควรระวังคือ สิ่งที่คุณลงทุนมักถูกกระทบจากเรื่องรอบตัวจนเสียหายได้ง่าย ก่อนลงเงินจึงควรตรวจสอบให้รอบด้าน และไม่ควรลงทั้งหมดไว้ที่เดียว";
  }
  return paragraphs.join("\n\n");
}

const pairsOf = (chart: YlcChart): Array<[number, number]> =>
  chart.flatMap((_, i) => chart.map((__, j): [number, number] => [i, j])).filter(([i, j]) => i < j);

function spending(items: Transfer[]): string {
  const seen = new Map<string, boolean>();
  for (const t of items) if (!seen.has(t.a)) seen.set(t.a, t.level === 4);
  return [...seen]
    .map(([stage, hidden], i) => (i ? "อีกด้านหนึ่ง " : "") + (hidden ? "ลึก ๆ แล้ว" : "") + at(data.spending, stage))
    .join("\n\n");
}

// ───────────────────────── ธาตุโชคลาภ (3.2.2 3.3 3.4) ─────────────────────────

type WealthChar = { col: number; char: string; stage: string; regular: boolean };

/** ตัวโชคลาภของราศีบน base ในดวง (ไม่นับดิถี) เรียง ปี เดือน วัน ยาม — regular = หยินหยางต่างกัน (ลาภแท้ ลูกค้าประจำ) */
function wealthChars(chart: YlcChart, base: string): WealthChar[] {
  const el = (elementIndex(base) + 2) % 5;
  return CLEAR_ORDER.flatMap((col) =>
    [...(col === DAY ? [] : [chart[col].stem]), chart[col].branch]
      .filter((c) => elementIndex(c) === el)
      .map((char) => ({ col, char, stage: stageOf(base, char), regular: isYang(char) !== isYang(base) })),
  );
}

const kindText = (regular: boolean): string => at(data.business.kind, String(regular));

/** ลาภตัวนั้นเข้ามาอย่างไร (B ของตัวลาภ) + มีกุ้ยนั้งช่วยหรือไม่ */
function wealthQuality(chart: YlcChart, base: string, w: WealthChar): string {
  const b = isStem(w.char) ? stageOf(w.char, chart[w.col]!.branch) : stageOf(MAIN_STEM[w.char]!, w.char);
  const helped = at(caution.guiren_table, base).includes(w.char);
  return at(data.wealth.qual, b) + (helped ? ` ${data.wealth.gr_txt}` : "");
}

const clearest = (cols: number[]): number => cols.reduce((best, c) => (clarity(c) < clarity(best) ? c : best));

function fortune(chart: YlcChart, dmStrong: boolean, wealthStrong: boolean, items: Transfer[]): string {
  const dm = chart[DAY].stem;
  const wealthEl = (elementIndex(dm) + 2) % 5;
  const cases = data.invest.case as unknown as Record<string, [string, string, string, string]>;
  const [head, body, advice, sourceTemplate] = cases[`${dmStrong},${wealthStrong}`]!;
  const steady = dmStrong || wealthStrong;
  const wx = data.invest.wx as unknown as Record<string, [string, string]>;

  // ลาภของดิถี รวมตัวที่เชี่ยงแซและชนิดเดียวกันไว้ประโยคเดียว
  const own = wealthChars(chart, dm);
  const groups = new Map<string, { w: WealthChar; cols: number[]; qualities: string[] }>();
  for (const w of own) {
    const key = `${w.stage}|${w.regular}`;
    const g = groups.get(key) ?? { w, cols: [], qualities: [] };
    groups.set(key, g);
    g.cols.push(w.col);
    const q = wealthQuality(chart, dm, w);
    if (q && !g.qualities.includes(q)) g.qualities.push(q);
  }
  const lines = [...groups.values()].map(({ w, cols, qualities }) => {
    const [X, Y] = wx[w.stage]!;
    const how =
      steady && qualities.length
        ? ` ซึ่งลาภนี้มัก${qualities[0]}${qualities.slice(1).map((q) => ` บางส่วนก็มัก${q}`).join("")}`
        : "";
    return joinText([
      `ลาภของตัวคุณเป็น${kindText(w.regular)} ${fill(sourceTemplate, { X, Y })}${how}`,
      steady && clarityNote(clearest(cols)),
    ]);
  });
  if (!own.length) {
    lines.push(
      `ในดวงไม่มีลาภของตัวคุณให้เห็นโดยตรง${wealthStrong ? " แต่มีแรงส่งจากสิ่งที่คุณลงมือทำ จึงยังสร้างรายได้ได้" : ""}`,
    );
  }

  const resourceEl = (elementIndex(dm) + 4) % 5;
  const branches = chart.map((p) => p.branch);
  const pairs = pairsOf(chart).map(([i, j]) => [branches[i]!, branches[j]!] as const);
  const hengPairs = pairs.filter(([a, b]) => isClashHeng(a, b));
  if (hengPairs.some(([a, b]) => elementIndex(a) === resourceEl && elementIndex(b) === resourceEl)) {
    lines.push(data.wealth.heng_res);
  }
  if (hengPairs.some((p) => p.some((b) => elementIndex(b) === wealthEl))) {
    lines.push(
      "ลาภผลของคุณเองก็มักมีเรื่องมากระทบ ได้มาแล้วอาจสะดุดหรือรั่วไหลกลางทาง จึงควรแบ่งเงินส่วนหนึ่งเก็บแยกไว้เสมอ",
    );
  }

  const debt = !dmStrong && powerCount(chart) > 0 ? data.wealth.debt : "";
  return joinText([
    head,
    body,
    debt,
    ...lines,
    jobs(chart, own),
    advice,
    conclusion(dmStrong, wealthStrong, items, own.length && steady ? wx[own[0]!.stage]![0] : ""),
  ]);
}

/** งานที่เงินเข้าได้ดี: ราศีบนโชคลาภที่ชัดที่สุด ถ้าไม่มีใช้ราศีล่าง (ไม่เกิน 2 แบบ) */
function jobs(chart: YlcChart, own: WealthChar[]): string {
  const { job12, qb, job_note } = data.advice;
  const lead = "งานที่ทำแล้วเงินเข้าได้ดีคือ";
  const stem = own.find((w) => isStem(w.char));
  if (stem) {
    const a = STAGES.indexOf(stem.stage);
    const b = STAGES.indexOf(stageOf(stem.char, chart[stem.col]!.branch));
    return `${lead}${job12[a]}${a === b ? "" : ` โดยเป็นงาน${qb[b]}`} ${job_note[a]}`;
  }
  const stages = [...new Set(own.map((w) => STAGES.indexOf(w.stage)))].slice(0, 2);
  if (!stages.length) return "";
  return `${lead}${stages.map((s) => job12[s]).join(" และ")} ${stages.map((s) => job_note[s]).join(" ส่วนอีกด้าน ")}`;
}

function conclusion(dmStrong: boolean, wealthStrong: boolean, items: Transfer[], source: string): string {
  const style = items.length ? at(data.invest.short, items[0]!.a) : "";
  if (!dmStrong && !wealthStrong) {
    const then = style ? ` แล้วค่อย${style}${style.includes("ทีละน้อย") ? "" : " ทีละน้อย"}` : "";
    return `สรุปแล้ว ช่วงนี้ควรหารายได้จากงานที่มั่นคงก่อน${then}`;
  }
  const parts = [style, source && `หารายได้จาก${source}`].filter(Boolean);
  return parts.length ? `สรุปแล้ว ทางหารายได้ที่เหมาะกับคุณคือ${parts.join(" และ")}` : "";
}

/** ธาตุพิฆาตดิถีใน 8 ตัวอักษร */
const powerCount = (chart: YlcChart): number =>
  chart.flatMap((p) => [p.stem, p.branch]).filter((c) => roleIndex(chart[DAY].stem, c) === 3).length;

/** ราศีล่างเสา i ถูกชง เฮ้ง หรือฮะ กับราศีล่างข้าง ๆ */
function touched(chart: YlcChart, i: number): boolean {
  const b = chart[i]!.branch;
  return [chart[i - 1], chart[i + 1]].some(
    (p) =>
      p !== undefined &&
      (isChong(b, p.branch) ||
        isHeng(b, p.branch) ||
        isHeng(p.branch, b) ||
        isSelfHeng(b, p.branch) ||
        transformOf(b, p.branch) >= 0),
  );
}

/** ธุรกิจอ่านจากราศีบนหลักเดือน ไม่เกี่ยวกับดิถี · ตัวดีที่ถูกกระทบกลายเป็นเล็ก ตัวเสียที่ถูกกระทบกลายเป็นใหญ่ */
function business(chart: YlcChart): string {
  const { stem: monthStem, branch: monthBranch } = chart[MONTH];
  const dm = chart[DAY].stem;
  const isBig = (stage: string, hit: boolean) => GOOD_STAGES.has(stage) !== hit;
  const monthWealth = wealthChars(chart, monthStem);
  const big =
    isBig(stageOf(monthStem, monthBranch), touched(chart, MONTH)) ||
    [...monthWealth, ...wealthChars(chart, dm).filter((w) => w.col !== MONTH || !isStem(w.char))].some((w) =>
      isBig(stageOf(monthStem, w.char), !isStem(w.char) && touched(chart, w.col)),
    );

  // โชคลาภที่ชัดที่สุดของราศีบนหลักเดือน (เสาชัดเท่ากัน ลาภแท้มาก่อน)
  const [main] = [...monthWealth].sort(
    (a, b) => clarity(a.col) - clarity(b.col) || Number(b.regular) - Number(a.regular),
  );
  const wx = data.invest.wx as unknown as Record<string, [string, string]>;
  const monthShaken = [DAY, YEAR].some((i) => isClashHeng(monthBranch, chart[i]!.branch));
  return joinText([
    `ธุรกิจที่เหมาะกับคุณคือ${at(data.business.biz, stageOf(monthStem, monthBranch))}`,
    main && `โดยรายได้ของธุรกิจมักมาจาก${wx[main.stage]![0]}`,
    big ? data.business.big : data.business.small,
    monthShaken &&
      "แต่ธุรกิจหรือร้านของคุณ มักถูกกระทบจากคนใกล้ตัวหรือเรื่องรอบข้างจนเกิดความเสียหายได้ ควรวางระบบ เอกสาร และข้อตกลงให้ชัดเจนตั้งแต่ต้น",
  ]);
}

/**
 * ลูกค้า = ราศีบนหลักปีอย่างเดียว (ซินแสนุ้ย 24 ธ.ค. 2026) อ่านแบบ A/B:
 * A = ดิถีเจอราศีบนหลักปี (ลูกค้าส่วนใหญ่) · B = ราศีบนนั่งบนราศีล่าง (ลักษณะเสริม)
 */
function customers(chart: YlcChart): string {
  const dm = chart[DAY].stem;
  const { stem, branch } = chart[YEAR];
  const nat = data.customers.nat as unknown as Record<string, [string, string]>;
  const [a, b] = [stageOf(dm, stem), stageOf(stem, branch)];
  const [who, tip] = nat[a]!;
  const payers = [
    ...new Set(
      wealthChars(chart, dm).map(
        // บางลักษณะขึ้นต้นด้วย "ลูกค้าประจำที่" อยู่แล้ว ตัดออกไม่ให้ขัดกับชนิดลูกค้าข้างหน้า
        (w) => `${w.regular ? "ลูกค้าประจำ" : "ลูกค้าขาจร"} ซึ่งเป็น${nat[w.stage]![0].replace(/^ลูกค้าประจำที่/, "คนที่")}`,
      ),
    ),
  ];
  return [
    joinText([`ลูกค้าของคุณส่วนใหญ่มักเป็น${who}`, b !== a && `โดยเป็นคนที่${at(data.customers.also, b)}`, tip]),
    payers.length > 0 && `ลูกค้าที่มักมาใช้บริการหรือซื้อสินค้าจากคุณ จะมีลักษณะเป็น${payers.join(" และ")}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

// ───────────────────────── สิ่งพึงระวังเรื่องเงิน (3.6) ─────────────────────────

/** ราศีบนที่ทำลายขุมทรัพย์ของดิถี อยู่เสาไหน เป็นใคร */
function leaks(chart: YlcChart): string {
  const dm = chart[DAY].stem;
  const c = data.cautions;
  const byDm = caution.chaikho.by_dm as unknown as Record<
    string,
    { destroy: string; destroyers: Record<string, { general: string }> }
  >;
  const { destroy, destroyers } = byDm[dm]!;
  const out = [YEAR, MONTH, HOUR].flatMap((col) => {
    const { name, stem } = chart[col]!;
    const d = destroyers[stem];
    if (!d) return [];
    const role = roleIndex(dm, stem);
    const [people, age] = (c.ck_people as unknown as Record<string, [string, string]>)[name]!;
    return [
      `ขอเตือนด้วยความหวังดีเรื่องเงินที่หลัก${name} ซึ่งเป็น${at(c.ck_power, String(stem === destroy))} คุณมัก${d.general} ` +
        `ต้นเหตุมักมาจาก${at(c.ck_who, role)} และมักเกี่ยวกับ${people} หรืออาจลำบากเรื่องเงินใน${age} ${at(c.ck_warn, role) || at(c.ck_warn, 0)}`,
    ];
  });
  if (powerCount(chart) >= 2) out.push(data.wealth.power361);
  return out.join(" ") || data.wealth.no361;
}

type HitKind = "ชง" | "เฮ้ง" | "จื่อเฮ้ง" | "ซำเฮ้ง" | "ขัก" | "ผั่ว";
/** by = ลำดับเสาที่มากระทบ (null = ไม่มีเสาต้นเหตุ) */
type Hit = { kind: HitKind; by: number | null };

const SAM_HENG = ["寅巳申", "丑戌未"];

function hitsOf(chart: YlcChart, col: number, part: "stem" | "branch"): Hit[] {
  const others = [0, 1, 2, 3].filter((j) => j !== col);
  const branches = chart.map((p) => p.branch);
  const { stem, branch } = chart[col]!;
  const out: Hit[] = [];
  if (part === "stem") {
    // ขัก: ราศีบนเสาอื่นพิฆาตตัวนี้ หยินหยางเดียวกัน
    for (const j of others) {
      const s = chart[j]!.stem;
      if (roleIndex(s, stem) === 2 && isYang(s) === isYang(stem)) out.push({ kind: "ขัก", by: j });
    }
  } else {
    const sam = SAM_HENG.find((g) => g.includes(branch) && [...g].every((b) => branches.includes(b)));
    if (sam) out.push({ kind: "ซำเฮ้ง", by: null });
    for (const j of others) {
      const b = branches[j]!;
      if (sam?.includes(b)) continue;
      if (isChong(branch, b)) out.push({ kind: "ชง", by: j });
      if (isHeng(b, branch)) out.push({ kind: "เฮ้ง", by: j });
    }
    if (others.some((j) => isSelfHeng(branch, branches[j]!))) out.push({ kind: "จื่อเฮ้ง", by: null });
  }
  if (isPhua(chart[col]!)) out.push({ kind: "ผั่ว", by: null });
  return out;
}

/** ราศีล่างที่ฮะสำเร็จและแปรธาตุแล้ว ไม่นับซวย/เจ๊าะ */
const isTransformed = (chart: YlcChart, col: number): boolean =>
  chart.some((p, j) => {
    const el = j === col ? -1 : transformOf(chart[col]!.branch, p.branch);
    return el >= 0 && elementIndex(chart[col]!.branch) !== el && chart.some((q) => elementIndex(q.stem) === el);
  });

function hits(chart: YlcChart): string {
  const dm = chart[DAY].stem;
  const c = data.cautions;
  const wherePillar = (col: number) => at(c.pwhere, chart[col]!.name);
  const whoPillar = (col: number) => at(c.pwho, chart[col]!.name);

  type Group = { kind: HitKind; by: number | null; roles: number[]; cols: number[] };
  const groups = new Map<string, Group>();
  const bad = new Map<string, string>();
  for (const col of CLEAR_ORDER) {
    for (const part of ["stem", "branch"] as const) {
      if (col === DAY && part === "stem") continue;
      const char = chart[col][part];
      const stage = stageOf(dm, char);
      const role = roleIndex(dm, char);
      if (GOOD_STAGES.has(stage)) {
        for (const h of hitsOf(chart, col, part)) {
          const key = h.by !== null ? `${h.kind}|${h.by}` : h.kind === "ผั่ว" ? `ผั่ว@${col}` : h.kind;
          const g = groups.get(key) ?? { ...h, roles: [], cols: [] };
          groups.set(key, g);
          if (!g.roles.includes(role)) g.roles.push(role);
          if (!g.cols.includes(col)) g.cols.push(col);
        }
      } else if ((stage === "ซวย" || stage === "เจ๊าะ") && !(part === "branch" && isTransformed(chart, col))) {
        const lost = stage === "เจ๊าะ";
        const template = lost && role === 3 ? c.bad_power : at(c.bad_t, lost ? 9 : 5);
        bad.set(
          `${stage}|${role}|${col}`,
          fill(template, { src: c.src_m[role]!, wh: wherePillar(col), w: whoPillar(col), per: c.person[role]! }),
        );
      }
    }
  }

  const source = (roles: number[]) =>
    roles.map((r, k) => (k ? c.src_m[r]!.replace("เงินที่ได้", "") : c.src_m[r]!)).join(" และ");
  const good = [...groups.values()]
    .sort((a, b) => Math.min(...a.cols.map(rank)) - Math.min(...b.cols.map(rank)))
    .map((g) => {
      const src = source(g.roles);
      const wh = g.cols.map(wherePillar).join(" และ");
      const first = chart[g.cols[0]!]!.name;
      if (g.kind === "ผั่ว") {
        const ppl = g.roles.map((r) => c.qppl[r]!).join(" และกับ");
        return fill(c.phua_t, { src, wh, inw: at(c.inw, first), ppl });
      }
      const cause =
        g.by === null
          ? fill(at(c.cause, g.kind), { w: at(c.pwho, first) })
          : `สาเหตุมักมาจาก${whoPillar(g.by)} โดยเฉพาะ${c.person[roleIndex(dm, chart[g.by]!.branch)]} ${at(c.cause_act, g.kind)}`;
      return fill(c.good_t, { src, wh, loss: at(c.loss, g.kind), cause, fix: at(c.fixh, g.kind) });
    });
  return [...good, ...bad.values()].map((t, i) => (i ? `ส่วน${t}` : t)).join(" ") || data.wealth.no362;
}

/** ปี 0 · เดือน 1 · วัน 2 · ยาม 3 */
const rank = (col: number): number => YEAR - col;

// ───────────────────────── ข้อเสนอแนะ (3.7) ─────────────────────────

function advice(chart: YlcChart, dmStrong: boolean, wealthStrong: boolean): string {
  const { fixed, side, habit } = data.advice;
  const dm = elementIndex(chart[DAY].stem);
  const [a, b] = (dmStrong ? [dm + 1, dm + 2] : [dm + 4, dm]).map((e) => ELEMENTS_TH[e % 5]!) as [string, string];
  return [
    ...fixed,
    ...(!dmStrong && !wealthStrong ? [side] : []),
    `เรื่องนิสัยการเงิน ธาตุที่ช่วยดวงของคุณคือธาตุ${a}และธาตุ${b}`,
    ...[a, b].map((el) => `ธาตุ${el}: คุณควร${at(habit, el)}`),
  ].join("\n\n");
}

/** strengthId = ระดับกำลังดิถีของ engine */
export function wealthChapter(chart: YlcChart, strengthId: string): WealthChapter {
  const dmStrong = strengthId !== "weak" && strengthId !== "very-weak";
  const wealthStrong = isWealthStrong(chart);
  const items = transfers(chart);
  return {
    invest: investing(chart, items),
    fortune: fortune(chart, dmStrong, wealthStrong, items),
    business: business(chart),
    customers: customers(chart),
    spending: spending(items),
    leaks: leaks(chart),
    hits: hits(chart),
    advice: advice(chart, dmStrong, wealthStrong),
  };
}
