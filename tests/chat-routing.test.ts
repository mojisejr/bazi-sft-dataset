import { describe, expect, test } from "vitest";

import { extractThaiPhone, isDayChoiceQuestion, shouldReadDays } from "@/features/open-webui/chat-routing";

// CIEL mumate-home-v3-001 slice 23 (owner 2026-12-05): phone numbers in chat, and day-choice questions.
describe("extractThaiPhone", () => {
  test.each([
    ["เบอร์ 0891234567 ดีไหม", "0891234567"],
    ["เบอร์ 089-123-4567 ดีไหม", "0891234567"],
    ["เบอร์ 089 123 4567", "0891234567"],
    ["08 9123 4567 เป็นยังไง", "0891234567"],
    ["66891234567", "66891234567"],
  ])("%s -> %s", (q, expected) => expect(extractThaiPhone(q)).toBe(expected));

  test.each([
    ["เบอร์ 089123456 ดีไหม"], // 9 digits: not a mobile number
    ["บ้านเลขที่ 99/1"],
    ["เบอร์ 08912345678 ดีไหม"], // 11 digits: not a number to read
    ["ไม่มีเบอร์"],
  ])("%s -> null", (q) => expect(extractThaiPhone(q)).toBeNull());
});

describe("day-choice routing", () => {
  test.each([
    ["ช่วงสัปดาห์หน้า วันไหนดีสำหรับเซ็นสัญญาบ้าง", true],
    ["ขอฤกษ์ขึ้นบ้านใหม่", true],
    ["เดือนนี้วันมงคลวันไหน", true],
    ["สีมงคลวันนี้สีอะไร", false],
    ["เลขมงคลของฉันคืออะไร", false],
  ])("isDayChoiceQuestion(%s) = %s", (q, expected) => expect(isDayChoiceQuestion(q)).toBe(expected));

  test("a day-choice question filed under card_reading/off_topic/chit_chat goes back to the chart", () => {
    const q = "ช่วงสัปดาห์หน้า วันไหนดีสำหรับเซ็นสัญญาบ้าง";
    for (const t of ["card_reading", "off_topic", "chit_chat"]) expect(shouldReadDays(q, t)).toBe(true);
    expect(shouldReadDays(q, "turning_points")).toBe(false); // already on the chart
  });

  test("asking for cards or a เซียมซี by name keeps the cards", () => {
    expect(shouldReadDays("เปิดไพ่ดูหน่อยว่าวันไหนดี", "card_reading")).toBe(false);
    expect(shouldReadDays("ขอเสี่ยงเซียมซีว่าฤกษ์ไหนดี", "card_reading")).toBe(false);
  });

  test("not a day-choice question → untouched", () => {
    expect(shouldReadDays("คนที่เลิกกันไปจะกลับมาไหม", "card_reading")).toBe(false);
    expect(shouldReadDays(null, "card_reading")).toBe(false);
  });

  test("a named day asked about is read from the chart; a date in passing is not", () => {
    for (const q of ["แล้ววันที่ 23 ล่ะ", "19 มกราคม 2570 เหมาะกี่เปอร์เซ็นต์", "วันศุกร์นี้ดวงเป็นไง"]) {
      expect(shouldReadDays(q, "chit_chat")).toBe(true);
    }
    expect(shouldReadDays("ขอบคุณครับ เจอกันวันที่ 23", "chit_chat")).toBe(false);
    expect(shouldReadDays("จับไพ่ให้หน่อย วันที่ 23 เป็นยังไง", "card_reading")).toBe(false);
  });
});
