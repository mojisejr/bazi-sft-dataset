// ฝั่งเซิร์ฟเวอร์ของคำตอบ: ใส่ตัวเลข เขียนคำเปรียบเทียบเองจากตัวเลขสองตัวที่อ่านมาจริง และหยุดสิ่งที่ไม่ได้อ่าน.
// ตัวกันเป็นรายการคำ คำที่พูดอีกแบบยังหลุดได้ — ประโยคที่เคยพลาดอยู่ใน tests/bdash-ask-guard.test.ts เพิ่มได้ที่นั่น.
import { show, type Figure, type Reading } from "./figures";

type Cited = { key: string; figure: Figure; reading: Reading };

/** คำที่เทียบ จัดอันดับ หรือบอกแนวโน้ม — Claude พิมพ์เองไม่ได้ ต้องให้คำสั่ง cmp / move / top / low เขียน */
const COMPARING = new RegExp(
  [
    "(สูง|ต่ำ|มาก|น้อย|เยอะ|ดี|แย่|แพง|ถูก|เร็ว|ช้า|หนัก|เบา|บ่อย|คึกคัก|เงียบ|เหนือ|เก่ง|แรง|นิยม|ใหญ่|เล็ก|แน่น|คุ้ม)(กว่า|(ที่)?สุด|ขึ้น|ลง)",
    "เพิ่มขึ้น|ลดลง|(?<!รวม)เพิ่มจาก|ลดจาก|โตขึ้น|เติบโต|หดตัว|(?<!ข้อ)ตกลง(?!กัน|แชร์|กับ)|ร่วง|พุ่ง|ดิ่ง|กระโดด|แซง",
    "(?<![ก-๙])นำ(?=\\s|อยู่|หน้า)|รองลงมา|ถัดมา|รองจาก|ตามมาด้วย|อันดับ",
    "เท่าเดิม|เท่ากัน|เท่ากับ|ไม่ต่าง|ไม่ตก|ไม่ได้(น้อย|มาก|เยอะ|สูง|ต่ำ|ดี|แย่|ตก|ลด|เพิ่ม|โต|ร่วง|พุ่ง|หาย)|ใกล้เคียงกัน|พอๆ ?กัน|พอ ๆ กัน|สูสี|คงที่|ทรงตัว",
    "เป็นสองเท่า|เท่าตัว|ส่วนใหญ่|เกินครึ่ง|ครึ่งหนึ่ง|แนวโน้ม|ขาขึ้น|ขาลง|ต่างกัน(มาก|เยอะ|นิดเดียว|เล็กน้อย|ชัด)",
  ].join("|"),
  "g",
);

/** "บอกไม่ได้ว่าเพิ่มขึ้นไหม" คือบอกว่าไม่รู้ ไม่ใช่ข้อสรุป */
const UNSURE = /(บอก|สรุป|เทียบ|ยืนยัน|ตอบ|ฟันธง|พูด|ชี้|รู้|ตัดสิน)[^\n.]{0,14}(ไม่ได้|ไม่ออก|ไม่พอ)|(ไม่มีข้อมูล|ไม่รู้|ไม่ทราบ|ยังไม่พอ|ไม่มีตัวเลข)/;

const MONTHS = "(?:ม\\.ค\\.|ก\\.พ\\.|มี\\.ค\\.|เม\\.ย\\.|พ\\.ค\\.|มิ\\.ย\\.|ก\\.ค\\.|ส\\.ค\\.|ก\\.ย\\.|ต\\.ค\\.|พ\\.ย\\.|ธ\\.ค\\.)";
const PRIVATE = /[\w.+-]+@[\w-]+\.\w|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/i;
const FEW = " (จำนวนน้อย ยังสรุปไม่ได้)";

const daysOf = (r: Reading): number => (Date.parse(r.to) - Date.parse(r.from)) / 86_400_000 + 1;
const rangeOf = (r: Reading): string => String(r.figures.range?.value ?? "");
/** ตัวเลขของวันเดียวในเครื่องมือรายวัน เทียบกับค่าเฉลี่ยต่อวันได้ */
const isOneDay = (key: string): boolean => /_\d{4}-\d\d-\d\d$|_best$|_worst$/.test(key);

export type Checked = { text: string; problems: string[] };

export function checkAnswer(answer: string, readings: readonly Reading[]): Checked {
  const problems: string[] = [];
  const text = answer
    .replace(/\[\[(.+?)\]\]/g, (_, inside: string) => fill(inside, readings, problems))
    .replace(/(\d) (\S+) \2(?=\s|$)/g, "$1 $2"); // Claude พิมพ์หน่วยซ้ำต่อจากตัวเลขที่มีหน่วยแล้ว
  problems.push(...typedNumbers(answer, readings), ...typedComparisons(answer));
  if (/\[\[|\]\]/.test(text)) problems.push("วงเล็บอ้างตัวเลขไม่ครบคู่");
  if (PRIVATE.test(text)) problems.push("มีข้อมูลรายคน");
  return { text, problems };
}

