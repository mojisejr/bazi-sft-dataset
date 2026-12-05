// heic-decode ships no types; the one call used decodes a HEIF buffer to RGBA pixels.
declare module "heic-decode" {
  function decode(input: { buffer: ArrayBufferLike | Uint8Array }): Promise<{ width: number; height: number; data: Uint8ClampedArray }>;
  export default decode;
}
