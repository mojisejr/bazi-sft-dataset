// วันที่ "เจาะจง" ที่ผู้ใช้พิมพ์ถามในแชต → ISO (ค.ศ.) เพื่อดึงคะแนนจริงของวันนั้นจาก man-vs-day.
// ไม่มีตัวนี้ ปฏิทินที่แนบให้ LLM มีแค่วันนี้/พรุ่งนี้/วันเด่น — ถามวันอื่นแล้วโมเดลไม่มีเลขจริงให้อ้าง.
// ฟังก์ชันล้วน ไม่แตะเครื่องคำนวณ. วันนี้ = วันตามเวลาไทย (container รันเป็น UTC).

const MAX_ASKED_DATES = 5;
const DAY_MS = 86_400_000;
/** ไม่ระบุปี และวันนั้นเพิ่งผ่านไปไม่เกินนี้ = หมายถึงวันที่เพิ่งผ่าน; เกินกว่านี้ = ปีหน้า */
const RECENT_PAST_DAYS = 31;

/** ชื่อย่อจบด้วยจุด หรือไม่มีตัวอักษรไทยต่อท้าย ("5 สค" ใช่ · "5 สคริปต์" ไม่ใช่) */
const ABBR_END = "(?:\\.|(?![ก-๎]))";

const MONTHS: ReadonlyArray<readonly [string, number]> = [
  [`มกราคม|มกรา|ม\\.?ค${ABBR_END}`, 1],
  [`กุมภาพันธ์|กุมภา|ก\\.?พ${ABBR_END}`, 2],
  [`มีนาคม|มีนา|มี\\.?ค${ABBR_END}`, 3],
  [`เมษายน|เมษา|เม\\.?ย${ABBR_END}`, 4],
  [`พฤษภาคม|พฤษภา|พ\\.?ค${ABBR_END}`, 5],
  [`มิถุนายน|มิถุนา|มิ\\.?ย${ABBR_END}`, 6],
  [`กรกฎาคม|กรกฎา|ก\\.?ค${ABBR_END}`, 7],
  [`สิงหาคม|สิงหา|ส\\.?ค${ABBR_END}`, 8],
  [`กันยายน|กันยา|ก\\.?ย${ABBR_END}`, 9],
  [`ตุลาคม|ตุลา|ต\\.?ค${ABBR_END}`, 10],
  [`พฤศจิกายน|พฤศจิกา|พ\\.?ย${ABBR_END}`, 11],
  [`ธันวาคม|ธันวา|ธ\\.?ค${ABBR_END}`, 12],
];
const MONTH_ALT = MONTHS.map(([alt]) => alt).join("|");
const DAY_LIST = "\\d{1,2}(?:\\s*(?:,|-|–|ถึง|และ|กับ|หรือ)\\s*\\d{1,2})*";