function cite(raw: string, readings: readonly Reading[], problems: string[]): Cited | null {
  const m = raw.trim().match(/^(r\d+)\.(.+)$/);
  const reading = m ? readings.find((r) => r.ref === m[1]) : undefined;
  const figure = m && reading && Object.hasOwn(reading.figures, m[2]) ? reading.figures[m[2]] : undefined;
  if (!m || !reading || !figure) {
    problems.push(`ไม่ได้อ่านตัวเลขนี้: ${raw}`);
    return null;
  }
  return { key: m[2], figure, reading };
}

function fill(inside: string, readings: readonly Reading[], problems: string[]): string {
  const stop = (why: string): string => {
    problems.push(`${why}: ${inside}`);
    return "?";
  };
  const m = inside.match(/^(pct|diff|div|sum|cmp|move|top|low|rank|say):(.+)$/);
  if (!m) {
    const one = cite(inside, readings, problems);
    return one ? show(one.figure.value, one.figure.unit) : "?";
  }
  const [, op, args] = m;
  const found = args.split(",").map((a) => cite(a, readings, problems));
  if (found.some((x) => !x)) return "?";
  const cited = found as Cited[];
  const first = cited[0];
  if (op === "say") return `${first.figure.label}: ${show(first.figure.value, first.figure.unit)}`;

  if (cited.some((x) => typeof x.figure.value !== "number")) return stop("ไม่ใช่ตัวเลข");
  if (cited.length < 2) return stop("ต้องมีอย่างน้อยสองตัว");
  const v = cited.map((x) => x.figure.value as number);
  const units = new Set(cited.map((x) => (isOneDay(x.key) ? `${x.figure.unit}/วัน` : (x.figure.unit ?? ""))));

  if (op === "pct" || op === "div") {
    if (v[1] === 0) return "คำนวณไม่ได้";
    return op === "pct" ? show((v[0] / v[1]) * 100, "%") : show(v[0] / v[1], first.figure.unit);
  }
  if (units.size > 1) return stop("คนละหน่วย ใช้ด้วยกันไม่ได้");
  if (op === "sum") return show(v.reduce((a, b) => a + b, 0), first.figure.unit);
  if (op === "diff") return show(Math.abs(v[0] - v[1]), first.figure.unit);
  return compare(op, cited, v, [...units][0], stop);
}

/** น้อยกว่า 10 = ยังสรุปไม่ได้ · ค่าเฉลี่ย "… (28 วัน)" นับเป็นจำนวนจริงทั้งช่วง ไม่ใช่ต่อวัน */
const few = (cited: Cited[]): string => {
  const counts = cited.map((x) => (x.figure.value as number) * Number(/\((\d+) วัน\)$/.exec(x.figure.label)?.[1] ?? 1));
  return Math.max(...counts) < 10 ? FEW : "";
};
const sameReading = (cited: Cited[]): boolean => new Set(cited.map((x) => x.reading.ref)).size === 1;
/** "สมาชิกสะสมถึง 1 ธ.ค. 69" กับ "…ถึง 29 ธ.ค. 69" และ "เฉลี่ยต่อวัน (6 วัน)" กับ "(30 วัน)" คือตัวเลขเดียวกันของคนละช่วง */
const metric = (label: string): string => label.replace(/ถึง \d{1,2} \S+ \d{2}$| \(\d+ วัน\)$/, "");
/** ยอดรวมของช่วงที่มีวันนี้ เทียบกับช่วงที่จบแล้ว จะดูน้อยกว่าจริง */
const unfinished = (cited: Cited[], isTotal: boolean): string => (isTotal && new Set(cited.map((x) => Boolean(x.reading.open))).size > 1 ? " (ช่วงใหม่รวมวันนี้ที่ยังไม่จบวัน)" : "");
const side = (cited: Cited[], i: number): string => {
  const x = cited[i];
  const name = metric(cited[0].figure.label) === metric(cited[1].figure.label) ? "" : `${x.figure.label} `;
  return `${name}${show(x.figure.value, x.figure.unit)}${sameReading(cited) ? "" : ` (${rangeOf(x.reading)})`}`;
};

