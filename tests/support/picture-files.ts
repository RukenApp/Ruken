import { crc32, deflateSync } from "node:zlib";

// Small made-up pictures, whole from the first part to the last. `before` goes ahead of the pixels and `after` behind them.

type Part = string | ArrayLike<number>;
export const join = (...parts: Part[]) =>
  new Uint8Array(
    Buffer.concat(parts.map(part => (typeof part === "string" ? Buffer.from(part, "latin1") : Uint8Array.from(part)))),
  );
const big = (n: number) => [n >>> 24, n >>> 16, n >>> 8, n];
const small = (n: number) => big(n).reverse();
type Around = { width?: number; height?: number; before?: Part[]; after?: Part[] };

export function segment(code: number, data: Part) {
  const body = join(data);
  return join([0xff, code], big(body.length + 2).slice(2), body);
}
export const JFIF = segment(0xe0, "JFIF\0\x01\x02\0\0\x01\0\x01\0\0");
/** The pixels are only bytes, with the two kinds of 0xff a run of them can hold. */
export const jpegFile = ({ width = 640, height = 640, before = [JFIF], after = [] }: Around = {}) =>
  join(
    [0xff, 0xd8],
    ...before,
    segment(0xdb, [0, ...Array<number>(64).fill(1)]),
    segment(0xc0, [8, ...big(height).slice(2), ...big(width).slice(2), 1, 1, 0x11, 0]),
    segment(0xda, [1, 1, 0, 0, 63, 0]),
    [1, 2, 0xff, 0, 3, 0xff, 0xd0, 4],
    ...after,
    [0xff, 0xd9],
  );

/** A picture that `createFakeLooker` answers about as these marks say. */
export const markedJpeg = (marks: string) => jpegFile({ after: [marks] });

export function chunk(name: string, data: Part = []) {
  const body = join(name, data);
  return join(big(body.length - 4), body, big(crc32(body)));
}
export const PNG_START = "\x89PNG\r\n\x1a\n";
export const pngFile = ({ width = 640, height = 640, before = [], after = [] }: Around = {}) =>
  join(
    PNG_START,
    chunk("IHDR", [...big(width), ...big(height), 8, 0, 0, 0, 0]),
    ...before,
    chunk("IDAT", deflateSync(Buffer.alloc(8))),
    ...after,
    chunk("IEND"),
  );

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
  const long = little ? small : big,
    short = (n: number) => (little ? small(n).slice(0, 2) : big(n).slice(2));
  return join(
    little ? "II" : "MM",
    short(42),
    long(8),
    short(2),
    short(0x010e),
    short(2),
    long(PLACE.length),
    long(38),
    short(0x0112),
    short(3),
    long(1),
    short(turn),
    short(0),
    long(0),
    PLACE,
  );
}

type ColourPart = [name: string, data: Part];
const kind = (name: string, ...data: Part[]) => join(name, [0, 0, 0, 0], ...data);
const fixed = (...values: number[]) => values.flatMap(value => big(Math.round(value * 65536) >>> 0));
/** Words the two ways a profile keeps them. */
export const wordsPart = (text: string) => kind("text", text, [0]);
export const manyWordsPart = (text: string) =>
  kind("mluc", big(1), big(12), "enUS", big(text.length * 2), big(28), [...text].map(letter => "\0" + letter).join(""));
/** The three colours of a wide-colour screen (Display P3), as they are at a printer's light, and the curve they share. */
export const WIDE: ColourPart[] = [
  ["wtpt", kind("XYZ ", fixed(0.9642, 1, 0.8249))],
  ["rXYZ", kind("XYZ ", fixed(0.51512, 0.2412, -0.00105))],
  ["gXYZ", kind("XYZ ", fixed(0.29198, 0.69225, 0.04189))],
  ["bXYZ", kind("XYZ ", fixed(0.1571, 0.06657, 0.78407))],
  ...["rTRC", "gTRC", "bTRC"].map((name): ColourPart => [
    name,
    kind("para", [0, 3, 0, 0], fixed(2.4, 1 / 1.055, 0.055 / 1.055, 1 / 12.92, 0.04045)),
  ]),
];

/** A colour profile that a screen can use. `header` is what its first bytes say beside the colours: a date, a maker, a model. */
export function colourProfile(parts: ColourPart[], header: Record<number, Part> = {}) {
  let at = 132 + parts.length * 12;
  const list: Part[] = [],
    bodies: Part[] = [];
  for (const [name, data] of parts) {
    list.push(join(name, big(at), big(data.length)));
    const body = join(data, Array<number>(-data.length & 3).fill(0));
    bodies.push(body);
    at += body.length;
  }
  const start = new Uint8Array(128);
  for (const [place, data] of Object.entries({
    0: big(at),
    8: [4, 0x30, 0, 0],
    12: "mntrRGB XYZ ",
    36: "acsp",
    68: fixed(0.9642, 1, 0.8249),
    ...header,
  }))
    start.set(join(data), Number(place));
  return join(start, big(parts.length), ...list, ...bodies);
}
/** The same colours, with a name, a date and a screen's number beside them, and as the cleaner leaves them. */
export const personalColours = (place = PLACE) =>
  colourProfile([["desc", manyWordsPart(place)], ["cprt", wordsPart(place)], ...WIDE, ["mmod", kind("mmod", place)]], {
    24: [7, 234, 0, 12, 0, 23, 0, 10, 0, 1, 0, 2],
    48: "MadeUp-9",
    80: "Mira",
    84: "0123456789abcdef",
  });
/** A profile's parts of a JPEG, at most `most` bytes of it in each. */
export function jpegColours(profile: Uint8Array, most = 65_519) {
  const count = Math.ceil(profile.length / most);
  return Array.from({ length: count }, (_, n) =>
    segment(0xe2, join("ICC_PROFILE\0", [n + 1, count], profile.subarray(n * most, (n + 1) * most))),
  );
}