const NAMED_RE = new RegExp(
  `(?<!\\d)(${DAY_LIST})\\s*(?:เดือน\\s*)?(${MONTH_ALT})(?:\\s*(?:ปี|พ\\.ศ\\.|ค\\.ศ\\.)?\\s*(\\d{4}|[6-9]\\d)(?!\\d|\\s*(?:%|บาท|โมง|นาที|คน|ปี)))?`,
  "g",
);
const ISO_RE = /(?<!\d)(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/g;
const SLASH_RE = /(?<![\d/])(\d{1,2})\/(\d{1,2})\/(\d{4}|[6-9]\d)(?![\d/])/g;
const BARE_DAY_RE = /วันที่\s*(\d{1,2})(?!\d|\s*[/:.]\s*\d)/g;
// "ศุกร์นี้" · "วันอาทิตย์หน้า" · "เสาร์อาทิตย์นี้" — "อาทิตย์นี้/อาทิตย์หน้า" ที่ไม่มีคำว่า "วัน" แปลว่าสัปดาห์ จึงไม่อ่านเป็นวัน
const WEEKDAY_RE =
  /(เสาร์\s*(?:-|และ|กับ)?\s*(?:วัน)?อาทิตย์|วันอาทิตย์|จันทร์|อังคาร|พุธ|พฤหัส(?:บดี)?|ศุกร์|เสาร์)\s*(นี้|หน้า|ที่จะถึง)/g;
const WEEKDAYS: ReadonlyArray<readonly [RegExp, number]> = [
  [/จันทร์/, 0], [/อังคาร/, 1], [/พุธ/, 2], [/พฤหัส/, 3], [/ศุกร์/, 4], [/เสาร์/, 5], [/อาทิตย์/, 6], // จันทร์ = 0
];
/** วันเกิดที่ผู้ใช้เล่ามา ไม่ใช่วันที่ถาม */
const BIRTH_BEFORE_RE = /เกิด\s*(?:เมื่อ|ใน|ตรง)?\s*(?:วัน[ก-๎]*)?\s*$/;

export type CivilDate = { y: number; m: number; d: number };

/** วันตามเวลาไทยของจังหวะ `now` ไม่ว่า server ตั้งเขตเวลาไว้อย่างไร */
export function bangkokToday(now: Date): CivilDate {
  const t = new Date(now.getTime() + 7 * 3_600_000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

export function isoOf({ y, m, d }: CivilDate): string {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const THAI_MONTHS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];

/**
 * "2027-01-18" → "18 มกราคม 2570" · "2027-01" → "มกราคม 2570".
 * ทุกวันที่ที่ส่งให้โมเดลต้องผ่านตัวนี้: ส่ง ค.ศ. ไปแล้วโมเดลแปลงเป็น พ.ศ. เองผิด (ซินแสนุ้ย 2026-12-29:
 * ถาม "เดือนหน้า" แล้วเสี่ยวมู่ตอบ "มกราคม 2567").
 */
export function thaiDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !THAI_MONTHS[m - 1]) return iso;
  return `${d ? `${d} ` : ""}${THAI_MONTHS[m - 1]} ${y + 543}`;
}

export function addDays({ y, m, d }: CivilDate, days: number): CivilDate {
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

function isReal({ y, m, d }: CivilDate): boolean {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** "2570" / "70" → 2027 · "2027" → 2027 */
function toCeYear(raw: string): number {
  const n = Number(raw);
  if (raw.length === 2) return 2500 + n - 543;
  return n >= 2400 ? n - 543 : n;
}

function monthOf(name: string): number {
  return MONTHS.find(([alt]) => new RegExp(`^(?:${alt})$`).test(name))![1];
}

/** ไม่ระบุปี → ปีนี้ เว้นแต่ผ่านไปนานแล้ว = ปีหน้า */
function guessYear(today: CivilDate, m: number, d: number): number {
  const ago = (Date.UTC(today.y, today.m - 1, today.d) - Date.UTC(today.y, m - 1, d)) / DAY_MS;
  return ago > RECENT_PAST_DAYS ? today.y + 1 : today.y;
}

/** วันที่ถามเจาะจง เรียงตามที่ปรากฏ ไม่ซ้ำ สูงสุด 5 วัน และอยู่ในช่วงปีก่อน–สองปีข้างหน้า */
export function askedDates(message: string | null | undefined, now: Date = new Date()): string[] {
  if (!message) return [];
  let text = message.replace(/[๐-๙]/g, (c) => String(c.charCodeAt(0) - 0x0e50));
  const today = bangkokToday(now);
  const found: Array<{ at: number; date: CivilDate }> = [];

  // อ่านแล้วลบออก (แทนด้วยช่องว่างยาวเท่าเดิม) เพื่อไม่ให้แบบถัดไปอ่านตัวเลขชุดเดิมซ้ำ
  const take = (re: RegExp, read: (m: RegExpExecArray) => CivilDate[]) => {
    const source = text;
    for (const match of source.matchAll(re)) {
      const at = match.index;
      if (!BIRTH_BEFORE_RE.test(source.slice(0, at))) {
        for (const date of read(match as RegExpExecArray)) found.push({ at, date });
      }
      text = text.slice(0, at) + " ".repeat(match[0].length) + text.slice(at + match[0].length);
    }
  };

  take(ISO_RE, (m) => [{ y: toCeYear(m[1]), m: Number(m[2]), d: Number(m[3]) }]);
  take(SLASH_RE, (m) => [{ y: toCeYear(m[3]), m: Number(m[2]), d: Number(m[1]) }]);
  take(NAMED_RE, (m) => {
    const month = monthOf(m[2]);
    return expandDays(m[1]).map((d) => ({ y: m[3] ? toCeYear(m[3]) : guessYear(today, month, d), m: month, d }));
  });
  take(BARE_DAY_RE, (m) => {
    // "วันที่ 19" เฉย ๆ = วันที่ 19 ที่จะถึง (เดือนนี้ถ้ายังไม่ผ่าน ไม่งั้นเดือนหน้า)
    const d = Number(m[1]);
    const next = today.m === 12 ? { y: today.y + 1, m: 1 } : { y: today.y, m: today.m + 1 };
    return [d >= today.d ? { y: today.y, m: today.m, d } : { ...next, d }];
  });
  take(WEEKDAY_RE, (m) => {
    // "นี้/ที่จะถึง" = ครั้งถัดไป (นับวันนี้ด้วย) · "หน้า" = วันนั้นของสัปดาห์หน้า (สัปดาห์เริ่มวันจันทร์)
    const todayIndex = (new Date(Date.UTC(today.y, today.m - 1, today.d)).getUTCDay() + 6) % 7;
    return WEEKDAYS.filter(([re]) => re.test(m[1])).map(([, index]) =>
      addDays(today, m[2] === "หน้า" ? 7 - todayIndex + index : (index - todayIndex + 7) % 7));
  });
  take(/มะรืน/g, () => [addDays(today, 2)]);

  const dates = found
    .sort((a, b) => a.at - b.at)
    .map((f) => f.date)
    .filter((c) => isReal(c) && c.y >= today.y - 1 && c.y <= today.y + 2)
    .map(isoOf);
  return [...new Set(dates)].slice(0, MAX_ASKED_DATES);
}

/** "19" · "19, 20 และ 25" · "19-21" (ช่วง → ทุกวันในช่วง) */
function expandDays(list: string): number[] {
  const out: number[] = [];
  let prevEnd = 0;
  for (const m of list.matchAll(/\d{1,2}/g)) {
    const day = Number(m[0]);
    const joiner = list.slice(prevEnd, m.index);
    const last = out[out.length - 1];
    if (/-|–|ถึง/.test(joiner) && last !== undefined) {
      for (let d = last + 1; d < day; d += 1) out.push(d);
    }
    out.push(day);
    prevEnd = m.index + m[0].length;
  }
  return out;
}
