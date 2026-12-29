// คีย์ของช่องถามแยกจากส่วนอื่นของ bazi. ไม่ตั้ง = ปุ่มไม่ขึ้นและ /bdash/ask ตอบ 404.
export const askKey = (): string | null => process.env.BDASH_ASK_API_KEY?.trim() || null;
