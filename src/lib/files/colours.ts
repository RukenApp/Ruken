// Cleans a colour profile, the part of a picture that says how its colours should look. Beside the colours, a profile can
// hold a date, words, and the names and numbers of the screen or the program it was made with.

const viewOf = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const nameAt = (bytes: Uint8Array, at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));

/** The parts of a profile that colours are worked out from. */
const COLOURS = /^(?:[ABD]2[ABD][0-3]|[rgb]XYZ|[rgbk]TRC|aa[rgb]g|wtpt|bkpt|chad|chrm|lumi|gamt|cicp)$/;
/** The header's date, its device's maker and model, and who made it, with the sum of the whole that no longer fits. */
const PERSONAL = [
  [24, 36],
  [48, 56],
  [80, 128],
] as const;
/** More parts than any reader takes. Real profiles have up to about thirty. */
const MOST_PARTS = 100;

/**
 * Blanks all of a profile but its colours, in place, so its size and where its parts are stay the same. One that no screen
 * could read, and so none uses, is blanked whole. A blanked part of words is an empty one of its kind.
 */
export function cleanColours(profile: Uint8Array): void {
  const view = viewOf(profile),
    size = profile.length < 132 ? 0 : Math.min(profile.length, view.getUint32(0));
  const count = size < 132 ? 0 : view.getUint32(128),
    from = 132 + count * 12;
  if (!count || count > MOST_PARTS || from > size || nameAt(profile, 36) !== "acsp") {
    profile.fill(0);
    return;
  }
  const clean = new Uint8Array(profile.length),
    colours: number[][] = [];
  clean.set(profile.subarray(0, from));
  for (const [start, end] of PERSONAL) clean.fill(0, start, end);
  for (let entry = 132; entry < from; entry += 12) {
    const at = view.getUint32(entry + 4),
      length = view.getUint32(entry + 8),
      kind = nameAt(profile, at);
    if (at < from || at + length > size) continue;
    if (COLOURS.test(nameAt(profile, entry))) colours.push([at, at + length]);
    else if (length >= 16 && ["desc", "text", "mluc"].includes(kind)) {
      clean.set(profile.subarray(at, at + 4), at);
      if (kind === "mluc") clean[at + 15] = 12;
    }
  }
  // Last, as a part of words may lie over one of colours.
  for (const [at, end] of colours) clean.set(profile.subarray(at, end), at);
  profile.set(clean);
}
