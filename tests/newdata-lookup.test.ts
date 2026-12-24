import { describe, expect, test } from "vitest";

import type { NewdataMap } from "@/lib/bazi/newdata-repository";
import {
  annualGanzhi,
  avoidFavorableElements,
  favorableElements,
  findElementByMechanism,
  matchAnnualYears,
  matchBranchPairs,
  matchDithiTransferPrioritized,
  matchFavorableSummary,
  matchFriendTrue,
  matchHealthElement,
  matchHealthZoah,
  matchLuckyAnimal,
  matchFortune,
  matchLoveTiming,
  matchSelfPunish,
  matchStemPairs,
  type ChartFacts,
} from "@/lib/bazi/newdata-lookup";
import {
  CHAPTER_BULLET_RESOLVERS,
  resolveChapterBoxes,
  resolveChapterIntro,
} from "@/lib/bazi/chapter-newdata-map";
import { CHAPTER_OUTLINE } from "@/lib/bazi/chapter-outline";
import { withYlcDefaults, YLC_DEFAULTS } from "@/lib/bazi/ylc/defaults";

/**
 * ดวงจริง 1988-05-15 14:30 ชาย (ยืนยันจาก /api/bazi/calculate):
 *   ปี 戊辰 (เอี้ยง) · เดือน 丁巳 (เชี่ยงแซ) · วัน 庚午 (หมกยก) · ยาม 癸未 (กวงตั่ว)
 *   ราศีล่าง: 辰巳午未 (ไม่ซ้ำ) → 午未 ภาคี · 戊+癸 ภาคีราศีบน · ไม่มีชง/จื่อเฮ้ง
 */
const FACTS: ChartFacts = {
  dayMaster: "庚",
  strengthScore: 2.5, // ดวงอ่อน (band weak ตามสเปก 8.1: 2–3.75) — ทดสอบเส้นทาง weak
  pillars: [
    { position: "year", stem: "戊", branch: "辰", state: "เอี้ยง", upperState: "ตี้อ๋วง" },
    { position: "month", stem: "丁", branch: "巳", state: "เชี่ยงแซ", upperState: "กวงตั่ว" },
    { position: "day", stem: "庚", branch: "午", state: "หมกยก", upperState: "เอี้ยง" },
    { position: "hour", stem: "癸", branch: "未", state: "กวงตั่ว", upperState: "หมกยก" },
  ],
  daYun: [
    { startAge: 6, endAge: 15, stem: "丙", branch: "辰", isCurrent: false, upperState: "แป่", lowerState: "เอี้ยง", phases: [] },
    { startAge: 16, endAge: 25, stem: "乙", branch: "卯", isCurrent: true, upperState: "ซี่", lowerState: "ตี้อ๋วง", phases: [] },
  ],
  elementNisai: [
    { element: "metal", tier: "weak", text: "ความยุติธรรมและความเด็ดขาด — อาจคิดวน" },
    { element: "fire", tier: "strong", text: "มารยาทและวัฒนธรรม — แสดงออกเหมาะสม" },
  ],
};

