/**
 * แคตตาล็อก "กลุ่มก้อนความรู้" ของ NewData (ข้อมูลหลักแบบใหม่) — แหล่งความจริงเดียว
 * ใช้ทั้งหน้าแอดมิน (โชว์ครบทุกกลุ่มแม้ DB ยังว่าง) และ engine lookup (ชิ้น 4)
 *
 * client-safe (ข้อมูลล้วน ไม่มี import side-effect) — เหมือน chapter-outline.ts
 *
 * group_key ตรงกับที่ seed-reading-newdata.ts เขียนลงตาราง bazi_newdata
 */

/** ชนิดของ item_key ในกลุ่ม — บอกตัวแก้/engine ว่าคีย์หน้าตาแบบไหน */
export type NewdataKeyKind =
  | "state" // 12 เชี่ยงแซ เช่น "กวงตั่ว"
  | "branch" // ราศีล่างเดี่ยว เช่น "辰"
  | "branchPair" // คู่ราศีล่าง เช่น "子-午"
  | "stemPair" // คู่ราศีบน เช่น "甲己"
  | "ganzhi" // กะจื่อ (บน+ล่าง) เช่น "甲午"
  | "stem" // ราศีบนเดี่ยว เช่น "甲" (นิสัยราศีบน 10 ก้าน)
  | "element" // ธาตุ เช่น "น้ำ"
  | "group3" // กลุ่มซำเฮ้ง เช่น "พาหะ"
  | "stemBand" // ราศีบน × กำลังดิถี เช่น "甲|over_strong" (50 ช่อง)
  | "stemGender" // ราศีบน × เพศกำเนิด เช่น "甲|ชาย" (20 ช่อง — วงจรธาตุประจำดิถี)
  | "stemTransfer" // ดิถีถ่ายเท เช่น "甲|丙" (ก้านดิถี|ปลายทาง)
  | "elementCategory" // หมวด × ธาตุ เช่น "สี|ไม้" (บท 14/15 ตามธาตุที่ดวงต้องการ)
  | "rasi" // อักษรราศี เช่น "甲"/"子"/"乾" (บท 15 องค์เทพราย 26 ราศี)
  | "role" // บทบาทธาตุ "resource"/"output"/"wealth" (ประโยคนำบท4 — template มี {ดิถี}/{ธาตุ})
  | "healthZoah" // บท13 สุขภาพเจ๊าะ "{กะจื่อ}@{เสา}" / "{ดิถี}→{ปลายทาง}@{เสา}" เช่น "甲申@ปี" / "甲→申@ปี"
  | "pillar" // เสา เช่น "ปี"
  | "stemBranch" // ราศีบนหลักวัน × ราศีล่างหลักเดือน เช่น "甲|寅" (120 คู่)
  | "stemPattern" // ดิถี × กำลัง 5 ธาตุ เช่น "壬|SSWWS"
  | "fixed"; // เนื้อหา fix เหมือนกันทุกดวง — คีย์เดียว "ทุกคน" (บทนำ/ข้อเสนอแนะกลาง/ความรู้แชท AI)

export type NewdataGroup = {
  /** group_key ในตาราง bazi_newdata */
  key: string;
  /** ป้ายไทยอ่านง่ายในหน้าแอดมิน */
  label: string;
  /** อธิบายสั้น ๆ ว่ากลุ่มนี้คือก้อนความรู้อะไร engine หยิบไปใช้ตรงไหน */
  description: string;
  keyKind: NewdataKeyKind;
  /** ไฟล์ต้นฉบับใน knownlage/NewData (อ้างอิงให้ซินแสรู้ที่มา) */
  sourceFile: string;
  /**
   * true = เนื้อเป็น pre-fill "generic" (คัดลอกจากตำรากลาง ยังไม่ถูกซินแส curate เฉพาะบทบาทนี้)
   * → โหมด AI ควร "เขียนใหม่" (generate) แทน "ขัดเกลา" (polish) — engine track ยังใช้ generic เป็น fallback ปกติ
   */
  templatePrefill?: boolean;
};

