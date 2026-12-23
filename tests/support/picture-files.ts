import { crc32, deflateSync } from "node:zlib";

// Small made-up pictures, whole from the first part to the last. `before` goes ahead of the pixels and `after` behind them.

type Part = string | ArrayLike<number>;
export const join = (...parts: Part[]) =>
  new Uint8Array(Buffer.concat(parts.map(part => typeof part === "string" ? Buffer.from(part, "latin1") : Uint8Array.from(part))));
const big = (n: number) => [n >>> 24, n >>> 16, n >>> 8, n];
const small = (n: number) => big(n).reverse();
type Around = { width?: number; height?: number; before?: Part[]; after?: Part[] };

export function segment(code: number, data: Part) {
  const body = join(data);
  return join([0xff, code], big(body.length + 2).slice(2), body);
}
export const JFIF = segment(0xe0, "JFIF\0\x01\x02\0\0\x01\0\x01\0\0");
/** The pixels are only bytes, with the two kinds of 0xff a run of them can hold. */
export const jpegFile = ({ width = 640, height = 640, before = [JFIF], after = [] }: Around = {}) => join([0xff, 0xd8], ...before,
  segment(0xdb, [0, ...Array<number>(64).fill(1)]), segment(0xc0, [8, ...big(height).slice(2), ...big(width).slice(2), 1, 1, 0x11, 0]),
  segment(0xda, [1, 1, 0, 0, 63, 0]), [1, 2, 0xff, 0, 3, 0xff, 0xd0, 4], ...after, [0xff, 0xd9]);

export function chunk(name: string, data: Part = []) {
  const body = join(name, data);
  return join(big(body.length - 4), body, big(crc32(body)));
}
export const PNG_START = "\x89PNG\r\n\x1a\n";
export const pngFile = ({ width = 640, height = 640, before = [], after = [] }: Around = {}) => join(PNG_START,
  chunk("IHDR", [...big(width), ...big(height), 8, 0, 0, 0, 0]), ...before, chunk("IDAT", deflateSync(Buffer.alloc(8))), ...after, chunk("IEND"));

export function riff(name: string, data: Part = []) {
  const body = join(data);
  return join(name, small(body.length), body, body.length % 2 ? [0] : []);
}
export function webpFile(...parts: Part[]) {
  const body = join("WEBP", ...parts);
  return join("RIFF", small(body.length), body);
}
export const vp8x = (flags: number, width = 640, height = 640) =>
  riff("VP8X", [flags, 0, 0, 0, ...small(width - 1).slice(0, 3), ...small(height - 1).slice(0, 3)]);

/** What a camera writes beside the pixels: a made-up place, and which way up the picture goes, in either byte order. */
export const PLACE = "12 Nowhere Lane, Madeupton";
export function cameraNotes(turn: number, little = false) {
  const long = little ? small : big, short = (n: number) => little ? small(n).slice(0, 2) : big(n).slice(2);
  return join(little ? "II" : "MM", short(42), long(8), short(2),
    short(0x010e), short(2), long(PLACE.length), long(38),
    short(0x0112), short(3), long(1), short(turn), short(0),
    long(0), PLACE);
}