const STATES_12 = {
  หมกยก: { text: "มีเสน่ห์ดึงดูด ลุ่มหลงในความสวยงาม", label: "หมกยก" },
  เอี้ยง: { text: "การเลี้ยงให้เจริญเติบโต", label: "เอี้ยง" },
  เชี่ยงแซ: { text: "มีนิสัยใฝ่รู้ ชอบพัฒนาตัวเอง", label: "เชี่ยงแซ" },
  กวงตั่ว: { text: "เรียนรู้สำเร็จการศึกษา", label: "กวงตั่ว" },
  ตี้อ๋วง: { text: "อยู่จุดสูงสุด มีอำนาจวาสนา", label: "ตี้อ๋วง" },
};
const MAP: NewdataMap = {
  shengxiang: STATES_12,
  // บท4 ใช้กลุ่มเฉพาะ (pre-fill เหมือน shengxiang) — แยก group แต่เนื้อเริ่มต้นเดียวกัน
  benefactor_resource: STATES_12,
  benefactor_output: STATES_12,
  benefactor_wealth: STATES_12,
  edu_level: { หมกยก: { text: "การศึกษามักล่าช้า เรียนซ้ำชั้น", label: "หมกยก" } },
  study_style: { หมกยก: { text: "การเรียนซ้ำชั้น เรียนรู้เรื่องลึกลับ", label: "หมกยก" } },
  combine_branch: {
    午未: { text: "ความผูกพันแห่งความกลมเกลียว", label: "ความผูกพันแห่งความกลมเกลียวและบริสุทธิ์" },
    子丑: { text: "ความผูกพันแบบเกื้อกูล", label: "ความผูกพันแบบเกื้อกูล" },
  },
  combine_stem: {
    戊癸: { text: "ภาคีแห่งมารยาทและไร้เยื่อใย", label: "ภาคีแห่งมารยาทและไรเยื่อใย" },
    甲己: { text: "ภาคีแห่งความเที่ยงตรง", label: "ภาคีแห่งความเที่ยงตรง" },
  },
  clash: { "子-午": { text: "ชงรุนแรง เห็นผลชัด", label: "ชวด×มะเมีย" } },
  harm_hai: { "子-未": { text: "ถูกแทงข้างหลัง", label: "ชวด×มะแม" } },
  self_punish: { 辰: { text: "แบกภาระหนัก ทิฐิสูง", label: "มะโรง" } },
  career_by_element: {
    ไม้: { text: "สื่อสิ่งพิมพ์ เสื้อผ้า เฟอร์นิเจอร์ไม้", label: "อาชีพ/ธุรกิจ ธาตุไม้" },
    ไฟ: { text: "ครู อาจารย์ การตลาด แพทย์", label: "อาชีพ/ธุรกิจ ธาตุไฟ" },
    ดิน: { text: "อสังหาริมทรัพย์ รับเหมาก่อสร้าง", label: "อาชีพ/ธุรกิจ ธาตุดิน" },
    ทอง: { text: "เหล็ก เครื่องประดับ เทคโนโลยี ยานยนต์", label: "อาชีพ/ธุรกิจ ธาตุทอง" },
    น้ำ: { text: "อาหารเครื่องดื่ม การเงิน การบริการ", label: "อาชีพ/ธุรกิจ ธาตุน้ำ" },
  },
  love_base_60: {
    庚午: { text: "คู่ครองที่มีการใช้อำนาจ หรือ มีตำแหน่ง", label: "庚午" },
  },
  study_by_element: {
    ทอง: { text: "วิศวกรรมเครื่องกล นิติศาสตร์ เตรียมทหาร", label: "วิชา/คณะ ธาตุทอง" },
  },
};