/** วลีของ cmp / move / top / low / rank และเงื่อนไขร่วมของการเทียบทุกแบบ */
function compare(op: string, cited: Cited[], v: number[], unit: string, stop: (why: string) => string): string {
  if (cited.some((x) => x.figure.partial)) return "เทียบไม่ได้ เพราะข้อมูลไม่ครบช่วง";
  const same = sameReading(cited);
  const lengths = cited.map((x) => daysOf(x.reading));
  const isTotal = !/[/%]/.test(unit) && !cited.every((x) => /ตอนนี้/.test(x.figure.label));
  if (!same && isTotal && Math.max(...lengths) !== Math.min(...lengths)) return stop("ยอดรวมจากช่วงที่ยาวไม่เท่ากัน ให้ใช้ตัวเฉลี่ยต่อวันหรือเลือกช่วงให้เท่ากัน");

  if (op === "top" || op === "low") {
    const target = op === "top" ? Math.max(...v) : Math.min(...v);
    const names = cited.filter((x) => x.figure.value === target).map((x) => x.figure.label + (same ? "" : ` (${rangeOf(x.reading)})`));
    return `${op === "top" ? "มากที่สุด" : "น้อยที่สุด"}ใน ${cited.length} อย่างที่เทียบคือ ${names.join(" และ ")} ${show(target, cited[0].figure.unit)}${unfinished(cited, isTotal)}${few(cited)}`;
  }
  if (op === "rank") {
    if (!same) return stop("rank ใช้กับตัวเลขของช่วงเดียวกัน");
    const sorted = [...cited].sort((a, b) => (b.figure.value as number) - (a.figure.value as number));
    return `เรียงจากมากไปน้อย: ${sorted.map((x) => `${x.figure.label} ${show(x.figure.value, x.figure.unit)}`).join(" · ")}${few(cited)}`;
  }
  if (cited.length !== 2) return stop("เทียบได้ครั้งละสองตัว");
  const heading = metric(cited[0].figure.label) === metric(cited[1].figure.label) ? `${metric(cited[0].figure.label)}: ` : "";
  if (op === "cmp") return `${heading}${side(cited, 0)} ${v[0] > v[1] ? "มากกว่า" : v[0] < v[1] ? "น้อยกว่า" : "เท่ากับ"} ${side(cited, 1)}${unfinished(cited, isTotal)}${few(cited)}`;
  if (same) return stop("move ใช้กับสองช่วงเวลา ถ้าอยู่ช่วงเดียวกันให้ใช้ cmp");
  if (metric(cited[0].figure.label) !== metric(cited[1].figure.label)) return stop("move ต้องเป็นตัวเลขเดียวกันของสองช่วง");
  if (cited[0].reading.from < cited[1].reading.from) return stop("move ต้องใส่ช่วงใหม่ก่อน แล้วตามด้วยช่วงเก่า");
  const [now, before] = v;
  const change = now === before ? "ไม่เปลี่ยน" : `${now > before ? "เพิ่มขึ้น" : "ลดลง"}${before ? ` ${show(Math.abs((now - before) / before) * 100, "%")}` : ""}`;
  return `${heading}${change} จาก ${side(cited, 1)} เป็น ${side(cited, 0)}${unfinished(cited, isTotal)}${few(cited)}`;
}

/** ข้อความที่ Claude พิมพ์เอง: เอาตัวอ้าง วันที่ และจำนวนวันออก เหลือเฉพาะที่ต้องตรวจ */
function typedText(answer: string): string {
  return answer
    .replace(/(สูงสุด|ต่ำสุด)(?=\s*(คือ|:)?\s*\[\[r\d+\.\w+_(best|worst)(_day)?\]\])/g, (word, _w, _sep, end) => ((word === "สูงสุด") === (end === "best") ? "◇" : word))
    .replace(/\[\[.+?\]\]/g, "▢")
    .replace(new RegExp(`\\d{1,2}(?= ?${MONTHS})`, "g"), "◇")
    .replace(/วันที่ \d{1,2}(?!\d)/g, "◇")
    .replace(/\d{1,3} ?(วัน(?!ละ)|เสาร์|อาทิตย์(?!ละ)|สัปดาห์)(?=ล่าสุด|เต็ม|ก่อน|แรก|นับ|ที่|\s|\)|:|$)/g, "◇")
    .replace(/^\s*\d[).]\s/gm, "")
    .replace(/(ช่วง|วัน|ยาว|ความยาว)(ที่)?(ยาว)?(ไม่)?เท่ากัน/g, "◇");
}

function typedNumbers(answer: string, readings: readonly Reading[]): string[] {
  // ชื่อที่มีตัวเลขปน เช่นชื่อโค้ด พิมพ์ได้ถ้าเครื่องมือส่งชื่อนั้นมาจริง
  const known = JSON.stringify(readings.map((r) => r.figures));
  const typed = (typedText(answer).match(/[A-Za-z0-9๐-๙]*[0-9๐-๙]+[A-Za-z0-9]*/g) ?? []).filter((w) => !(/[A-Za-z]/.test(w) && known.includes(w)));
  return typed.length ? [`พิมพ์ตัวเลขเอง: ${typed.join(" ")}`] : [];
}

function typedComparisons(answer: string): string[] {
  const out: string[] = [];
  for (const line of typedText(answer).split(/\n|(?<=[ก-๙]) (?=แต่|ส่วน|และ)/)) {
    const words = line.match(COMPARING);
    if (!words) continue;
    const unsure = line.match(UNSURE);
    if (unsure && (unsure.index ?? 0) < line.search(COMPARING)) continue;
    out.push(`พิมพ์คำเปรียบเทียบเอง: ${[...new Set(words)].join(" ")} (ให้ใช้ cmp, move, top, low หรือ say แทน หรือเขียนใหม่)`);
  }
  return out;
}