export const NEWDATA_GROUPS: readonly NewdataGroup[] = [
  // ── Your Life Code: เนื้อหาตั้งต้นมากับโค้ด (ylc/defaults.ts) แถวใน DB ชนะเสมอ
  {
    key: "ylc_dithi",
    label: "บท 1 · ดิถี/กำลัง 50 แบบ",
    description: "นิสัยตามราศีบนหลักวัน × กำลังดิถี — บท 1 ข้อแรก",
    keyKind: "stemBand",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_zodiac",
    label: "บท 1 · ราศีล่างหลักวัน 12 นักษัตร",
    description: "นิสัยจากราศีล่างหลักวัน",
    keyKind: "branch",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_jiazi",
    label: "บท 1 · ราศีบน/ล่างหลักวัน 60 กะจื่อ",
    description: "นิสัยจากเสาวันทั้งเสา",
    keyKind: "ganzhi",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_month_pair",
    label: "บท 1 · ดิถีกับเดือนเกิด 120 คู่",
    description: "นิสัยราศีบนหลักวัน × ราศีล่างหลักเดือน · คีย์ = ราศีบน|ราศีล่าง",
    keyKind: "stemBranch",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_element_story",
    label: "บท 1 · ธาตุเด่น/ธาตุอ่อน 640 แบบ",
    description: "เรื่องเล่า 5 ธาตุ รวมด้านมืด · คีย์ = ดิถี|ไม้ไฟดินทองน้ำ (S แข็งแรง W อ่อนแอ H แข็งเกินไป L อ่อนเกินไป)",
    keyKind: "stemPattern",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_career",
    label: "บท 2 · อาชีพ/ธุรกิจ 5 ธาตุ",
    description: "รายชื่ออาชีพของแต่ละธาตุ — ใช้ทั้งบท 2 หน้าเว็บ และ Planner",
    keyKind: "element",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_wealth_intro",
    label: "บท 3 · ภาพรวม (fix ทุกคน)",
    description: "ข้อความกล่องภาพรวมของบท 3",
    keyKind: "fixed",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_career_intro",
    label: "บท 2 · ภาพรวม (fix ทุกคน)",
    description: "ข้อความกล่องภาพรวมของบท 2",
    keyKind: "fixed",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_benefactor_intro",
    label: "บท 4 · ภาพรวม (fix ทุกคน)",
    description: "ข้อความกล่องภาพรวมของบท 4",
    keyKind: "fixed",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_talent_intro",
    label: "บท 5 · ภาพรวม (fix ทุกคน)",
    description: "ข้อความกล่องภาพรวมของบท 5",
    keyKind: "fixed",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_family_intro",
    label: "บท 6 · ภาพรวม (fix ทุกคน)",
    description: "ข้อความกล่องภาพรวมของบท 6",
    keyKind: "fixed",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_love_partner_intro",
    label: "บท 7 · ภาพรวม (fix ทุกคน)",
    description: "ข้อความกล่องภาพรวมของบท 7",
    keyKind: "fixed",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_friends_foes_intro",
    label: "บท 8 · ภาพรวม (fix ทุกคน)",
    description: "ข้อความกล่องภาพรวมของบท 8",
    keyKind: "fixed",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_partnership_intro",
    label: "บท 9 · ภาพรวม (fix ทุกคน)",
    description: "ข้อความกล่องภาพรวมของบท 9",
    keyKind: "fixed",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_subordinates_intro",
    label: "บท 10 · ภาพรวม (fix ทุกคน)",
    description: "ข้อความกล่องภาพรวมของบท 10",
    keyKind: "fixed",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_education_intro",
    label: "บท 11 · ภาพรวม (fix ทุกคน)",
    description: "ข้อความกล่องภาพรวมของบท 11",
    keyKind: "fixed",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_turning_points_intro",
    label: "บท 12 · ภาพรวม (fix ทุกคน)",
    description: "ข้อความกล่องภาพรวมของบท 12",
    keyKind: "fixed",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_health_intro",
    label: "บท 13 · ภาพรวม (fix ทุกคน)",
    description: "ข้อความกล่องภาพรวมของบท 13",
    keyKind: "fixed",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_colors_directions_intro",
    label: "บท 14 · ภาพรวม (fix ทุกคน)",
    description: "ข้อความกล่องภาพรวมของบท 14",
    keyKind: "fixed",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "ylc_guardian_deities_intro",
    label: "บท 15 · ภาพรวม (fix ทุกคน)",
    description: "ข้อความกล่องภาพรวมของบท 15",
    keyKind: "fixed",
    sourceFile: "Your Life Code (ซินแสนุ้ย ธ.ค. 2026)",
  },
  {
    key: "shengxiang",
    label: "12 เชี่ยงแซ (สภาวะวัฏจักรธาตุ)",
    description: "ความหมายแกนของ 12 เชี่ยงแซ — ใช้แทบทุกบท (นิสัย/พรสวรรค์/อุปถัมภ์/หุ้นส่วน ฯลฯ)",
    keyKind: "state",
    sourceFile: "12 เชี่ยงแซ.txt",
  },
  {
    key: "edu_level",
    label: "การศึกษา — วุฒิ ตาม 12 เชี่ยงแซ",
    description: "ระดับวุฒิการศึกษาที่ทายจากเชี่ยงแซ (บทการศึกษา)",
    keyKind: "state",
    sourceFile: "การศึกษา 12 เชี่ยงแซ.txt",
  },
  {
    key: "study_style",
    label: "การเรียน — สไตล์ ตาม 12 เชี่ยงแซ",
    description: "ลักษณะ/สไตล์การเรียนที่ทายจากเชี่ยงแซ (บทการศึกษา)",
    keyKind: "state",
    sourceFile: "การเรียน12 เชี่ยงแซ.txt",
  },
  {
    key: "clash",
    label: "ชง (ปะทะ/เปลี่ยนแปลงฉับพลัน)",
    description: "คู่ราศีล่างที่ชงกัน — ใช้บทสุขภาพ/วัยจร/ความรัก/มิตรศัตรู",
    keyKind: "branchPair",
    sourceFile: "ชง.txt",
  },
  {
    key: "harm_heng",
    label: "เฮ้ง (ให้โทษเรื้อรัง/คดีความ)",
    description: "คู่ราศีล่างที่เฮ้งกัน — ใช้บทมิตรศัตรู/ความรัก/สุขภาพ",
    keyKind: "branchPair",
    sourceFile: "เฮ้ง.txt",
  },
  {
    key: "harm_hai",
    label: "ไห่ (ทำร้าย/แทงข้างหลัง)",
    description: "คู่ราศีล่างที่ไห่กัน — ใช้บทมิตรศัตรู/การงาน",
    keyKind: "branchPair",
    sourceFile: "ไห่.txt",
  },
  {
    key: "self_punish",
    label: "จื่อเฮ้ง (ทำร้ายตัวเอง)",
    description: "ราศีล่างที่เฮ้งตัวเอง — ใช้บทสุขภาพ/นิสัยพื้นฐาน",
    keyKind: "branch",
    sourceFile: "จื่อเฮ้ง.txt",
  },
  {
    key: "sam_heng",
    label: "ซำเฮ้ง (3 กลุ่มให้โทษ)",
    description: "กลุ่มพาหะ/แม่ธาตุ/ขุนคลัง — ตรวจชุดตัวแทน 3 ตัวในดวง",
    keyKind: "group3",
    sourceFile: "ซำเฮ้ง.txt",
  },
  {
    key: "phua",
    label: "ผั่ว (ผั่วไฉ่โข่ว/รั่วไหลทรัพย์)",
    description: "กะจื่อที่ถ่ายเทเสียหาย — ใช้บทการเงิน (สิ่งพึงระวัง)",
    keyKind: "ganzhi",
    sourceFile: "ผั่ว.txt",
  },
  {
    key: "combine_stem",
    label: "ภาคีราศีบน (ภาคีฟ้า)",
    description: "คู่ราศีบนที่ภาคีแปรธาตุ — ใช้บทนิสัย/ครอบครัว/ความรัก",
    keyKind: "stemPair",
    sourceFile: "ภาคีคู่ บน-ล่าง.txt",
  },
  {
    key: "combine_branch",
    label: "ภาคีราศีล่าง (ภาคีดิน)",
    description: "คู่ราศีล่างที่ภาคีแปรธาตุ — ใช้บทความสัมพันธ์/การกระทำ",
    keyKind: "branchPair",
    sourceFile: "ภาคีคู่ บน-ล่าง.txt",
  },
  {
    key: "trinity",
    label: "ไตรภาคี (ซาฮะ เต็มชุด)",
    description: "3 ราศีล่างครบชุดแปรธาตุทรงพลัง — ใช้บทพรสวรรค์/การงาน",
    keyKind: "element",
    sourceFile: "ไตรภาคี.txt",
  },
  {
    key: "trinity_half",
    label: "ครึ่งไตรภาคี",
    description: "2 ใน 3 ตัวของไตรภาคี (มีแม่ธาตุเป็นแกน)",
    keyKind: "branchPair",
    sourceFile: "ไตรภาคี.txt",
  },
  {
    key: "pillars_meaning",
    label: "4 แถว 8 อักษร (ความหมายเสา)",
    description: "ความหมายเสาปี/เดือน/วัน/ยาม — รากฐานบทนิสัย/ครอบครัว",
    keyKind: "pillar",
    sourceFile: "4 แถว 8 อักษร.txt",
  },
  {
    key: "career_by_element",
    label: "(เลิกใช้ → ylc_career) อาชีพ/ธุรกิจ ตามธาตุ (5 ธาตุ)",
    description: "รายชื่ออาชีพ/ธุรกิจของแต่ละธาตุ — บทอาชีพหยิบตามธาตุที่ควร/ไม่ควรทำ (ตารางหาอาชีพ)",
    keyKind: "element",
    sourceFile: "อาชีพ 5 ธาตุ.txt",
  },
  {
    key: "daymaster_strength",
    label: "(เลิกใช้ → ylc_dithi) บท 1 · ดิถี/กำลัง (10 ราศีบน × 5 ดิถี)",
    description: "นิสัยตามราศีบนหลักวัน × กำลังดิถี (50 ช่อง) — บท 1 กล่อง 'กำลังดิถี' (ซินแสกรอก)",
    keyKind: "stemBand",
    sourceFile: "(กรอกในแอดมิน)",
  },
  {
    key: "zodiac_nisai",
    label: "(เลิกใช้ → ylc_zodiac) บท 1 · 12 นักษัตร (ราศีล่างหลักวัน)",
    description: "นิสัยราย 12 นักษัตร (ราศีล่าง) — บท 1 กล่อง '12 นักษัตร'",
    keyKind: "branch",
    sourceFile: "นิสัย 12 นักษัตร.txt",
  },
  {
    key: "ganzhi_nisai",
    label: "(เลิกใช้ → ylc_jiazi) บท 1 · 60 กะจื่อ (ราศีบน-ล่างหลักวัน)",
    description: "นิสัยราย 60 กะจื่อ (ราศีบน+ล่างหลักวัน) — บท 1 กล่อง '60 กะจื่อ'",
    keyKind: "ganzhi",
    sourceFile: "ลักษณะนิสัย 60 แบบ.txt",
  },
  {
    key: "stem_nisai",
    label: "(เลิกใช้ → ylc_dithi) บท 1 · นิสัยราศีบน 10 ก้าน (ฉายา/พลังงาน/อุปนิสัย)",
    description:
      "นิสัยรายราศีบน 10 ก้าน (ฉายา+ลักษณะพลังงาน+อุปนิสัย) — บท 1 เพิ่มเติมในกล่อง '60 กะจื่อ' มุมธรรมชาติของราศีบนหลักวัน",
    keyKind: "stem",
    sourceFile: "บท1 นิสัยราศีบน 10 ก้าน.txt",
  },
  {
    key: "dark_side_by_element",
    label: "(เลิกใช้ → ylc_element_story) บท 1 · นิสัยด้านมืด 5 ธาตุ (ตามธาตุดิถี)",
    description:
      "ด้านมืดของอารมณ์เมื่อธาตุร้อน/แห้งเกินไป รายธาตุดิถี (ราศีบนหลักวัน) — บท 1 กล่อง 'นิสัยด้านมืดตามธาตุ'",
    keyKind: "element",
    sourceFile: "บท1 นิสัยด้านมืด 5 ธาตุ.txt",
  },
  {
    key: "develop_by_element",
    label: "บท 1 · ข้อเสนอแนะ พัฒนานิสัย 5 ธาตุ (ตามธาตุปรับดวง 用神)",
    description:
      "ข้อเสนอแนะการพัฒนานิสัย/ปรับดวง รายธาตุ — iterate ตามธาตุปรับดวง (用神/favorableElements) · กล่อง 'ข้อเสนอแนะ' บท 1/6/7 (จิตวิทยา พฤติกรรมแก้ไข)",
    keyKind: "element",
    sourceFile: "บท1 พัฒนานิสัย 5 ธาตุ.txt",
  },
  {
    key: "sila_by_element",
    label: "บท 15 · ข้อเสนอแนะ ศีล 5 ธาตุ (ตามธาตุดิถี)",
    description:
      "ศีล 5 ผูกตามธาตุ (ข้อ1 ดิน/ข้อ2 ทอง/ข้อ3 น้ำ/ข้อ4 ไม้/ข้อ5 ไฟ) + อานิสงส์ — บท 15 กล่อง 'ข้อเสนอแนะ' ตามธาตุดิถี",
    keyKind: "element",
    sourceFile: "บท15 ศีล 5 ธาตุ.txt",
  },
  {
    key: "dithi_transfer",
    label: "บทที่ 1 ดิถีถ่ายเท พูดและแสดงออก",
    description: "คำอ่าน 'ดิถี → ถ่ายเท → ผลลัพธ์' รายก้านดิถี×ปลายทาง — บท 1 (พูด)",
    keyKind: "stemTransfer",
    sourceFile: "ดิถีถ่ายเททุกแบบ.txt",
  },
  {
    key: "dithi_transfer_invest",
    label: "(เลิกใช้ → กฎบท 3 ในโค้ด) บทที่ 3 ดิถีถ่ายเทการลงทุน",
    description: "คำอ่าน 'ดิถี → ถ่ายเท → ผลลัพธ์' รายก้านดิถี×ปลายทาง — บท 3 (การลงทุน)",
    keyKind: "stemTransfer",
    sourceFile: "(กรอกในแอดมิน)",
  },
  {
    key: "dithi_transfer_spend",
    label: "(เลิกใช้ → กฎบท 3 ในโค้ด) บทที่ 3 ดิถีถ่ายเทการใช้จ่าย",
    description: "คำอ่าน 'ดิถี → ถ่ายเท → ผลลัพธ์' รายก้านดิถี×ปลายทาง — บท 3 (การใช้จ่าย)",
    keyKind: "stemTransfer",
    sourceFile: "(กรอกในแอดมิน)",
  },
  {
    key: "dithi_transfer_study",
    label: "บทที่ 11 ดิถีถ่ายเทการเรียนและการศึกษา",
    description: "คำอ่าน 'ดิถี → ถ่ายเท → ผลลัพธ์' รายก้านดิถี×ปลายทาง — บท 11 (การเรียนและการศึกษา)",
    keyKind: "stemTransfer",
    sourceFile: "(กรอกในแอดมิน)",
  },
  {
    key: "fortune_dithi",
    label: "(เลิกใช้ → กฎบท 3 ในโค้ด) บท 3 · โชคลาภดิถี (ก้านดิถี|ปลายทาง)",
    description: "คำอ่านโชคลาภของดิถี = ก้านดิถี → ธาตุที่ดิถีพิฆาต (財) · คีย์ '{ดิถี}|{ปลายทาง}' (ซินแสกรอกในแอดมิน)",
    keyKind: "stemTransfer",
    sourceFile: "(กรอกในแอดมิน)",
  },
  {
    key: "fortune_business",
    label: "(เลิกใช้ → กฎบท 3 ในโค้ด) บท 3 · โชคลาภจากธุรกิจ (ก้านดิถี|ปลายทาง)",
    description: "คำอ่านโชคลาภธุรกิจ = ลาภของลาภ (財 ของ 財) · คีย์ '{ดิถี}|{ปลายทาง}' (ซินแสกรอกในแอดมิน)",
    keyKind: "stemTransfer",
    sourceFile: "(กรอกในแอดมิน)",
  },
  {
    key: "fortune_month",
    label: "(เลิกใช้ → กฎบท 3 ในโค้ด) บท 3 · โชคลาภหลักเดือน (ก้านเดือน|ปลายทาง)",
    description: "คำอ่านโชคลาภหลักเดือน = ก้านเดือน → 財 ของก้านเดือน (สูตรรอซินแสยืนยัน) · คีย์ '{ก้านเดือน}|{ปลายทาง}'",
    keyKind: "stemTransfer",
    sourceFile: "(กรอกในแอดมิน)",
  },
  {
    key: "benefactor_lead",
    label: "บท 4 · ประโยคนำ (ธาตุส่งเสริม/ถ่ายเท/โชคลาภ)",
    description: "ประโยคนำบอกชื่อธาตุตามบทบาท คีย์ = resource/output/wealth · template ใช้ {ดิถี} {ธาตุ} (ซินแสเปลี่ยนคำได้)",
    keyKind: "role",
    sourceFile: "(กรอกในแอดมิน)",
    templatePrefill: true,
  },
  {
    key: "customer_60",
    label: "บท 4 · ลูกค้า 60 กะจื่อ (ธาตุโชคลาภ 財)",
    description: "คำอ่าน 'ลูกค้า' ของเสาที่ธาตุโชคลาภ (財) นั่ง ตาม 60 กะจื่อ (ละเอียดกว่า 12 เชี่ยงแซ) — เพิ่มต่อจาก benefactor_wealth",
    keyKind: "ganzhi",
    sourceFile: "(กรอกในแอดมิน)",
  },
  {
    key: "partner_60",
    label: "บท 4 · หุ้นส่วน 60 กะจื่อ (ธาตุเดียวกับดิถี 比)",
    description: "คำอ่าน 'หุ้นส่วน' ของเสาที่ธาตุเดียวกับดิถี (比) นั่ง ตาม 60 กะจื่อ",
    keyKind: "ganzhi",
    sourceFile: "(กรอกในแอดมิน)",
  },
  {
    key: "benefactor_resource",
    label: "บท 4 · ผู้อุปถัมป์ (ธาตุส่งเสริม 印) ตาม 12 เชี่ยงแซ",
    description: "คำอ่าน 'ผู้อุปถัมป์/ผู้ใหญ่ ผู้สนับสนุน' ของเสาที่ธาตุส่งเสริม (印) นั่ง ตาม 12 เชี่ยงแซ — เนื้อ curated จาก 4.ผู้อุปถัมภ์12 เชี่ยงแซ.docx",
    keyKind: "state",
    sourceFile: "ผู้อุปถัมภ์ 12 เชี่ยงแซ.txt",
  },
  {
    key: "benefactor_output",
    label: "บท 4 · บริวาร (ธาตุถ่ายเท 食傷) ตาม 12 เชี่ยงแซ",
    description: "คำอ่าน 'บริวาร/ลูกน้อง' ของเสาที่ธาตุถ่ายเท (食傷) นั่ง ตาม 12 เชี่ยงแซ — แยกจาก shengxiang กลาง",
    keyKind: "state",
    sourceFile: "12 เชี่ยงแซ.txt",
    templatePrefill: true,
  },
  {
    key: "benefactor_wealth",
    label: "บท 4 · ลูกค้า (ธาตุโชคลาภ 財) ตาม 12 เชี่ยงแซ",
    description: "คำอ่าน 'ลูกค้า/แหล่งทรัพย์' ของเสาที่ธาตุโชคลาภ (財) นั่ง ตาม 12 เชี่ยงแซ — แยกจาก shengxiang กลาง",
    keyKind: "state",
    sourceFile: "12 เชี่ยงแซ.txt",
    templatePrefill: true,
  },
  {
    key: "study_by_element",
    label: "บท 11 · วิชา/คณะ ตามธาตุ (5 ธาตุ)",
    description: "รายชื่อวิชา/คณะของแต่ละธาตุ — บท 11 'เรียนวิชาตามอาชีพถูกดวง' หยิบตามธาตุที่ควรทำ (คลังความรู้ 5 ธาตุ)",
    keyKind: "element",
    sourceFile: "การเรียน 5 ธาตุ.txt",
  },
  {
    key: "merit_by_element",
    label: "ทำบุญตามธาตุ (5 ธาตุ)",
    description: "คำทำบุญเสริมดวงของแต่ละธาตุ — บท 15 หยิบตามธาตุที่ควรเสริม (ตารางทำบุญ 5 ธาตุ)",
    keyKind: "element",
    sourceFile: "ทำบุญ 5 ธาตุ.txt",
  },
  {
    key: "love_base",
    label: "บท 7 · ลักษณะชีวิตคู่ (ปฏิกิริยาธาตุหลักวัน)",
    description: "ปฏิกิริยาธาตุ ราศีบน↔ราศีล่างหลักวัน (5 แบบ) → ลักษณะชีวิตคู่ตามพื้นดวง",
    keyKind: "element",
    sourceFile: "ความรักและความสัมพันธ์.txt",
  },
  {
    key: "love_base_60",
    label: "บท 7 · ลักษณะชีวิตคู่ 60 กะจื่อ (หลักวัน ราศีบน-ล่าง)",
    description: "ลักษณะชีวิตคู่ราย 60 กะจื่อ (ราศีบน+ล่างหลักวัน) — บท 7 กล่อง 'ลักษณะชีวิตคู่ตามพื้นดวง'",
    keyKind: "ganzhi",
    sourceFile: "ความรัก (หลักวัน ราศีบน-ล่าง).xlsx",
  },
  {
    key: "spouse_knowledge_60",
    label: "บท 7 · ความรู้คู่ครอง 60 กะจื่อ (หลักวัน ราศีบน-ล่าง)",
    description:
      "ความรู้คู่ครองราย 60 กะจื่อ (ราศีบน+ล่างหลักวัน) — กล่องใหม่แยกจาก 'ลักษณะชีวิตคู่' เตรียมคีย์ครบ 60 ไว้ให้ ซินแสเติมเนื้อหาในแอดมิน (ช่องว่าง = ยังไม่ขึ้นในหน้าอ่าน)",
    keyKind: "ganzhi",
    sourceFile: "ซินแสกรอกในแอดมิน /reading/newdata",
  },
  {
    key: "love_chance",
    label: "บท 7 · โอกาสมีคู่ (เพศ × กำลังดิถี)",
    description: "โอกาสมีคู่ตามเพศกำเนิด × กำลังดิถี (10 ช่อง) — บท 7 'มีคู่ครองที่เหมาะสมหรือไม่'",
    keyKind: "stemBand",
    sourceFile: "ความรักและความสัมพันธ์.txt",
  },
  {
    key: "subordinate_state",
    label: "บท 10 · ลักษณะบริวาร (ลูกน้อง) ตาม 12 เชี่ยงแซ",
    description: "คำอ่าน 'ลักษณะบริวาร + วิธีบริหาร' ตาม 12 เชี่ยงแซของเสายาม — เนื้อ curated จาก 10.บริวาร 12 เชียงแซ.docx",
    keyKind: "state",
    sourceFile: "บริวาร 12 เชี่ยงแซ.txt",
  },
  {
    key: "appearance_state",
    label: "บท 1 · รูปร่างหน้าตา/บุคลิกภาพ ตาม 12 เชี่ยงแซ",
    description: "คำอ่านรูปร่างหน้าตา/บุคลิกภาพ ตาม 12 เชี่ยงแซของหลักวัน — เนื้อ curated จาก 1.รูปร่างหน้าตา 12 เชี่ยงแซ.docx",
    keyKind: "state",
    sourceFile: "รูปร่างหน้าตา 12 เชี่ยงแซ.txt",
  },
  {
    key: "appearance_element",
    label: "บท 1 · รูปร่างหน้าตา/บุคลิกภาพ ตาม 5 ธาตุ",
    description: "คำอ่านรูปร่างหน้าตา/บุคลิกภาพ ตามธาตุดิถี (5 ธาตุ) — เนื้อ curated จาก 1.รูปร่างหน้าตา 5 ธาตุ.docx",
    keyKind: "element",
    sourceFile: "รูปร่างหน้าตา 5 ธาตุ.txt",
  },
  {
    key: "virtue_by_element",
    label: "บท 1 · คุณธรรม 5 ธาตุ (ตามธาตุดิถี)",
    description:
      "คุณธรรมประจำธาตุ (ดิน=สัจจะ/ทอง=ยุติธรรม/น้ำ=ปัญญา/ไม้=เมตตา/ไฟ=มารยาท) เมื่อสมดุล/เสียสมดุล รายธาตุดิถี — บท 1 กล่อง 'คุณธรรมตามธาตุ' · เนื้อ curated จาก 1.คุณธรรม 5 ธาตุ.docx",
    keyKind: "element",
    sourceFile: "1.คุณธรรม 5 ธาตุ.txt",
  },
  {
    key: "element_cycle_by_daymaster",
    label: "บท 1 · วงจรธาตุประจำดิถี (6 ปฏิกิริยา × เพศ)",
    description:
      "ธาตุประจำแต่ละปฏิกิริยา (เพื่อน/เรียน-ทำงาน/หน้าที่การงาน/โชคลาภ/คู่ครอง/ผู้สนับสนุน) รายดิถี × เพศกำเนิด 20 ช่อง — เนื้อจาก 1.อธิบายวงจรธาตุ.docx · ยังไม่ผูกเข้าคำอ่าน 15 บท (เก็บข้อมูลไว้ก่อนตามคำสั่งซินแส)",
    keyKind: "stemGender",
    sourceFile: "1.อธิบายวงจรธาตุ.txt",
  },
  {
    key: "element_reaction",
    label: "บท 1 · 5 ปฏิกิริยาธาตุ (พลังงานขับเคลื่อนดวงชะตา)",
    description:
      "ความหมายแกนของ 5 ปฏิกิริยาเทียบดิถี — คู่ธาตุดิถี/ธาตุส่งเสริมดิถี/ดิถีถ่ายเท/ดิถีพิฆาต/พิฆาตดิถี (คีย์ same/resource/output/wealth/power) + 'บทนำ' — เนื้อจาก 1.ปฏิกิริยาธาตุ.docx · ยังไม่ผูกเข้าคำอ่าน 15 บท",
    keyKind: "role",
    sourceFile: "1.ปฏิกิริยาธาตุ.txt",
  },
  {
    key: "virtue_strength",
    label: "บท 1 · คุณธรรม 5 ธาตุ แข็งแรง/อ่อนแอ (10 ช่อง)",
    description:
      "คุณธรรมประจำธาตุเมื่อธาตุนั้นแข็งแรง/อ่อนแอในพื้นดวง — คีย์ '{ธาตุ}|แข็งแรง' / '{ธาตุ}|อ่อนแอ' · แต่ละช่องมีคำโปรย + บรรทัดแยกตามกลุ่มดิถี (ตัวตน/ถ่ายทอด/หน้าที่/รายได้/ผู้ใหญ่) — เนื้อจาก 1.คุณธรรม 5 ธาตุแข็งแรง.docx + 1.คุณธรรม 5 ธาตุอ่อนแอ.docx · ยังไม่ผูกเข้าคำอ่าน 15 บท",
    keyKind: "element",
    sourceFile: "1.คุณธรรม 5 ธาตุแข็งแรง.txt / 1.คุณธรรม 5 ธาตุอ่อนแอ.txt",
  },
  {
    key: "fame_honor",
    label: "(เลิกใช้ → ดาวพิเศษในโค้ด) บท 1 · ชื่อเสียงและเกียรติยศ (ดาวจิ้งซิ้ง 4 กะจื่อ)",
    description:
      "ดาวเด่นดัง (จิ้งซิ้ง) — จับเมื่อดวงมีกะจื่อพิเศษ 甲子/甲午/己酉/己卯 ในเสาใดก็ได้ → ศักยภาพด้านชื่อเสียง/การยอมรับ · บท 1 กล่อง 'ชื่อเสียงและเกียรติยศ' · เนื้อ curated จาก 1.ชื่อเสียงและเกียรติยศ.docx",
    keyKind: "ganzhi",
    sourceFile: "1.ชื่อเสียงและเกียรติยศ.txt",
  },
  {
    key: "customer_state",
    label: "(เลิกใช้ → กฎบท 3 ในโค้ด) บท 3 · ลูกค้า ตาม 12 เชี่ยงแซ (หลักปี)",
    description:
      "ลักษณะลูกค้าที่ทายจากเชี่ยงแซของหลักปี (ราศีบนเทียบราศีล่าง) — บท 3 กล่อง 'ลูกค้า' · เนื้อ curated จาก 3.ลูกค้า 12 เชี่ยงแซ.docx",
    keyKind: "state",
    sourceFile: "3.ลูกค้า 12 เชี่ยงแซ.txt",
  },
  {
    key: "business_state",
    label: "(เลิกใช้ → กฎบท 3 ในโค้ด) บท 3 · ธุรกิจ ตาม 12 เชี่ยงแซ (หลักเดือน)",
    description:
      "ประเภทธุรกิจที่ทายจากเชี่ยงแซของหลักเดือน (ราศีบนเทียบราศีล่าง) — บท 3 กล่อง 'ธุรกิจ' · เนื้อ curated จาก 3.ธุรกิจ 12 เชี่ยงแซ.docx",
    keyKind: "state",
    sourceFile: "3.ธุรกิจ 12 เชี่ยงแซ.txt",
  },
  {
    key: "spending_state",
    label: "(เลิกใช้ → กฎบท 3 ในโค้ด) บท 3 · การใช้จ่าย ตาม 12 เชี่ยงแซ (ธาตุถ่ายเท 食傷)",
    description:
      "ลักษณะการใช้จ่ายที่ทายจากเชี่ยงแซของเสาที่ 'ธาตุถ่ายเท' (食傷) ของดิถีปรากฏ — บท 3 กล่อง 'การใช้จ่าย' · เนื้อ curated จาก 3.การใช้จ่าย 12 เชี่ยงแซ.docx",
    keyKind: "state",
    sourceFile: "3.การใช้จ่าย 12 เชี่ยงแซ.txt",
  },
  {
    key: "subordinate_60",
    label: "บท 10 · ลักษณะบริวาร 60 กะจื่อ (เสายาม)",
    description: "ลักษณะลูกน้องบริวารราย 60 กะจื่อ (ราศีบน+ล่างเสายาม) — บท 10 กล่อง 'ลักษณะบริวารตามพื้นดวง' (ระบบ matching)",
    keyKind: "ganzhi",
    sourceFile: "(กรอกในแอดมิน)",
  },
  {
    key: "health_by_element",
    label: "บท 13 · โรคตามธาตุ มาก/น้อย (5 ธาตุ × 2 = 10 ช่อง)",
    description:
      "โรค/จุดอ่อนสุขภาพเมื่อธาตุนั้นมาก/น้อยเกินไปในพื้นดวง — คีย์ '{ธาตุ}|มาก' / '{ธาตุ}|น้อย' เช่น 'ไม้|มาก' (แยกเนื้อมาก/น้อยคนละชุด) — บท 13 กล่อง 'โรคจากธาตุมาก/น้อย'",
    keyKind: "element",
    sourceFile: "(กรอกในแอดมิน)",
  },
  {
    key: "health_zoah",
    label: "บท 13 · สุขภาพเจ๊าะ (กะจื่อ/ดิถี × ตำแหน่งเสา)",
    description:
      "คำทำนายสุขภาพราย 'กะจื่อประจำเสา' และ 'ดิถีถ่ายเท' ตามตำแหน่งเสา — คีย์ '{กะจื่อ}@{เสา}' เช่น '甲申@ปี' และ '{ดิถี}→{ปลายทาง}@{เสา}' เช่น '甲→申@ปี' (ช่องว่าง = ยังไม่ขึ้นในหน้าอ่าน) — บท 13 กล่อง 'โรคจากเจ๊า/ผั่ว'",
    keyKind: "healthZoah",
    sourceFile: "(กรอกในแอดมิน)",
  },
  {
    key: "health_phua",
    label: "บท 13 · สุขภาพผั่ว (กะจื่อ/ดิถี × ตำแหน่งเสา)",
    description:
      "คำทำนายสุขภาพราย 'กะจื่อผั่ว (ก้านถ่ายเท/พิฆาตกิ่งใต้ตน)' และ 'ดิถีถ่ายเท' ตามตำแหน่งเสา — คีย์ '{กะจื่อ}@{เสา}' เช่น '甲午@ปี' และ '{ดิถี}→{ปลายทาง}@{เสา}' เช่น '甲→午@ปี' (ช่องว่าง = ยังไม่ขึ้นในหน้าอ่าน) — บท 13 กล่อง 'โรคจากเจ๊า/ผั่ว'",
    keyKind: "healthZoah",
    sourceFile: "(กรอกในแอดมิน)",
  },
  {
    key: "friend_true",
    label: "บท 8 · มิตรแท้ (ดิถี → ธาตุเดียวกัน × ตำแหน่งเสา)",
    description:
      "เฉลยมิตรแท้ราย 'ดิถีถ่ายเทหาก้าน/กิ่งธาตุเดียวกัน' ตามตำแหน่งเสา — คีย์ '{ดิถี}→{ปลายทาง}@{เสา}' เช่น '甲→甲@ปี' + คีย์เงื่อนไข '{ดิถี}|มิตรแย่ง' (โชว์แทนทั้งชุดเมื่อธาตุดิถี ≥3 ตัวในดวง รวมดิถี) — บท 8 กล่อง 'มิตรแท้'",
    keyKind: "healthZoah",
    sourceFile: "8.มิตรแท้-เฉลย.docx (friend-true.json)",
  },
  {
    key: "auspicious_by_element",
    label: "บท 14 · ของมงคลตามธาตุที่ดวงต้องการ (หมวด × ธาตุ)",
    description:
      "สี/เสื้อผ้า/เครื่องประดับ/กระเป๋าเงิน/รถ/สัตว์มงคล/ทิศ ตามธาตุที่ดวงต้องการ — คีย์ '{หมวด}|{ธาตุ}' เช่น 'รถ|ไฟ' (สัตว์มงคล/ทิศ รอซินแสเติม)",
    keyKind: "elementCategory",
    sourceFile: "บท14 สี/เสื้อผ้า/เครื่องประดับ/กระเป๋าเงิน/รถ 5 ธาตุ.txt",
  },
  {
    key: "deity_by_element",
    label: "บท 15 · องค์เทพตามธาตุ (หมวด × ธาตุ) — สำรอง",
    description:
      "องค์เทพรายธาตุ (คุ้มครอง) — สำรอง/อ้างอิง; บท 15 ใช้ deity_by_rasi (ราย 26 ราศี) เป็นหลักแล้ว",
    keyKind: "elementCategory",
    sourceFile: "บท15 องค์เทพคุ้มครอง 5 ธาตุ.txt",
  },
  {
    key: "deity_by_rasi",
    label: "บท 15 · องค์เทพราย 26 ราศี (ราศีบน/ล่าง/มุม)",
    description:
      "องค์เทพประจำราศี 26 ตัว (10 ราศีบน + 12 ราศีล่าง + 4 องค์มุม 乾坤巽艮) — บท 15 เลือกตามราศีที่ถือธาตุที่ต้องใช้ (คุ้มครอง/การงาน/โชคลาภ) + เชี่ยงแซดี · คีย์ = อักษรราศี เช่น '甲' '子' '乾'",
    keyKind: "rasi",
    sourceFile: "บท15 องค์เทพ 26 ราศี.txt",
  },
  {
    key: "health_advice_fixed",
    label: "บท 13 · ข้อเสนอแนะการดูแลรักษา (fix ทุกคน)",
    description:
      "ข้อเสนอแนะสุขภาพกลางที่ใช้กับทุกดวง (สุขภาพคือความมั่งคั่งที่แท้จริง...) — บท 13 กล่องข้อเสนอแนะ · คีย์เดียว 'ทุกคน'",
    keyKind: "fixed",
    sourceFile: "บท13 ข้อเสนอแนะทุกคน.txt",
  },
  {
    key: "colors_intro",
    label: "บท 14 · บทนำเรื่องสีมงคล (fix ทุกคน)",
    description:
      "บทนำ 'สีเบญจธาตุ' ที่ขึ้นต้นบท 14 เหมือนกันทุกดวง · คีย์เดียว 'ทุกคน'",
    keyKind: "fixed",
    sourceFile: "บท14 บทนำสีมงคล.txt",
  },
  {
    key: "wealth_advice_fixed",
    label: "(เลิกใช้ → กฎบท 3 ในโค้ด) บท 3 · ข้อเสนอแนะเรื่องโชคลาภ (fix ทุกคน)",
    description:
      "ข้อเสนอแนะการเงินกลางที่ใช้กับทุกดวง (วางแผน/วินัย/ลงมือทำ/คิดบวก) — บท 3 กล่องข้อเสนอแนะ · คีย์เดียว 'ทุกคน'",
    keyKind: "fixed",
    sourceFile: "บท3 ข้อเสนอแนะโชคลาภ.txt",
  },
  {
    key: "talent_advice_fixed",
    label: "บท 5 · ข้อเสนอแนะเรื่องพรสวรรค์ (fix ทุกคน)",
    description:
      "ข้อเสนอแนะพรสวรรค์กลาง (พรสวรรค์ + พรแสวง ต้องใช้ร่วมกัน) — บท 5 กล่องข้อเสนอแนะ · คีย์เดียว 'ทุกคน'",
    keyKind: "fixed",
    sourceFile: "บท5 ข้อเสนอแนะพรสวรรค์.txt",
  },
  {
    key: "family_advice_fixed",
    label: "บท 6 · ข้อเสนอแนะเรื่องครอบครัว (fix ทุกคน)",
    description:
      "ข้อเสนอแนะครอบครัวกลาง (ความกตัญญู 3 ข้อ) — บท 6 กล่องข้อเสนอแนะ · คีย์เดียว 'ทุกคน'",
    keyKind: "fixed",
    sourceFile: "บท6 ข้อเสนอแนะครอบครัว.txt",
  },
  {
    key: "love_advice_fixed",
    label: "บท 7 · ข้อเสนอแนะเรื่องคู่ครอง (fix ทุกคน)",
    description:
      "ข้อเสนอแนะชีวิตคู่กลาง (บริหารความสัมพันธ์ระยะยาว) — บท 7 กล่องข้อเสนอแนะ · คีย์เดียว 'ทุกคน'",
    keyKind: "fixed",
    sourceFile: "บท7 ข้อเสนอแนะคู่ครอง.txt",
  },
  {
    key: "benefactor_intro",
    label: "บท 4 · บทนำผู้อุปถัมภ์ (fix ทุกคน)",
    description: "บทนำที่ขึ้นต้นบท 4 เหมือนกันทุกดวง (กล่องภาพรวม) · คีย์เดียว 'ทุกคน'",
    keyKind: "fixed",
    sourceFile: "บท4 บทนำผู้อุปถัมภ์.txt",
  },
  {
    key: "talent_intro",
    label: "บท 5 · บทนำพรสวรรค์ (fix ทุกคน)",
    description: "บทนำที่ขึ้นต้นบท 5 เหมือนกันทุกดวง (กล่องภาพรวม) · คีย์เดียว 'ทุกคน'",
    keyKind: "fixed",
    sourceFile: "บท5 บทนำพรสวรรค์.txt",
  },
  {
    key: "family_intro",
    label: "บท 6 · บทนำครอบครัว (fix ทุกคน)",
    description: "บทนำที่ขึ้นต้นบท 6 เหมือนกันทุกดวง (กล่องภาพรวม) · คีย์เดียว 'ทุกคน'",
    keyKind: "fixed",
    sourceFile: "บท6 บทนำครอบครัว.txt",
  },
  {
    key: "love_intro",
    label: "บท 7 · บทนำคู่ครอง (fix ทุกคน)",
    description: "บทนำที่ขึ้นต้นบท 7 เหมือนกันทุกดวง (กล่องภาพรวม) · คีย์เดียว 'ทุกคน'",
    keyKind: "fixed",
    sourceFile: "บท7 บทนำคู่ครอง.txt",
  },
  {
    key: "partnership_intro",
    label: "บท 9 · บทนำหุ้นส่วน (fix ทุกคน)",
    description: "บทนำที่ขึ้นต้นบท 9 เหมือนกันทุกดวง (กล่องภาพรวม) · คีย์เดียว 'ทุกคน'",
    keyKind: "fixed",
    sourceFile: "บท9 บทนำหุ้นส่วน.txt",
  },
  {
    key: "turning_points_intro",
    label: "บท 12 · บทนำถนนชีวิต (วัยจร) (fix ทุกคน)",
    description: "บทนำที่ขึ้นต้นบท 12 เหมือนกันทุกดวง (กล่องภาพรวม) · คีย์เดียว 'ทุกคน'",
    keyKind: "fixed",
    sourceFile: "บท12 บทนำถนนชีวิต.txt",
  },
  {
    key: "health_intro",
    label: "บท 13 · บทนำสุขภาพ (fix ทุกคน)",
    description: "บทนำที่ขึ้นต้นบท 13 เหมือนกันทุกดวง (กล่องภาพรวม) · คีย์เดียว 'ทุกคน'",
    keyKind: "fixed",
    sourceFile: "บท13 บทนำสุขภาพ.txt",
  },
  {
    key: "luck_stars",
    label: "บท 12 · จำนวนดาวของวัยจร (ระบบดาวใหม่)",
    description:
      "ระดับดาวของแต่ละเชี่ยงแซในวัยจร (⭐ 1-5) — ใช้ติดป้ายดาวทุกช่วงวัยจร + คัด 'ช่วงวัยที่ดี' (5 ดาว) และ 'ช่วงที่ควรระวัง' (1 ดาว) · คีย์ = เชี่ยงแซ · เนื้อ = ⭐ ตามจำนวน",
    keyKind: "state",
    sourceFile: "บท12 จำนวนดาวของวัยจร.txt",
  },
  {
    key: "wallet_fengshui",
    label: "AI แชท · ฮวงจุ้ยกระเป๋าตังค์",
    description:
      "เคล็ดฮวงจุ้ยกระเป๋าเงิน (เรียกทรัพย์/จัดระเบียบ/สีถูกโฉลก/ฤกษ์เปลี่ยน/คำอธิษฐาน) — ความรู้ให้แชท AI ใช้ตอบ ไม่ผูกกับบทใน 15 หัวข้อ · คีย์เดียว 'ทุกคน'",
    keyKind: "fixed",
    sourceFile: "AI ฮวงจุ้ยกระเป๋าตังค์.txt",
  },
] as const;

export const NEWDATA_GROUP_KEYS = NEWDATA_GROUPS.map((g) => g.key);

export function getNewdataGroup(key: string): NewdataGroup | undefined {
  return NEWDATA_GROUPS.find((g) => g.key === key);
}