describe("newdata-lookup: matchers (set-membership)", () => {
  test("combine_branch จับ 午未 ได้ แต่ไม่จับ 子丑", () => {
    const blocks = matchBranchPairs(MAP, "combine_branch", FACTS);
    expect(blocks.map((b) => b.itemKey)).toEqual(["午未"]);
  });

  test("combine_stem จับ 戊癸 ได้ (戊+癸 อยู่ในดวง)", () => {
    const blocks = matchStemPairs(MAP, FACTS);
    expect(blocks.map((b) => b.itemKey)).toEqual(["戊癸"]);
  });

  test("clash ไม่ match (ดวงนี้ไม่มี 子午)", () => {
    expect(matchBranchPairs(MAP, "clash", FACTS)).toHaveLength(0);
  });

  test("self_punish ไม่ match (辰 ปรากฏครั้งเดียว)", () => {
    expect(matchSelfPunish(MAP, FACTS)).toHaveLength(0);
  });

  // FACTS: 戊辰 丁巳 庚午 癸未 → นับธาตุ ดิน=3(戊辰未) ไฟ=3(丁巳午) ทอง=1 น้ำ=1 ไม้=0
  //   maxEl=ไฟ (เสมอ 3 กับดิน แต่ ไฟ มาก่อนใน order) · minEl=ไม้ (0)
  describe("matchHealthElement: คีย์แยก มาก/น้อย", () => {
    test("มาก=ไฟ|มาก, น้อย=ไม้|น้อย (เลือกคีย์ถูก band)", () => {
      const map: NewdataMap = {
        health_by_element: {
          "ไฟ|มาก": { text: "หัวใจ/ความดัน", label: "ไฟมาก" },
          "ไม้|น้อย": { text: "ตับอ่อนแอ", label: "ไม้น้อย" },
          "ไฟ|น้อย": { text: "ไม่ควรขึ้น", label: "ไฟน้อย" }, // ไฟ ไม่ใช่ธาตุน้อย → ไม่ match
        },
      };
      expect(matchHealthElement(map, "health_by_element", FACTS).map((b) => b.itemKey)).toEqual([
        "ไฟ|มาก",
        "ไม้|น้อย",
      ]);
    });

    test("ช่องว่าง (text ว่าง) = ไม่ขึ้น", () => {
      const map: NewdataMap = {
        health_by_element: { "ไฟ|มาก": { text: "", label: "ว่าง" } },
      };
      expect(matchHealthElement(map, "health_by_element", FACTS)).toHaveLength(0);
    });
  });

  describe("matchHealthZoah: กะจื่อ/ดิถี × ตำแหน่งเสา", () => {
    test("จับ กะจื่อประจำเสา + ดิถีถ่ายเท ของเสาวัน 庚午 (ดิถี 庚)", () => {
      const map: NewdataMap = {
        health_zoah: {
          "庚午@วัน": { text: "โรคเสาวันกะจื่อ", label: "庚午@วัน" },
          "庚→午@วัน": { text: "ดิถีถ่ายเทราศีล่างวัน", label: "庚→午@วัน" },
          "甲申@ปี": { text: "ไม่อยู่ในดวงนี้", label: "甲申@ปี" }, // ไม่ match
        },
      };
      expect(matchHealthZoah(map, "health_zoah", FACTS).map((b) => b.itemKey).sort()).toEqual(
        ["庚午@วัน", "庚→午@วัน"].sort(),
      );
    });

    test("ช่องว่างไม่ขึ้น + ไม่ match เมื่อคีย์ไม่ตรงดวง", () => {
      const map: NewdataMap = {
        health_zoah: { "庚午@วัน": { text: "", label: "ว่าง" } },
      };
      expect(matchHealthZoah(map, "health_zoah", FACTS)).toHaveLength(0);
    });
  });

  describe("matchFriendTrue: บท 8 มิตรแท้ (เงื่อนไขธาตุ + ดิถี→ธาตุเดียวกันรายเสา)", () => {
    const FRIEND_MAP: NewdataMap = {
      friend_true: {
        "庚→庚@วัน": { text: "มิตรแท้เพศเดียวกัน...", label: "ดิถี 庚→庚 ที่เสาวัน" },
        "庚→申@ปี": { text: "มิตรแท้ลูกค้า...", label: "ดิถี 庚→申 ที่เสาปี" },
        "庚|มิตรแย่ง": { text: "ธาตุทอง ≥3 เป็นมิตรแย่งผลประโยชน์", label: "มิตรแย่ง" },
      },
    };

    test("ธาตุดิถี ≤2 ในดวง → อ่านรายเสา (จับเฉพาะคีย์ที่ตรงดวง ไม่จับมิตรแย่ง)", () => {
      // FACTS: 庚 (ทอง) มีทองตัวเดียวคือดิถี → เส้นทางมิตรแท้ · 庚→庚@วัน ตรงเสาวัน (ราศีบน 庚)
      // 庚→申@ปี ไม่ตรง (เสาปีคือ 戊辰) → ไม่ขึ้น
      const blocks = matchFriendTrue(FRIEND_MAP, "friend_true", FACTS);
      expect(blocks.map((b) => b.itemKey)).toEqual(["庚→庚@วัน"]);
      expect(blocks[0].label).toBe("ดิถี 庚→庚 ที่เสาวัน");
    });

    test("ธาตุดิถี ≥3 ในดวง (รวมดิถี) → อ่านก้อนมิตรแย่งก้อนเดียว", () => {
      // ทอง 3 ตัว: 庚(ปี) 申(ปี) 庚(ดิถี) → เข้าเงื่อนไขมิตรแย่งผลประโยชน์
      const facts: ChartFacts = {
        ...FACTS,
        pillars: [
          { position: "year", stem: "庚", branch: "申", state: null, upperState: null },
          { position: "month", stem: "丁", branch: "巳", state: null, upperState: null },
          { position: "day", stem: "庚", branch: "午", state: null, upperState: null },
          { position: "hour", stem: "癸", branch: "未", state: null, upperState: null },
        ],
      };
      const blocks = matchFriendTrue(FRIEND_MAP, "friend_true", facts);
      expect(blocks.map((b) => b.itemKey)).toEqual(["庚|มิตรแย่ง"]);
      expect(blocks[0].context).toContain("3 ตัว");
    });

    test("ช่องว่าง/ไม่มี group → ไม่ขึ้น", () => {
      expect(matchFriendTrue({}, "friend_true", FACTS)).toHaveLength(0);
      const empty: NewdataMap = { friend_true: { "庚→庚@วัน": { text: "", label: "ว่าง" } } };
      expect(matchFriendTrue(empty, "friend_true", FACTS)).toHaveLength(0);
    });
  });
});

