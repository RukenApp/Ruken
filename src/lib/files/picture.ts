// Cleans a picture of extra data before it is stored. Only the parts a screen draws from are kept: the pixels, the colours,
// what is see-through, the moving frames and which way up it goes. Nothing is drawn again, so it looks the same. The one
// exception is a phone's Ultra HDR photo: its second picture, which makes some screens brighter, goes, and the photo stays.
// It goes through the file once, writing into one copy, so the work and the memory never pass what the file's size allows.
// Only a PNG's colour profile is unpacked, up to a limit of its own.
import { crc32, deflateSync, inflateSync } from "node:zlib";
import { cleanColours } from "./colours.ts";

/** The clean copy so far. It can end up a few bytes longer than the file. Only a PNG's colours, packed again, can pass `SPARE`. */
interface Copy {
  out: Uint8Array;
  size: number;
}
const SPARE = 40;

function add(copy: Copy, part: ArrayLike<number>) {
  if (copy.size + part.length > copy.out.length) {
    const longer = new Uint8Array(copy.out.length * 2 + part.length);
    longer.set(copy.out);
    copy.out = longer;
  }
  copy.out.set(part, copy.size);
  copy.size += part.length;
}

const viewOf = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const nameAt = (bytes: Uint8Array, at: number, length = 4) => String.fromCharCode(...bytes.subarray(at, at + length));

/** Which way up a picture goes, 2 to 8, from its Exif data. 0 when it is the right way up or the data doesn't say. */
function turnOf(tiff: Uint8Array): number {
  if (tiff.length < 8) return 0;
  const view = viewOf(tiff),
    order = view.getUint16(0),
    little = order === 0x4949;
  if ((!little && order !== 0x4d4d) || view.getUint16(2, little) !== 42) return 0;
  const list = view.getUint32(4, little);
  if (list + 2 > tiff.length) return 0;
  const count = view.getUint16(list, little);
  for (let n = 0, at = list + 2; n < count && at + 12 <= tiff.length; n++, at += 12) {
    if (view.getUint16(at, little) !== 0x0112 || view.getUint16(at + 2, little) !== 3) continue;
    const turn = view.getUint16(at + 8, little);
    return turn >= 2 && turn <= 8 ? turn : 0;
  }
  return 0;
}

/** Exif data that says which way up the picture goes and nothing else. */
const turnData = (turn: number) => [
  0x4d,
  0x4d,
  0,
  42,
  0,
  0,
  0,
  8,
  0,
  1,
  1,
  0x12,
  0,
  3,
  0,
  0,
  0,
  1,
  0,
  turn,
  0,
  0,
  0,
  0,
  0,
  0,
];

/** Where a JPEG's run of pixels stops: the first marker that isn't part of the run. */
function pixelsEnd(bytes: Uint8Array, from: number): number {
  for (let at = from; at < bytes.length; at++) {
    if (bytes[at] !== 0xff) continue;
    const marker = at;
    while (bytes[at + 1] === 0xff) at++;
    const code = bytes[at + 1];
    if (code === undefined || (code !== 0 && (code < 0xd0 || code > 0xd7))) return marker;
  }
  return bytes.length;
}

/** The most pieces a JPEG's colour profile can have: its count is one byte. Any after these are blank, so none are gathered. */
const MOST_PIECES = 255;

/** A piece of a JPEG's colour profile: its place in the row, how many pieces the row has, and where it lies in the copy. */
type Piece = { place: number; count: number; at: number; end: number };

/** Cleans every colour profile where it lies in the copy. A second one, wrong but possible, never mixes with the first. */
function cleanJpegColours(copy: Copy, pieces: Piece[]) {
  const seen = new Map<string, number>(),
    profiles = new Map<string, Piece[]>();
  for (const piece of pieces) {
    const name = `${piece.count} ${piece.place}`,
      before = seen.get(name) ?? 0,
      row = `${piece.count} ${before}`;
    seen.set(name, before + 1);
    profiles.set(row, [...(profiles.get(row) ?? []), piece]);
  }
  for (const parts of profiles.values()) cleanProfile(copy, parts);
}

function cleanProfile({ out }: Copy, parts: Piece[]) {
  parts.sort((one, other) => one.place - other.place);
  const profile = new Uint8Array(parts.reduce((sum, { at, end }) => sum + end - at, 0));
  let from = 0;
  for (const { at, end } of parts) {
    profile.set(out.subarray(at, end), from);
    from += end - at;
  }
  cleanColours(profile);
  from = 0;
  for (const { at, end } of parts) out.set(profile.subarray(from, (from += end - at)), at);
}

/**
 * Adds what a part beside the pixels says of how the picture looks: how its colours are stored, their profile, and the way up. The rest
 * goes. Answers whether this was where the way up is said, as only the first of those counts.
 */
