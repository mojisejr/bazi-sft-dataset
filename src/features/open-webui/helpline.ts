/** เบอร์ช่วยเหลือในคำตอบแชท: ระบบคุมให้ถูก ไม่ปล่อยให้โมเดลพิมพ์ตกหล่น */
const SAMARITANS = "02-113-6789";
const HELPLINE_LINE = `สายด่วนสุขภาพจิต 1323 (โทรฟรี 24 ชม.) หรือสะมาริตันส์ ${SAMARITANS} ถ้าอยู่ในอันตรายเฉพาะหน้า โทร 1669`;

/** ต้องมีตัวคั่น และไม่มีเลขอื่นนำหน้า → ไม่ไปแตะเบอร์ของผู้ใช้ เช่น 081-113-6789 */
const SAMARITANS_RE = /(?<!\d)(?<!\d[\s-])(?:\(?02\)?[\s-]?)?113[\s-]6789(?!\d)/g;

export function ensureHelpline(text: string, needsHelpline: boolean): string {
  const fixed = text.replace(SAMARITANS_RE, SAMARITANS);
  return needsHelpline && !/(?<!\d)1323(?!\d)/.test(fixed) ? `${fixed.trimEnd()}\n\n${HELPLINE_LINE}` : fixed;
}