describe("chapter-newdata-map: resolveChapterBoxes (box ครบทุก bullet)", () => {
  test("chart_foundation → 9 กล่องตาม Your Life Code บทที่ 1", () => {
    const r = resolveChapterBoxes("chart_foundation", FACTS, withYlcDefaults(MAP));
    expect(r.boxes.map((b) => b.title)).toEqual(CHAPTER_OUTLINE.chart_foundation!.bullets);
    const body = (title: string) => r.boxes.find((b) => b.title.includes(title))!.body;
    expect(body("ราศีล่างหลักวัน")).toBeTruthy();
    expect(body("ดิถีกับเดือนเกิด")).toContain(YLC_DEFAULTS.ylc_month_pair!["庚|巳"]!.text);
    expect(body("ดิถี → การกระทำ")).toContain("**กับสังคมภายนอกและผู้ใหญ่**"); // ดิถีถ่ายเท × เสาปี
    expect(body("ธาตุเด่น")).toBeTruthy();
    expect(body("ดาวพิเศษ")).toContain("**ดาว");
    expect(body("สิ่งพึงระวัง")).toContain("ข้อควรระวังเหล่านี้");
    expect(body("ข้อเสนอแนะ")).toContain("พัฒนานิสัยธาตุ");
    // หัว box = ข้อความ bullet เต็มจาก outline (2026-08-05 ซินแสสั่งตัดวงเล็บอ้างอิงศาสตร์ออก)
    expect(r.boxes[1].title).toBe("ทายนิสัยจากราศีล่างหลักวัน");
  });

  test("แถวที่ซินแสแก้ใน DB ชนะเนื้อหาตั้งต้น · คีย์ที่ไม่ได้แก้ยังใช้เนื้อหาตั้งต้น", () => {
    const map = withYlcDefaults({ ...MAP, ylc_zodiac: { 午: { text: "นิสัยมะเมีย ฉบับแก้แล้ว", label: "午" } } });
    const r = resolveChapterBoxes("chart_foundation", FACTS, map);
    expect(r.boxes[0].body).toContain(YLC_DEFAULTS.ylc_dithi!["庚|weak"]!.text); // กำลังดิถี
    expect(r.boxes[1].body).toContain("นิสัยมะเมีย ฉบับแก้แล้ว");
    expect(r.boxes[2].body).toContain(YLC_DEFAULTS.ylc_jiazi!["庚午"]!.text); // หลักวัน 庚午
  });

  test("career_potential → 庚 อ่อน เดือน丁 มีธาตุพิฆาต: ควรทำ ดิน→ทอง, ไม่ควรทำ ไฟ→ไม้", () => {
    const r = resolveChapterBoxes("career_potential", FACTS, withYlcDefaults(MAP));
    const first = (el: string) => YLC_DEFAULTS.ylc_career![el]!.text.split("\n")[0]!;
    expect(r.boxes).toHaveLength(5);
    expect(r.boxes[0].body).toContain(first("ทอง"));
    expect(r.boxes[0].body).toMatch(/^\*\*[^*]+\*\*\n\* /); // หัวธาตุแล้วขึ้นบรรทัดใหม่
    expect(r.boxes[1].body).toContain(first("ดิน"));
    expect(r.boxes[2].body).toBe("");
    expect(r.boxes[3].body).toContain(first("ไฟ"));
    expect(r.boxes[4].body).toContain(first("ไม้"));
  });

  test("matchLoveTiming (ชาย×อ่อน 庚) → รอคู่ธาตุ/ส่งเสริม · ตัดวัยเด็ก <16 · คัดเชี่ยงแซดีขึ้นก่อน", () => {
    // Source5 §5: ชายอ่อน → รอ same(ทอง)/resource(ดิน) · §5.2 qi ดี = โอกาสสูง
    const facts: ChartFacts = {
      ...FACTS,
      gender: "male",
      daYun: [
        {
          startAge: 6, endAge: 45, stem: "乙", branch: "卯", isCurrent: false,
          upperState: null, lowerState: null,
          phases: [
            { source: "branch", symbol: "申", startAge: 6, endAge: 10, qi: "ลิ่มกัว", isCurrent: false }, // ทอง(same) qi ดี แต่วัยเด็ก → ตัด
            { source: "branch", symbol: "酉", startAge: 26, endAge: 30, qi: "ตี้อ๋วง", isCurrent: false }, // ทอง(same) qi ดี → โอกาสสูง
            { source: "stem", symbol: "戊", startAge: 31, endAge: 35, qi: "ซี่", isCurrent: false }, // ดิน(resource) qi ไม่ดี → รองลงมา
            { source: "branch", symbol: "午", startAge: 36, endAge: 40, qi: "เชี่ยงแซ", isCurrent: false }, // ไฟ(power) → ไม่ใช่ธาตุที่รอ ตัดทิ้ง
            { source: "branch", symbol: "申", startAge: 66, endAge: 70, qi: "ลิ่มกัว", isCurrent: false }, // ทอง(same) qi ดี แต่แก่ไป (>55) → ตัด
          ],
        },
      ],
    };
    const [block] = matchLoveTiming(facts);
    expect(block.label).toBe("ช่วงวัยที่มีโอกาสเจอเนื้อคู่");
    expect(block.text).toContain("ธาตุคู่ธาตุ/ส่งเสริม");
    expect(block.text).toContain("อายุ 26-30 ปี"); // โอกาสสูง (酉 ตี้อ๋วง)
    expect(block.text).toContain("อายุ 31-35 ปี"); // รองลงมา (戊 ซี่)
    expect(block.text).not.toContain("อายุ 6-10"); // ตัดวัยเด็ก (<16)
    expect(block.text).not.toContain("อายุ 66-70"); // ตัดวัยแก่ (>55)
    expect(block.text).not.toContain("อายุ 36-40"); // ไฟ = power ไม่ใช่ธาตุที่รอ
  });

  test("matchLoveTiming (หญิง×สมดุล 庚) → รอธาตุสามี(พิฆาต=ไฟ)", () => {
    const facts: ChartFacts = {
      ...FACTS,
      gender: "female",
      strengthScore: 5, // สมดุล/แข็ง
      daYun: [
        {
          startAge: 20, endAge: 39, stem: "丁", branch: "巳", isCurrent: false,
          upperState: null, lowerState: null,
          phases: [
            { source: "branch", symbol: "午", startAge: 20, endAge: 24, qi: "ตี้อ๋วง", isCurrent: false }, // ไฟ(power) qi ดี → โอกาสสูง
            { source: "branch", symbol: "申", startAge: 25, endAge: 29, qi: "เชี่ยงแซ", isCurrent: false }, // ทอง(same) → ไม่ใช่ธาตุที่รอ (หญิงสมดุลรอ power)
          ],
        },
      ],
    };
    const [block] = matchLoveTiming(facts);
    expect(block.text).toContain("ธาตุสามี (พิฆาตดิถี)");
    expect(block.text).toContain("อายุ 20-24 ปี");
    expect(block.text).not.toContain("อายุ 25-29"); // ทอง = same ไม่ใช่ธาตุที่รอ
  });

  test("wealth_and_investment → 8 กล่องตาม Your Life Code บทที่ 3 มีเนื้อหาครบ", () => {
    const r = resolveChapterBoxes("wealth_and_investment", FACTS, withYlcDefaults(MAP));
    expect(r.boxes.map((b) => b.title)).toEqual(CHAPTER_OUTLINE.wealth_and_investment!.bullets);
    expect(r.boxes.every((b) => b.body.length > 50)).toBe(true);
    expect(resolveChapterIntro("wealth_and_investment", withYlcDefaults({}))).toContain("ความพยายามของตนเอง");
  });

  test("CHAPTER_BULLET_RESOLVERS มีครบ 15 บท และ resolver align กับจำนวน bullets", () => {
    expect(Object.keys(CHAPTER_BULLET_RESOLVERS)).toHaveLength(15);
    for (const [id, resolvers] of Object.entries(CHAPTER_BULLET_RESOLVERS)) {
      const bullets = CHAPTER_OUTLINE[id]?.bullets.length ?? -1;
      expect(resolvers.length, id).toBe(bullets);
    }
  });
});