function addAbout(copy: Copy, code: number, part: Uint8Array, colours: Piece[], turned: boolean): boolean {
  const data = part.subarray(4),
    name = nameAt(data, 0, 12);
  // How its colours are stored, without the small copy of the picture that can follow.
  if (code === 0xe0 && name.startsWith("JFIF\0") && data.length >= 14)
    add(copy, [0xff, code, 0, 16, ...data.subarray(0, 12), 0, 0]);
  else if (code === 0xee && name.startsWith("Adobe") && data.length >= 12)
    add(copy, [0xff, code, 0, 14, ...data.subarray(0, 12)]);
  else if (code === 0xe2 && name === "ICC_PROFILE\0" && data.length >= 14) {
    add(copy, part);
    const piece = { place: data[12]!, count: data[13]!, at: copy.size - data.length + 14, end: copy.size };
    if (colours.length < MOST_PIECES) colours.push(piece);
    else copy.out.fill(0, piece.at, piece.end);
  } else if (code === 0xe1 && name.startsWith("Exif\0") && !turned) {
    const turn = turnOf(data.subarray(6));
    if (turn) add(copy, [0xff, code, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, ...turnData(turn)]);
    return true;
  }
  return false;
}

/**
 * Loose bytes between the parts go, and a file that stops early after some of its pixels gets the end it lacks: screens
 * show both.
 */
function cleanJpeg(bytes: Uint8Array, copy: Copy): boolean {
  const view = viewOf(bytes),
    colours: Piece[] = [];
  let sized = false,
    drawn = false,
    turned = false;
  add(copy, bytes.subarray(0, 2));
  for (let at = 2; at + 4 <= bytes.length;) {
    const code = view.getUint8(at + 1);
    if (bytes[at] !== 0xff || code === 0xff) {
      at++;
      continue;
    }
    if (code === 0xd9) break;
    // Not a part: a loose byte, or a mark that belongs inside the pixels.
    if (code <= 1 || (code >= 0xd0 && code <= 0xd7)) {
      at += 2;
      continue;
    }
    const length = view.getUint16(at + 2);
    let end = at + 2 + length;
    if (length < 2 || end > bytes.length) break;
    if ((code >= 0xe0 && code <= 0xef) || code === 0xfe) {
      turned = addAbout(copy, code, bytes.subarray(at, end), colours, turned) || turned;
    } else if ((code >= 0xc0 && code <= 0xcf && code !== 0xc8) || (code >= 0xda && code <= 0xdd)) {
      if (code <= 0xcf && code !== 0xc4 && code !== 0xcc) sized = true;
      if (code === 0xda) {
        if (!sized) return false;
        const from = end;
        end = pixelsEnd(bytes, from);
        drawn ||= end > from;
      }
      add(copy, bytes.subarray(at, end));
    } else return false;
    at = end;
  }
  if (!drawn) return false;
  add(copy, [0xff, 0xd9]);
  if (colours.length) cleanJpegColours(copy, colours);
  return true;
}

/** The PNG parts that change how it looks. The last three are its moving frames. */
const PNG_PARTS = new Set([
  "IHDR",
  "PLTE",
  "IDAT",
  "tRNS",
  "gAMA",
  "cHRM",
  "sRGB",
  "cICP",
  "mDCV",
  "cLLI",
  "sBIT",
  "bKGD",
  "pHYs",
  "acTL",
  "fcTL",
  "fdAT",
]);

/** Bigger than any real colour profile. One that unpacks to more goes, so a small file can't fill the memory. */
const MOST_COLOURS = 4_000_000;

/** Adds a PNG part, with its length before it and its sum after. */
function addPng(copy: Copy, name: string, data: Uint8Array) {
  const part = new Uint8Array(data.length + 12),
    view = viewOf(part);
  view.setUint32(0, data.length);
  part.set(new TextEncoder().encode(name), 4);
  part.set(data, 8);
  view.setUint32(data.length + 8, crc32(part.subarray(4, -4)));
  add(copy, part);
}

/** A PNG's colour profile, clean and without the name it was given, or null when it can't be unpacked, so none uses it. */
function pngColours(data: Uint8Array): Uint8Array | null {
  let profile: Uint8Array;
  try {
    profile = inflateSync(data.subarray(data.indexOf(0) + 2), { maxOutputLength: MOST_COLOURS });
  } catch {
    return null;
  }
  cleanColours(profile);
  const packed = deflateSync(profile, { level: 9 }),
    clean = new Uint8Array(packed.length + 5);
  clean.set(new TextEncoder().encode("ICC\0\0"));
  clean.set(packed, 5);
  return clean;
}

/**
 * A file that stops early, but not inside its pixels, gets the end it lacks: screens show it whole. One that stops inside
 * them is refused, because screens draw what is left of it another way once it has an end.
 */
