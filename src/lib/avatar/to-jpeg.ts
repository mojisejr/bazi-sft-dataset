// The profile photo, resized to a square JPEG (CIEL mumate-home-v3-001 slice 24, owner 2026-12-05).
//
// sharp's prebuilt libvips reads JPEG/PNG/WebP/AVIF/GIF but not HEIC (HEVC is not in it), so an iPhone or Samsung
// HEIC photo failed as "ไฟล์รูปไม่ถูกต้อง" whatever its size. When sharp cannot read the picture and it is a HEIF
// file, it is decoded with heic-decode (libheif in wasm) and handed to sharp as raw pixels.
import sharp from "sharp";
import decodeHeic from "heic-decode";

export const AVATAR_SIZE = 256;
export const AVATAR_QUALITY = 82;

const HEIF_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "msf1"]);

/** ISO-BMFF "ftyp" box with a HEIF brand (major brand at bytes 8–11). */
export function looksLikeHeif(buf: Uint8Array): boolean {
  if (buf.length < 12) return false;
  const ascii = (a: number, b: number) => String.fromCharCode(...buf.subarray(a, b));
  return ascii(4, 8) === "ftyp" && HEIF_BRANDS.has(ascii(8, 12));
}

const square = (img: sharp.Sharp) =>
  img
    .rotate() // honour the camera's EXIF orientation before cropping
    .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: "cover", position: "attention" })
    .jpeg({ quality: AVATAR_QUALITY, mozjpeg: true })
    .toBuffer();

/** A 256×256 JPEG of the picture; throws when the bytes are not a picture either reader understands. */
export async function toAvatarJpeg(input: Buffer): Promise<Buffer> {
  try {
    return await square(sharp(input));
  } catch (error) {
    if (!looksLikeHeif(input)) throw error;
    const { width, height, data } = await decodeHeic({ buffer: input });
    return square(sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), { raw: { width, height, channels: 4 } }));
  }
}