describe("ดิถีถ่ายเท ทุกรูปแบบ + จัดลำดับกลไก (matchDithiTransferPrioritized)", () => {
  /** สร้างดวงสั้น (state ไม่ใช้ใน prioritized) */
  const chart = (dayMaster: string, p: Array<[string, string]>): ChartFacts => ({
    dayMaster,
    strengthScore: 3,
    pillars: (["year", "month", "day", "hour"] as const).map((position, i) => ({
      position,
      stem: p[i][0],
      branch: p[i][1],
      state: null,
      upperState: null,
    })),
    daYun: [],
  });

  test("กลไก1 (ธาตุแท้) มี → ใช้แค่กลไก1 ไม่ดู residual + คืนจิตใต้สำนึกแยกเสมอ", () => {
    // 甲(ไม้) → ถ่ายเท=ไฟ · เสาวัน 甲午 (午=ไฟ ธาตุแท้) · เสาปี 戊子 (residual)
    // จิตใต้สำนึก: 午 แฝง 丁(ไฟ) → 甲|丁
    const facts = chart("甲", [["戊", "子"], ["庚", "申"], ["甲", "午"], ["庚", "申"]]);
    const map: NewdataMap = {
      dithi_transfer: {
        "甲|午": { text: "ถ่ายเทธาตุแท้ไฟ", label: "甲 ถ่ายเท 午" },
        "甲|戊": { text: "residual ไม่ควรโผล่", label: "甲 ถ่ายเท 戊" },
        "甲|丁": { text: "ถ่ายเทจิตใต้สำนึก", label: "甲 ถ่ายเท 丁" },
      },
    };
    const blocks = matchDithiTransferPrioritized(map, "dithi_transfer", facts);
    const keys = blocks.map((b) => b.itemKey);
    expect(keys).toContain("甲|午"); // กลไก1
    expect(keys).toContain("甲|丁"); // จิตใต้สำนึก (แยกเสมอ)
    expect(keys).not.toContain("甲|戊"); // residual ถูกข้าม เพราะมีกลไก1
  });

  test("ไม่มีกลไก1 → ตกไปกลไก2 (ภาคี/ไตรภาคี)", () => {
    // 甲(ไม้) → ถ่ายเท=ไฟ · ไม่มีไฟแท้ · 卯+戌=ไฟ (6合) → 卯,戌 เป็นกลไก2
    const facts = chart("甲", [["庚", "戌"], ["辛", "卯"], ["甲", "申"], ["庚", "申"]]);
    const map: NewdataMap = {
      dithi_transfer: {
        "甲|卯": { text: "ภาคีไฟ 卯", label: "甲 ถ่ายเท 卯" },
        "甲|戌": { text: "ภาคีไฟ 戌", label: "甲 ถ่ายเท 戌" },
        "甲|丁": { text: "จิตใต้สำนึก (戌แฝง丁)", label: "甲 ถ่ายเท 丁" },
      },
    };
    const keys = matchDithiTransferPrioritized(map, "dithi_transfer", facts).map((b) => b.itemKey);
    expect(keys).toEqual(expect.arrayContaining(["甲|卯", "甲|戌"])); // กลไก2
    expect(keys).toContain("甲|丁"); // จิตใต้สำนึก (戌 แฝง 丁)
  });

  test("findElementByMechanism จัด tier ถูก (ไฟ สำหรับดวง 甲)", () => {
    const facts = chart("甲", [["戊", "子"], ["庚", "申"], ["甲", "午"], ["庚", "申"]]);
    const res = findElementByMechanism(facts, "fire");
    expect(res.tiers[0].map((h) => h.targetChar)).toContain("午"); // ธาตุแท้
    expect(res.subconscious.map((h) => h.targetChar)).toContain("丁"); // 午 แฝง 丁
  });
});

