/**
 * บทที่ 1 ข้อ 9 — ดาวพิเศษ 22 ดาว (Your Life Code 2026-12-21) · มีดาวไหนแสดงทุกดาว ไม่มีไม่แสดง
 */
import data from "@/lib/bazi/ylc/content/ylc-stars.json";
import { elementIndex, isPhua, stageOf, type PillarTh, type YlcChart, type YlcPillar } from "@/lib/bazi/ylc/chart";

/** where = ตำแหน่งที่พบ (รูปแบบเดียวกับดวงทดสอบของซินแส) */
export type StarHit = { star: string; where: string };
export type StarReading = { name: string; text: string };

type Dict = Record<string, string>;
const at = (map: unknown, key: string): string => (map as Dict)[key] ?? "";

/** ดาวที่ดูเสาวันอย่างเดียว ข้อความเดียวทุกเสา */
const DAY_STARS = [
  ["จับเล้ง", data.jab_leng], ["ถ่อซิ้ง", data.to_sing], ["เกาซิ้ง", data.kao_sing], ["ฮกซิ้ง", data.hok_sing],
  ["หยิกเต็ก", data.yik_tek], ["โป๊ยจวง", data.poi_chuang], ["เกาทิ่ว", data.kao_thiu], ["หลักสิ่ว", data.lak_siu],
  ["เปาทอ", data.pao_tho], ["ควยกัง", data.khuai_kang], ["ฮกแชกุ่ย", data.hok_chae_kui],
] as const;

const DISPLAY_ORDER: readonly PillarTh[] = ["ปี", "เดือน", "วัน", "ยาม"];

export function readStars(chart: YlcChart, gender?: string): { hits: StarHit[]; readings: StarReading[] } {
  const [hour, day, month, year] = chart;
  const dm = day.stem;
  const dayPillar = dm + day.branch;
  const hits: StarHit[] = [];
  const readings: StarReading[] = [];
  const add = (name: string, where: string[], parts: Array<string | false | undefined>) => {
    where.forEach((w) => hits.push({ star: name, where: w }));
    readings.push({ name, text: parts.filter(Boolean).join(" ") });
  };
  const paragraphs = (name: string, where: string, list: readonly string[]) => {
    hits.push({ star: name, where });
    readings.push({ name, text: list.join("\n\n") });
  };

  const fame = (data.predictions as Record<string, { paragraphs: string[] }>)[dayPillar];
  if (fame) paragraphs("จิ้งซิ้ง", dayPillar, fame.paragraphs);

  for (const [name, star] of DAY_STARS) {
    if (!star.day_pillars.includes(dayPillar)) continue;
    const extra = "female_extra" in star && gender === "female" ? star.female_extra : [];
    paragraphs(name, dayPillar, [...star.paragraphs, ...extra]);
  }

  const forgiven = at(data.thian_sia.day_pillar_to_month_branches, dayPillar);
  if (forgiven.includes(month.branch)) {
    paragraphs("เทียนเสี่ย", `${dayPillar} เดือน${month.branch}`, data.thian_sia.paragraphs);
  }

  addGuiren(chart, add);

  if (at(data.iak_yim.day_stem_to_month_branch, dm) === month.branch) {
    paragraphs("เอี๊ยะยิ่ม", `ราศีล่างหลักเดือน ${month.branch}`, data.iak_yim.paragraphs);
  }
  if (at(data.lok_sing.day_stem_to_month_branch, dm) === month.branch) {
    paragraphs("ลกซิ้ง", `ราศีล่างหลักเดือน ${month.branch}`, data.lok_sing.paragraphs);
  }

  addProtectors(chart, hits, readings);

  for (const [name, star] of [["บุ้งเชียง", data.bung_chiang], ["หักตึ้ง", data.hak_tueng]] as const) {
    const target = at(star.day_stem_to_branch, dm);
    const found = chart.filter((p) => p.branch === target).map((p) => p.name);
    if (!found.length) continue;
    add(name, found.map((n) => `หลัก${n}`), [
      star.core,
      (found.includes("ปี") || found.includes("เดือน")) && star.year_month,
      (found.includes("วัน") || found.includes("ยาม")) && star.day_hour,
    ]);
  }

  // ถ่อฮ่วย: ราศีล่างหลักวัน → ราศีล่างดาว · ก้านวัน → คู่ราศีบน · ดูหลักยาม เดือน ปี
  const charmBranch = at(data.to_huai.day_branch_to_star, day.branch);
  const charmStems = at(data.to_huai.stem_pair, dm);
  const others = [hour, month, year];
  const byBranch = others.filter((p) => p.branch === charmBranch);
  const byStem = others.filter((p) => charmStems.includes(p.stem));
  if (byBranch.length || byStem.length) {
    const where = [
      ...byBranch.map((p) => `ราศีล่างหลัก${p.name}`),
      ...byStem.map((p) => `ราศีบนหลัก${p.name}`),
    ];
    add("ถ่อฮ่วย", where, [
      data.to_huai.core,
      byStem.length > 0 && at(data.to_huai.stem_text, dm),
      byStem.length > 0 && data.to_huai.heaven_sentence,
      byBranch.length > 0 && data.to_huai.earth_sentence,
      ...DISPLAY_ORDER.filter((n) => [...byBranch, ...byStem].some((p) => p.name === n)).map((n) =>
        at(data.to_huai.by_pillar, n),
      ),
    ]);
  }

  // ซำคี้: ราศีบน 3 ตัวเรียงตามลำดับใน 3 เสาติดกัน ยาม→วัน→เดือน หรือ วัน→เดือน→ปี
  const runs = [[hour, day, month], [day, month, year]].map((r) => r.map((p) => p.stem).join(""));
  for (const [name, star] of Object.entries(data.sam_khee)) {
    if (runs.includes(star.stems_in_order.join(""))) paragraphs("ซำคี้", name, star.paragraphs);
  }

  const couple = (data.im_iang_sua as Record<string, { sex: string; paragraphs: string[] }>)[dayPillar];
  if (couple && couple.sex === (gender === "male" ? "ชาย" : gender === "female" ? "หญิง" : null)) {
    paragraphs("อิมเอี๊ยงสัวะ", dayPillar, couple.paragraphs);
  }

  return { hits, readings };
}