function cleanPng(bytes: Uint8Array, copy: Copy): boolean {
  const view = viewOf(bytes);
  let drawn = false,
    turned = false,
    coloured = false;
  add(copy, bytes.subarray(0, 8));
  for (let at = 8; at + 8 <= bytes.length;) {
    const length = view.getUint32(at),
      name = nameAt(bytes, at + 4),
      end = at + 12 + length;
    if ((at === 8) !== (name === "IHDR") || (at === 8 && length !== 13) || (name === "IEND" && length)) return false;
    if (end > bytes.length && name === "IDAT") return false;
    if (end > bytes.length || name === "IEND") break;
    if (PNG_PARTS.has(name)) add(copy, bytes.subarray(at, end));
    else if (name === "iCCP") {
      const colours = coloured ? null : pngColours(bytes.subarray(at + 8, end - 4));
      if (colours) addPng(copy, name, colours);
      coloured = true;
    }
    // A small letter first means the picture can be drawn without the part.
    else if (!(view.getUint8(at + 4) & 0x20)) return false;
    else if (name === "eXIf" && !turned) {
      const turn = turnOf(bytes.subarray(at + 8, end - 4));
      if (turn) addPng(copy, name, Uint8Array.from(turnData(turn)));
      turned = true;
    }
    if (name === "IDAT") drawn = true;
    at = end;
  }
  if (drawn) addPng(copy, "IEND", new Uint8Array());
  return drawn;
}

/** Copies a WebP's parts, or those of one of its moving frames, and answers whether there was a picture among them. */
function webpParts(bytes: Uint8Array, copy: Copy, from: number, end: number, inFrame = false): boolean {
  const view = viewOf(bytes);
  // Where the copy says what kinds of part it has. Only the longer kind of WebP does.
  let flags = 0,
    drawn = false,
    turns = false;
  for (let at = from; at < end;) {
    if (at + 8 > end) return false;
    const name = nameAt(bytes, at),
      length = view.getUint32(at + 4, true),
      next = at + 8 + length,
      start = copy.size;
    if (next > end) return false;
    const pixels = name === "VP8 " || name === "VP8L";
    if (pixels || name === "ALPH" || (!inFrame && (name === "ICCP" || name === "ANIM"))) {
      add(copy, bytes.subarray(at, next));
      drawn ||= pixels;
      if (name === "ICCP") cleanColours(copy.out.subarray(start + 8, start + 8 + length));
    } else if (!inFrame && name === "VP8X") {
      if (at !== from || length !== 10) return false;
      add(copy, bytes.subarray(at, next));
      flags = start + 8;
      // Without this mark no screen reads the turn, so adding it would turn the picture.
      turns = !!(copy.out[flags]! & 0x08);
      copy.out[flags]! &= ~0x0c;
    } else if (!inFrame && name === "ANMF") {
      if (length < 16) return false;
      add(copy, bytes.subarray(at, at + 24));
      if (!webpParts(bytes, copy, at + 24, next, true)) return false;
      viewOf(copy.out).setUint32(start + 4, copy.size - start - 8, true);
      drawn = true;
    } else if (!inFrame && name === "EXIF" && turns) {
      const data = bytes.subarray(at + 8, next),
        turn = turnOf(nameAt(data, 0, 5) === "Exif\0" ? data.subarray(6) : data);
      if (turn) {
        add(copy, [0x45, 0x58, 0x49, 0x46, 26, 0, 0, 0, ...turnData(turn)]);
        copy.out[flags]! |= 0x08;
      }
      turns = false;
    }
    if (copy.size % 2) add(copy, [0]);
    at = next + (length % 2);
  }
  return drawn;
}

function cleanWebp(bytes: Uint8Array, copy: Copy): boolean {
  const end = 8 + viewOf(bytes).getUint32(4, true);
  if (end > bytes.length) return false;
  add(copy, bytes.subarray(0, 12));
  if (!webpParts(bytes, copy, 12, end)) return false;
  viewOf(copy.out).setUint32(4, copy.size - 8, true);
  return true;
}

/**
 * The picture with nothing in it but the picture, or null when it isn't a JPEG or a PNG with pixels, or a whole WebP, that
 * can be read part by part. The file handed in is never changed, and cleaning a clean picture gives the same bytes.
 */
export function cleanPicture(bytes: Uint8Array): Uint8Array | null {
  const start = nameAt(bytes, 0, 12);
  const clean = start.startsWith("\xff\xd8")
    ? cleanJpeg
    : start.startsWith("\x89PNG\r\n\x1a\n")
      ? cleanPng
      : start.startsWith("RIFF") && start.endsWith("WEBP")
        ? cleanWebp
        : null;
  if (!clean) return null;
  const copy: Copy = { out: new Uint8Array(bytes.length + SPARE), size: 0 };
  return clean(bytes, copy) ? copy.out.slice(0, copy.size) : null;
}