describe("บท3 โชคลาภ (matchFortune — คีย์ {ก้านอ้างอิง}|{ปลายทาง})", () => {
  const chart = (dayMaster: string, p: Array<[string, string]>): ChartFacts => ({
    dayMaster,
    strengthScore: 3,
    pillars: (["year", "month", "day", "hour"] as const).map((position, i) => ({
      position,
      stem: p[i][0],
      branch: p[i][1],
      state: null,
      upperState: null,
    })),
    daYun: [],
  });

  test("โชคลาภดิถี: 甲 → ธาตุโชคลาภ=ดิน · 戊(ธาตุแท้) ในดวง → คีย์ 甲|戊", () => {
    // 甲(ไม้) → 財=ดิน · เสาปี 戊辰 (戊=ดินแท้)
    const facts = chart("甲", [["戊", "辰"], ["庚", "申"], ["甲", "午"], ["庚", "申"]]);
    const map: NewdataMap = {
      fortune_dithi: {
        "甲|戊": { text: "โชคลาภจากอสังหา/ที่ดิน", label: "โชคลาภดิถี 甲 → 戊" },
      },
    };
    const keys = matchFortune(map, "fortune_dithi", facts, "dithi").map((b) => b.itemKey);
    expect(keys).toContain("甲|戊");
  });

  test("โชคลาภหลักเดือน: อ้างอิงก้านเดือน (丙เดือน → 財=ทอง) → คีย์ 丙|庚", () => {
    // ก้านเดือน 丙(ไฟ) → 財ของไฟ=ทอง · 庚(ทองแท้) ในดวง → คีย์ 丙|庚
    const facts = chart("甲", [["庚", "申"], ["丙", "申"], ["甲", "午"], ["庚", "申"]]);
    const map: NewdataMap = {
      fortune_month: { "丙|庚": { text: "โชคลาภจากหน้าที่การงาน", label: "โชคลาภหลักเดือน 丙 → 庚" } },
    };
    const keys = matchFortune(map, "fortune_month", facts, "month").map((b) => b.itemKey);
    expect(keys).toContain("丙|庚");
  });
});

