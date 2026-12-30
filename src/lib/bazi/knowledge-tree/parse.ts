/**
 * แปลงไฟล์ต้นไม้ → ใบความรู้ที่แชทใช้ได้. PURE (ไม่อ่านไฟล์เอง) — สคริปต์นำเข้าเป็นผู้ป้อน path+เนื้อ.
 *
 * คัดออก: สารบัญ/README · ตำราผูกดวง (ข้อมูลเฉพาะดวงมาจาก engine เท่านั้น) · คาถา/บทสวด (ซินแสห้ามแก้ถ้อยคำ
 * แต่แชทเรียบเรียงใหม่เสมอ) · เรื่องอภิญญา/ร่างทรง · ลงทุน · เนื้อที่เหมารวมเพศหรือชวนกดดันคน.
 */
import { BRANCH_BY_PREFIX, type TreeLeaf, type TreeLens, type TreeTier, type TreeUse } from "@/lib/bazi/knowledge-tree/types";

const EXCLUDE: readonly RegExp[] = [
  /(^|\/)(README|SKILL)[^/]*$/i,
  /สารบัญ/,
  // กิ่งซินแส: เก็บเฉพาะที่ allow ไว้ใน SINSAE_KEEP
  /คำอธิษฐานและบทสวด\/(?!การอธิษฐานพิเศษเมื่อดวงตก|สวดมนต์พลิกชีวิต|ความเชื่อของเจ้าของ)/,
  /คาถา|บทบูชา|อธิษฐานได้108|ชินบัญชร/,
  /อภิญญา|ครูบาอาจารย์\/|ร่างทรง|ปรโลกจีน|ทิ้งกระจาด|มรณานุสติ|ธูปแบบจีน24แบบ|ฮู้_ยันต์|สังขารพระ|ค่าครู/,
  /วิชชาธรรมกาย|ทิพจักขุ|วิชชา3|ความรู้3ยาม|ญาณ7/,
  /M3_ลงทุน|การลงทุนทั่วไป|สายดาร์ก|ผู้หญิง5ประเภท|10กฎเหล็กของผู้ชาย|กฎเหล็กของมนุษย์|กฎลับของธรรมชาติมนุษย์/,
  /ผื่นคัน|แผนที่พลังงานช่องท้อง|ศาสตร์แห่งมุทรา/,
];

const SINSAE_KEEP: readonly RegExp[] = [
  /จรรยาและวิถีซินแส\/(?!.*(จรรยาบรรณ|แนวทางเรียน|ผู้ที่เรียน))/,
  /ดวงชะตา\/(3วิเศษ|ชีวิตดีต้องครบ10อย่าง|คู่มือปีมะแม|ชงไม่เคย|ปีชง_ความรู้8ข้อ|แก้ชงวิถี|แนวโน้ม12นักษัตร|ปราณทรัพย์|อุดรอยรั่ว)/,
  /ธาตุ5\/(ทำบุญ|พัฒนานิสัย)/,
  /ต้นเดิม_Funqi\/(110-|13-|14-|23-|25-|32-)/,
];

