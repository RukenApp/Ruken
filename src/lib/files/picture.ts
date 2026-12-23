// Cleans a picture of extra data before it is stored. Only the parts a screen draws from are kept: the pixels, the colours,
// what is see-through, the moving frames and which way up it goes. Nothing is drawn again, so it looks the same.
// It goes through the file once, writing into one copy, so the work and the memory never pass what the file's size allows.

/** The clean copy so far. It can end up a few bytes longer than the file, never more than `SPARE`. */
interface Copy {
  readonly out: Uint8Array;
  size: number;
}
const SPARE = 40;

function add(copy: Copy, part: ArrayLike<number>) {
  copy.out.set(part, copy.size);
  copy.size += part.length;
}

const viewOf = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const nameAt = (bytes: Uint8Array, at: number, length = 4) => String.fromCharCode(...bytes.subarray(at, at + length));

/** Which way up a picture goes, 2 to 8, from its Exif data. 0 when it is the right way up or the data doesn't say. */
function turnOf(data: Uint8Array): number {
  const tiff = nameAt(data, 0, 5) === "Exif\0" ? data.subarray(6) : data;
  if (tiff.length < 8) return 0;
  const view = viewOf(tiff), order = view.getUint16(0), little = order === 0x4949;
  if (!little && order !== 0x4d4d || view.getUint16(2, little) !== 42) return 0;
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
const turnData = (turn: number) => [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, turn, 0, 0, 0, 0, 0, 0];

/** Where a JPEG's run of pixels stops: the first marker that isn't part of the run. */
function pixelsEnd(bytes: Uint8Array, from: number): number {
  for (let at = from; at < bytes.length; at++) {
    if (bytes[at] !== 0xff) continue;
    const marker = at;
    while (bytes[at + 1] === 0xff) at++;
    const code = bytes[at + 1];
    if (code === undefined || code !== 0 && (code < 0xd0 || code > 0xd7)) return marker;
  }
  return bytes.length;
}

function cleanJpeg(bytes: Uint8Array, copy: Copy): boolean {
  const view = viewOf(bytes);
  let sized = false, drawn = false, turned = false;
  add(copy, bytes.subarray(0, 2));
  for (let at = 2; at + 2 <= bytes.length;) {
    if (bytes[at] !== 0xff) return false;
    const code = view.getUint8(at + 1);
    if (code === 0xff) {
      at++;
      continue;
    }
    if (code === 0xd9) {
      add(copy, [0xff, code]);
      return drawn;
    }
    if (at + 4 > bytes.length) return false;
    const length = view.getUint16(at + 2);
    let end = at + 2 + length;
    if (length < 2 || end > bytes.length) return false;
    if (code >= 0xe0 && code <= 0xef || code === 0xfe) {
      const data = bytes.subarray(at + 4, end), name = nameAt(data, 0, 12);
      // How its colours are stored, without the small copy of the picture that can follow.
      if (code === 0xe0 && name.startsWith("JFIF\0") && data.length >= 14) add(copy, [0xff, code, 0, 16, ...data.subarray(0, 12), 0, 0]);
      else if (code === 0xee && name.startsWith("Adobe") && data.length >= 12) add(copy, [0xff, code, 0, 14, ...data.subarray(0, 12)]);
      else if (code === 0xe2 && name === "ICC_PROFILE\0") add(copy, bytes.subarray(at, end));
      else if (code === 0xe1 && name.startsWith("Exif\0") && !turned) {
        const turn = turnOf(data);
        if (turn) add(copy, [0xff, code, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, ...turnData(turn)]);
        turned = turn > 0;
      }
    } else if (code >= 0xc0 && code <= 0xcf && code !== 0xc8 || code >= 0xda && code <= 0xdd) {
      if (code <= 0xcf && code !== 0xc4 && code !== 0xcc) sized = true;
      if (code === 0xda) {
        if (!sized) return false;
        drawn = true;
        end = pixelsEnd(bytes, end);
      }
      add(copy, bytes.subarray(at, end));
    } else return false;
    at = end;
  }
  return false;
}

/** The PNG parts that change how it looks. The last three are its moving frames. */
const PNG_PARTS = new Set(["IHDR", "PLTE", "IDAT", "tRNS", "gAMA", "cHRM", "sRGB", "iCCP", "cICP", "mDCV", "cLLI", "sBIT", "bKGD", "pHYs",
  "acTL", "fcTL", "fdAT"]);

/** The sum a PNG part ends with. */
function sumOf(part: readonly number[]): number {
  let sum = -1;
  for (const byte of part) {
    sum ^= byte;
    for (let bit = 0; bit < 8; bit++) sum = sum >>> 1 ^ (sum & 1 ? 0xedb88320 : 0);
  }
  return ~sum;
}

function cleanPng(bytes: Uint8Array, copy: Copy): boolean {
  const view = viewOf(bytes);
  let drawn = false, turned = false;
  add(copy, bytes.subarray(0, 8));
  for (let at = 8; at + 12 <= bytes.length;) {
    const length = view.getUint32(at), name = nameAt(bytes, at + 4), end = at + 12 + length;
    if (end > bytes.length || (at === 8) !== (name === "IHDR") || at === 8 && length !== 13) return false;
    if (name === "IEND") {
      if (length) return false;
      add(copy, bytes.subarray(at, end));
      return drawn;
    }
    if (PNG_PARTS.has(name)) add(copy, bytes.subarray(at, end));
    // A small letter first means the picture can be drawn without the part.
    else if (!(view.getUint8(at + 4) & 0x20)) return false;
    else if (name === "eXIf" && !turned) {
      const turn = turnOf(bytes.subarray(at + 8, end - 4));
      if (turn) {
        const part = [0x65, 0x58, 0x49, 0x66, ...turnData(turn)], sum = sumOf(part);
        add(copy, [0, 0, 0, 26, ...part, sum >>> 24, sum >>> 16, sum >>> 8, sum]);
      }
      turned = turn > 0;
    }
    if (name === "IDAT") drawn = true;
    at = end;
  }
  return false;
}

/** Copies a WebP's parts, or those of one of its moving frames, and answers whether there was a picture among them. */
function webpParts(bytes: Uint8Array, copy: Copy, from: number, end: number, inFrame = false): boolean {
  const view = viewOf(bytes), out = viewOf(copy.out);
  // Where the copy says what kinds of part it has. Only the longer kind of WebP does.
  let flags = 0, drawn = false, turned = false;
  for (let at = from; at < end;) {
    if (at + 8 > end) return false;
    const name = nameAt(bytes, at), length = view.getUint32(at + 4, true), next = at + 8 + length, start = copy.size;
    if (next > end) return false;
    const pixels = name === "VP8 " || name === "VP8L";
    if (pixels || name === "ALPH" || !inFrame && (name === "ICCP" || name === "ANIM")) {
      add(copy, bytes.subarray(at, next));
      drawn ||= pixels;
    } else if (!inFrame && name === "VP8X") {
      if (at !== from || length !== 10) return false;
      add(copy, bytes.subarray(at, next));
      flags = start + 8;
      out.setUint8(flags, out.getUint8(flags) & ~0x0c);
    } else if (!inFrame && name === "ANMF") {
      if (length < 16) return false;
      add(copy, bytes.subarray(at, at + 24));
      if (!webpParts(bytes, copy, at + 24, next, true)) return false;
      out.setUint32(start + 4, copy.size - start - 8, true);
      drawn = true;
    } else if (!inFrame && name === "EXIF" && flags && !turned) {
      const turn = turnOf(bytes.subarray(at + 8, next));
      if (turn) {
        add(copy, [0x45, 0x58, 0x49, 0x46, 26, 0, 0, 0, ...turnData(turn)]);
        out.setUint8(flags, out.getUint8(flags) | 0x08);
      }
      turned = turn > 0;
    }
    if (copy.size % 2) add(copy, [0]);
    at = next + length % 2;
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
 * The picture with nothing in it but the picture, or null when it isn't a whole JPEG, PNG or WebP that can be read part by
 * part. The file handed in is never changed, and cleaning a clean picture gives the same bytes.
 */
export function cleanPicture(bytes: Uint8Array): Uint8Array | null {
  const start = nameAt(bytes, 0, 12);
  const clean = start.startsWith("\xff\xd8") ? cleanJpeg
    : start.startsWith("\x89PNG\r\n\x1a\n") ? cleanPng
    : start.startsWith("RIFF") && start.endsWith("WEBP") ? cleanWebp : null;
  if (!clean) return null;
  const copy: Copy = { out: new Uint8Array(bytes.length + SPARE), size: 0 };
  return clean(bytes, copy) ? copy.out.slice(0, copy.size) : null;
}