describe("บท 12 · ปีจร (annual years)", () => {
  test("annualGanzhi: 2026 = 丙午 (base 1984 甲子)", () => {
    expect(annualGanzhi(2026)).toEqual({ stem: "丙", branch: "午" });
    expect(annualGanzhi(1984)).toEqual({ stem: "甲", branch: "子" });
  });

  test("matchAnnualYears (ดวงแบบธานัท 甲/หลักวัน午): ปีจร 丙午→ซี่ + ชง 2575 + ให้ร้าย 2576 ตรง GT", () => {
    const thanat: ChartFacts = {
      dayMaster: "甲",
      strengthScore: 2.25, // อ่อน → 用神 น้ำ+ไม้
      birthYear: 1986,
      pillars: [
        { position: "year", stem: "丙", branch: "寅", state: null, upperState: null },
        { position: "month", stem: "甲", branch: "午", state: null, upperState: null },
        { position: "day", stem: "甲", branch: "午", state: null, upperState: null },
        { position: "hour", stem: "癸", branch: "酉", state: null, upperState: null },
      ],
      daYun: [],
    };
    const blocks = matchAnnualYears(thanat, 2026);
    const current = blocks[0];
    expect(current.label).toContain("丙午");
    expect(current.label).toContain("พ.ศ. 2569");
    expect(current.label).toContain("อายุ 41 ปี"); // นับแบบจีน (2026-1986+1) ตรง GT
    expect(current.text).toContain("ถ่ายเท → ซี่"); // 丙=ไฟ ถ่ายเทของไม้ · 甲 ที่ 午 = ซี่
    expect(current.text).not.toContain("เกรด"); // ซินแสสั่งเอาระบบเกรด 3/2/1/0 ออก
    const caution = blocks.find((b) => b.itemKey === "caution");
    expect(caution?.text).toContain("พ.ศ. 2575"); // 壬子 ชงหลักวัน (子-午) ตรง GT
    expect(caution?.text).toContain("ชง (冲)");
    expect(caution?.text).toContain("พ.ศ. 2576"); // 癸丑 ให้ร้ายหลักวัน (丑-午) ตรง GT
    expect(caution?.text).toContain("害");
    const yearly = blocks.find((b) => b.itemKey === "yearly");
    expect(yearly?.text.split("\n")).toHaveLength(10);
  });
});