/** กุ้ยนั้ง (ดาวอุปถัมภ์): ตัวกุ้ยนั้งของก้านวัน ทุกเสา ยกเว้นก้านวันเอง */
function addGuiren(chart: YlcChart, add: (name: string, where: string[], parts: Array<string | false>) => void) {
  const g = data.guiren;
  const dm = chart[1].stem;
  const targets = at(g.day_stem_to_targets, dm);
  const found = chart.flatMap((p) =>
    (p.name === "วัน" ? [p.branch] : [p.stem, p.branch])
      .filter((c) => targets.includes(c))
      .map((c) => ({ pillar: p.name, char: c, stage: stageOf(dm, c) })),
  );
  if (!found.length) return;
  const has = (group: readonly string[]) => found.some((f) => group.includes(f.stage));
  const group = has(g.groups.give) ? "give" : has(g.groups.advise) ? "advise" : "unstable";
  // เสาที่ได้ผู้ใหญ่แบบเดียวกันรวมเป็นประโยคเดียว
  const byStage = new Map<string, Set<PillarTh>>();
  for (const f of found) byStage.set(f.stage, (byStage.get(f.stage) ?? new Set()).add(f.pillar));
  add("กุ้ยนั้ง", found.map((f) => `หลัก${f.pillar} ${f.char} (${f.stage})`), [
    { give: g.open_give, advise: g.open_advise, unstable: g.open_unstable }[group],
    ...[...byStage].map(
      ([stage, pillars]) =>
        `${[...pillars].map((n) => at(g.people_by_pillar, n)).join(" และ")}มักเป็น${at(g.elder_by_stage, stage)}`,
    ),
    group === "advise" && g.tail_advise,
    group === "unstable" && g.tail_unstable,
  ]);
}

/** เทียนเต็ก · ง้วยเต๊ก · ง้วยเจี่ยง (เทพคุ้มครอง): จากราศีล่างหลักเดือน หาอีก 7 ตำแหน่ง · เชี่ยงแซเสีย = ไม่ช่วย ไม่แสดง */
function addProtectors(chart: YlcChart, hits: StarHit[], readings: StarReading[]) {
  const t = data.tian_tek;
  const [, day, month] = chart;
  const stars = Object.entries((t.month_branch_to_stars as unknown as Record<string, Dict>)[month.branch] ?? {});
  const sentences = new Map<string, string>();
  const names = new Set<string>();
  for (const p of chart) {
    for (const row of ["บน", "ล่าง"] as const) {
      const char = row === "บน" ? p.stem : p.branch;
      if (p.name === "เดือน" && row === "ล่าง") continue;
      for (const [name, star] of stars) {
        if (star !== char) continue;
        const stage = stageOf(day.stem, char);
        const good = t.good_stages.includes(stage);
        hits.push({ star: name, where: `ราศี${row}หลัก${p.name} ${char} (${stage}${good ? "" : " ไม่ช่วย"})` });
        if (!good) continue;
        names.add(name);
        sentences.set(`${p.name}${row}`, protectorSentence(p, row, stage));
      }
    }
  }
  if (sentences.size) readings.push({ name: [...names].join(" · "), text: [t.core, ...sentences.values()].join(" ") });
}

function protectorSentence(p: YlcPillar, row: "บน" | "ล่าง", stage: string): string {
  const t = data.tian_tek;
  const phua = isPhua(p);
  const gap = (elementIndex(p.stem) - elementIndex(p.branch) + 5) % 5; // 0 ธาตุเดียวกัน · 1 ราศีล่างเป็นธาตุแม่
  const rooted = row === "บน" && !phua && gap <= 1;
  const origin = row === "ล่าง" ? t.earth_sentence : p.name === "วัน" ? "" : t.heaven_sentence;
  return [
    `ได้แรงหนุนจาก${at(t.people_by_position, `${p.name}-${row}`)}${at(t.clarity_by_pillar, p.name)}`,
    at(t.help_by_stage, stage) + (rooted ? t.strong_sentence : ""),
    phua ? t.phua_sentence : "",
    origin,
  ].filter(Boolean).join(" ");
}
