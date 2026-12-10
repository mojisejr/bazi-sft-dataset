import { readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, test } from "vitest";

import { AVATAR_SIZE, looksLikeHeif, MAX_HEIC_PIXELS, PictureTooLargeError, toAvatarJpeg } from "@/lib/avatar/to-jpeg";

// CIEL mumate-home-v3-001 slice 24 (owner 2026-12-05): profile photos from iPhone/Samsung arrive as HEIC, which the
// prebuilt sharp cannot read; they failed as "ไฟล์รูปไม่ถูกต้อง" whatever their size.
const heic = readFileSync(join(__dirname, "fixtures/avatar/sample.heic"));

describe("toAvatarJpeg", () => {
  test("a JPEG becomes a 256×256 JPEG", async () => {
    const jpeg = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#3a7bd5" } }).jpeg().toBuffer();
    const out = await toAvatarJpeg(jpeg);
    const meta = await sharp(out).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["jpeg", AVATAR_SIZE, AVATAR_SIZE]);
  });

  test("a HEIC photo, which sharp alone cannot read, becomes a 256×256 JPEG", async () => {
    expect(looksLikeHeif(heic)).toBe(true);
    await expect(sharp(heic).toBuffer()).rejects.toThrow();
    const out = await toAvatarJpeg(heic);
    const meta = await sharp(out).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["jpeg", AVATAR_SIZE, AVATAR_SIZE]);
    const { dominant } = await sharp(out).stats();
    expect(dominant.b).toBeGreaterThan(dominant.r); // the blue fixture survives decoding
  }, 30_000);

  test("a HEIC with more pixels than the limit is refused before it is decoded (slice 29)", async () => {
    await expect(toAvatarJpeg(heic, 100)).rejects.toBeInstanceOf(PictureTooLargeError);
    // the default lets through the largest photo a phone takes by default, and stops a 48-megapixel one
    expect(MAX_HEIC_PIXELS).toBeGreaterThan(6048 * 4032);
    expect(MAX_HEIC_PIXELS).toBeLessThan(8064 * 6048);
  }, 30_000);

  test("bytes that are not a picture still fail", async () => {
    const junk = Buffer.from("not a picture at all");
    expect(looksLikeHeif(junk)).toBe(false);
    await expect(toAvatarJpeg(junk)).rejects.toThrow();
  });
});
