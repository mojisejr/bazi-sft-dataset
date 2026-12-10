// heic-decode ships no types; the two calls used: decode a HEIF buffer to RGBA pixels, and read each picture's size
// before decoding it.
declare module "heic-decode" {
  type Input = { buffer: ArrayBufferLike | Uint8Array };
  type Decoded = { width: number; height: number; data: Uint8ClampedArray };
  type Picture = { width: number; height: number; decode: () => Promise<Decoded> };
  function decode(input: Input): Promise<Decoded>;
  namespace decode {
    function all(input: Input): Promise<Picture[] & { dispose: () => void }>;
  }
  export default decode;
}