describe("แกน用神/忌神 canonical (matchFavorableSummary)", () => {
  test("忌神 นำด้วยธาตุพิฆาตดิถี (官杀) และไม่ซ้ำกับ用神", () => {
    const fav = favorableElements(FACTS); // 庚 → ธาตุเสริมดวงชุดหนึ่ง
    const avoid = avoidFavorableElements(FACTS);
    // 庚(ทอง) ถูกพิฆาตด้วยไฟ → ไฟต้องเป็นตัวแรกของธาตุที่ควรเลี่ยง
    expect(avoid[0]).toBe("ไฟ");
    // 用神 กับ 忌神 ต้องไม่ทับกัน และรวมกันเป็นเซ็ตย่อยของ 5 ธาตุ
    expect(fav.filter((e) => avoid.includes(e))).toEqual([]);
    expect(new Set([...fav, ...avoid]).size).toBeLessThanOrEqual(5);
    // 用神 ต้องไม่มีธาตุพิฆาตดิถี (官杀 ตัดออกเสมอ)
    expect(fav).not.toContain("ไฟ");
  });

  test("สัตว์มงคล lookup ตามดิถี (ก้านวัน) ไม่ใช่รายธาตุ", () => {
    expect(matchLuckyAnimal(FACTS)[0].text).toBe("แพะ, กระต่าย"); // ดิถี 庚
    expect(matchLuckyAnimal({ ...FACTS, dayMaster: "甲" })[0].text).toBe("มังกรคู่, วัว");
    expect(matchLuckyAnimal({ ...FACTS, dayMaster: "辛" })[0].label).toBe("สัตว์มงคล");
  });

  test("บล็อกแกน用神 มี group/หัวข้อ用神+忌神 และธาตุที่ engine เลือก", () => {
    const [block, ...rest] = matchFavorableSummary(FACTS);
    expect(rest).toEqual([]);
    expect(block.group).toBe("favorable_element");
    expect(block.text).toContain("用神");
    expect(block.text).toContain("忌神");
    for (const e of favorableElements(FACTS)) expect(block.text).toContain(`ธาตุ${e}`);
  });
});
