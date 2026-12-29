// จำนวนคำถามที่รับ นับรวมทุกคนเพราะประตู bdash ใช้รหัสเดียวกัน. เก็บในหน่วยความจำ เริ่มนับใหม่เมื่อ deploy —
// เพดานเงินจริงคือวงเงินของ workspace ใน Claude Console.

export const MAX_QUESTION = 300;
export const PER_WINDOW = 20;
export const WINDOW_MS = 10 * 60_000;
export const PER_DAY = 100;

export class QuestionLimit {
  private recent: number[] = [];
  private day = "";
  private today = 0;

  /** null = รับคำถามนี้และนับแล้ว · ข้อความ = เหตุที่ไม่รับ */
  take(now: number = Date.now()): string | null {
    const day = new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);
    if (day !== this.day) {
      this.day = day;
      this.today = 0;
    }
    this.recent = this.recent.filter((t) => now - t < WINDOW_MS);
    if (this.today >= PER_DAY) return "วันนี้ถามครบจำนวนแล้ว ถามใหม่ได้พรุ่งนี้";
    if (this.recent.length >= PER_WINDOW) return "ถามถี่เกินไป รอสักครู่แล้วลองใหม่";
    this.recent.push(now);
    this.today++;
    return null;
  }
}