/** เนื้อที่ฟังแล้วเหมือนโทษคนถาม หรือเป็นความรู้พิธี/ตำนาน — ไม่หยิบมาปลอบใจ ใช้เฉพาะตอนถามตรง ๆ */
const KNOW_ONLY: readonly RegExp[] = [
  /รู้จักตัวตน\/MBTI/, // หยิบเมื่อผู้ใช้พูดถึง MBTI เท่านั้น (select.ts)
  /ความเชื่อจีนและพิธีกรรม\/(?!คำสอนจี้กง)/,
  /พราหมณ์ฮินดู/,
  /ผลของกรรมเก่า|ผิดศีล|อกุศลกรรม|31ภพภูมิ|ทวิกาย|บุพกรรม|สันดาน|เจ้ากรรมนายเวร/,
  /ศีล5xธาตุ5/,
  /ลักษณะของผู้ที่มีบุญรักษา/, // มีข้อที่ไม่ควรพูดกับคนกำลังทุกข์
  /สาเหตุของโรค|80เปอร์เซ็นต์ของโรค|ระบบทางเดินอาหาร|3จิต7วิญญาณ|นาฬิกาชีวิต/,
  /ดวงชะตา\//,
  /สมถะวิปัสสนา|แก้หนี้แลกเหรียญ|เบิกบุญ|สร้างสง่าราศี/,
  // หลักธรรมแบบรายการ/อานิสงส์/ชวนปฏิบัติ — ไม่ใช่เนื้อปลอบใจ
  /ดอกไม้บูชาพระ|ถวายดอกไม้|ปล่อยสัตว์|8สัญญาณคนมีบุญ|คน7ประเภท|บุญกิริยาวัตถุ|บารมี10|มงคล38|เพิ่มพลังบุญ|วิธีแก้ไขดวงชะตา/,
  /12เหตุผลที่เข้าไม่ถึง|ข้ออ้างไม่นั่งสมาธิ|พบพุทธศาสนาอย่าขี้เกียจ|บุญกลั่นเป็นบารมี|ศูนย์กลางกาย|ภาวนาต้องลงมือ|อย่าชูงวง|พันธนสูตร/,
  /內觀經|มหาสัมภวะ|พรห้าประการ|กินเจ|เห้งเจีย|นายหน้า/,
  // วิถีซินแสที่เป็นเรื่องอาชีพหมอดู
  /วิบากกรรมของหมอดู|หมอดู_หมอผี|อู่ซู่|วิชาห้าสาขา|ความอันตรายของหมอดู|วิถีแห่งการดูดวง|บทบาทของซินแส|ถี่และย่ง|คุณธรรมและสี่ขอบเขต/,
];

/** หัวข้อย่อยที่ตัดออกจากใบรวม (ท่ามุทรา / เรื่องเล่าที่จบด้วยความตาย / รายการอ้างอิง) */
const DROP_SECTION = /มุทรา|魚玄機|อวี๋เสวียนจี|^#+\s*แหล่ง(ที่มา|อ้างอิง)\s*$/;

