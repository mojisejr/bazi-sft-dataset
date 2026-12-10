// The profile photo, resized to a square JPEG (CIEL mumate-home-v3-001 slice 24, owner 2026-12-05).
//
// sharp's prebuilt libvips reads JPEG/PNG/WebP/AVIF/GIF but not HEIC (HEVC is not in it), so an iPhone or Samsung
// HEIC photo failed as "ไฟล์รูปไม่ถูกต้อง" whatever its size. When sharp cannot read the picture and it is a HEIF
// file, it is decoded with heic-decode (libheif in wasm) and handed to sharp as raw pixels.
//
// A decoded HEIC takes 4 bytes a pixel plus libheif's own copies, whatever the file's size, in the one container that
// computes every chart; so the picture's dimensions are read first and one that is too large is refused before it is
// decoded (slice 29). Phones shoot 12 or 24 megapixels by default.
import sharp from "sharp";
import decodeHeic from "heic-decode";

export const AVATAR_SIZE = 256;
export const AVATAR_QUALITY = 82;

const HEIF_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "msf1"]);

/** The largest HEIC picture decoded here: a 24-megapixel photo (6048 × 4032 = 24.4 million pixels) fits. */
export const MAX_HEIC_PIXELS = 26_000_000;

/** A picture with more pixels than we decode. */
export class PictureTooLargeError extends Error {
  constructor(public readonly pixels: number) {
    super(`picture too large: ${pixels} pixels`);
    this.name = "PictureTooLargeError";
  }
}

async function decodeHeicWithin(input: Buffer, maxPixels: number) {
  const pictures = await decodeHeic.all({ buffer: input });
  try {
    const [first] = pictures;
    const pixels = first.width * first.height;
    if (!(pixels > 0 && pixels <= maxPixels)) throw new PictureTooLargeError(pixels);
    return await first.decode();
  } finally {
    pictures.dispose();
  }
}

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
export async function toAvatarJpeg(input: Buffer, maxHeicPixels = MAX_HEIC_PIXELS): Promise<Buffer> {
  try {
    return await square(sharp(input));
  } catch (error) {
    if (!looksLikeHeif(input)) throw error;
    const { width, height, data } = await decodeHeicWithin(input, maxHeicPixels);
    return square(sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), { raw: { width, height, channels: 4 } }));
  }
}
