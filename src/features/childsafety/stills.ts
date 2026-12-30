// The pictures of a clip in one file, each behind its length in four bytes, as a case keeps one file. The Owner's page takes them apart.

/** How the name of such a file ends. */
export const STILLS = "stills";

export function packStills(pictures: readonly Uint8Array[]): Uint8Array<ArrayBuffer> {
  const packed = new Uint8Array(pictures.reduce((sum, { length }) => sum + 4 + length, 0)),
    view = new DataView(packed.buffer);
  let at = 0;
  for (const picture of pictures) {
    view.setUint32(at, picture.length);
    packed.set(picture, at + 4);
    at += 4 + picture.length;
  }
  return packed;
}

export function unpackStills(packed: ArrayBuffer): Uint8Array<ArrayBuffer>[] {
  const view = new DataView(packed),
    pictures: Uint8Array<ArrayBuffer>[] = [];
  for (let at = 0; at + 4 <= packed.byteLength;) {
    const start = at + 4;
    at = start + view.getUint32(at);
    pictures.push(new Uint8Array(packed.slice(start, at)));
  }
  return pictures;
}