function dropSections(body: string): string {
  let dropping = 0;
  return body
    .split("\n")
    .filter((line) => {
      const level = line.match(/^(#{1,6})\s/)?.[1].length ?? 0;
      if (level && (!dropping || level <= dropping)) dropping = DROP_SECTION.test(line) ? level : 0;
      return !dropping;
    })
    .join("\n");
}

const TAO = /\/เต๋า\/|เต๋า|คำสอนจี้กง|เซน|จักรวาล_ฟ้าดิน|คล้อยตามฟ้า|WabiSabi|ปลาคืออิม|สุภาษิตจีน|ปัญญาชาจีน/;
const BUDDHA = /พุทธศาสนา\/|พุทธ|พันธนสูตร|บุญ|กรรม|พระโอวาท|ข้อคิดทางธรรม/;

/** ใบที่ซินแสระบุเองว่าไม่ใช่วิชาของตน (เช่น MBTI ที่ค้นจากเว็บ) → ชั้นความรู้รอบตัว ไม่ใช่คำสอน */
const NOT_OWN_TEACHING = /ไม่ใช่วิชา(?:หรือคำสอน)?ของเจ้าของ/;

const LONG_BODY = 6000;
const NUMBERED_TITLE = /^\d{1,2}[.)]\s+(\S.{0,110})$/gm;
/** ใบยาวที่แบ่งด้วยเลขข้ออย่างเดียว → ยกเลขข้อเป็นหัวข้อ ให้ทุกท่อนรู้ว่าอยู่ใต้ข้อไหน */
function numberedToHeadings(body: string): string {
  if (body.length < LONG_BODY || /^#{1,6}\s/m.test(body) || (body.match(NUMBERED_TITLE)?.length ?? 0) < 10) return body;
  return body.replace(NUMBERED_TITLE, "## $1");
}

export function tierOf(raw: string): TreeTier {
  if (raw.startsWith("owner_general")) return "general";
  if (raw.startsWith("reference")) return "reference";
  if (raw.startsWith("funqi")) return "funqi";
  return "owner";
}

export function lensOf(path: string): TreeLens | null {
  const prefix = path.slice(0, 2);
  if (TAO.test(path)) return "tao";
  if (prefix === "04" && BUDDHA.test(path)) return "buddha";
  if (prefix === "09" || prefix === "01") return "mindset";
  return null;
}

export function leafUse(path: string): TreeUse | null {
  if (path.startsWith("02")) {
    if (!SINSAE_KEEP.some((rx) => rx.test(path))) return null;
  }
  if (EXCLUDE.some((rx) => rx.test(path))) return null;
  return KNOW_ONLY.some((rx) => rx.test(path)) ? "know" : "counsel";
}

const DROP_LINE: readonly RegExp[] = [
  /^>/, // กิ่ง/วันที่/ที่มา
  /^\s*(ดูเพิ่ม|ข้ามไป|ที่มา|เครดิต|Cr\.?|Line ID)\s*[:：]/i,
  /ใช้กับงาน|\*\*จุดต่าง|\*\*ความคืบหน้า|เรียงจากชุดแรกไปชุดหลัง|ไฟล์ต้นฉบับ|ไฟล์หมายเลข|ไบต์\)/,
  /^\s*[-*]?\s*ซ้ำ\s.*ชุด/,
  /https?:\/\/|line\s?@|facebook|กดติดตาม|กดไลก์|แชร์โพสต์/i,
  /โชค\s*3\s*ชั้น/, // ซินแสห้ามใช้ (ยังไม่ยืนยัน)
  /เจ้าของ(สั่ง|เลือก)|(ของ|โดย) Claude/, // หมายเหตุการทำงานในไฟล์ ไม่ใช่ความรู้
  /^-{3,}\s*$/,
];

/** ล้างบรรทัดกำกับ/เครดิต/ลิงก์ — เหลือแต่เนื้อความรู้ */
export function cleanBody(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => !DROP_LINE.some((rx) => rx.test(line)))
    .map((line) =>
      line
        .replace(/〔[^〕]*〕/g, "")
        .replace(/\((?:โพสต์|Cr\.)[^)]*\)/g, "")
        .replace(/—\s*เก็บเฉพาะส่วนต่าง/g, "")
        .replace(/\s*[([][^()[\]]*Claude[^()[\]]*[)\]]/g, "")
        .replace(/\s*\[\d{1,2}\](?!\()/g, "")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .replace(/\*\*/g, "")
        .trimEnd(),
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function titleOf(path: string, body: string): string {
  const h1 = body.match(/^#\s+(.+)$/m)?.[1]?.trim();
  if (h1) return h1;
  return path.split("/").pop()!.replace(/\.(md|txt)$/, "").replace(/^\d+-/, "").replace(/[_-]+/g, " ").trim();
}

const MIN_BODY = 120;

/** ไฟล์ 1 ไฟล์ → ใบ 1 ใบ (null = ไม่นำเข้า) */
export function parseLeaf(path: string, raw: string, tier: string): TreeLeaf | null {
  const id = path.replace(/\\/g, "/").normalize("NFC");
  if (!/\.(md|txt)$/.test(id)) return null;
  const branch = BRANCH_BY_PREFIX[id.slice(0, 2)];
  const use = branch ? leafUse(id) : null;
  if (!branch || !use) return null;
  const cleaned = cleanBody(raw);
  const title = titleOf(id, cleaned);
  const body = numberedToHeadings(dropSections(cleaned.replace(/^#\s+.+\n?/, "")).trim());
  if (body.length < MIN_BODY) return null;
  const own = tierOf(tier);
  return { id, branch, title, tier: own === "owner" && NOT_OWN_TEACHING.test(raw) ? "general" : own, use, lens: lensOf(id), body };
}
