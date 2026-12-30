import type { Ranged } from "../../src/lib/files/zip.ts";

/** One file for a .zip made by hand. The last four say something that isn't true, or that we don't open. */
export interface Zipped {
  path: string | Uint8Array;
  content?: string | Uint8Array<ArrayBuffer>;
  deflate?: boolean;
  mode?: number;
  flags?: number;
  method?: number;
  says?: number;
}
const encoder = new TextEncoder();
const bytesOf = (value: string | Uint8Array) => (typeof value === "string" ? encoder.encode(value) : value);

/** A .zip with these files in it, as a zip program writes it: each file after its own header, then the list, then the end. */
export async function zipOf(files: readonly Zipped[], note = "") {
  const parts: Uint8Array[] = [],
    list: Uint8Array[] = [];
  let at = 0;
  for (const { path, content = "", deflate, mode, flags = 0, method = deflate ? 8 : 0, says } of files) {
    const name = bytesOf(path),
      plain = bytesOf(content);
    const body = deflate
      ? new Uint8Array(
          await new Response(
            new Blob([plain as BlobPart]).stream().pipeThrough(new CompressionStream("deflate-raw")),
          ).arrayBuffer(),
        )
      : plain;
    const local = new DataView(new ArrayBuffer(30)),
      entry = new DataView(new ArrayBuffer(46));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(26, name.length, true);
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint8(5, mode === undefined ? 0 : 3);
    entry.setUint16(8, flags, true);
    entry.setUint16(10, method, true);
    entry.setUint32(20, body.length, true);
    entry.setUint32(24, says ?? plain.length, true);
    entry.setUint16(28, name.length, true);
    entry.setUint32(38, ((mode ?? 0) << 16) >>> 0, true);
    entry.setUint32(42, at, true);
    parts.push(new Uint8Array(local.buffer), name, body);
    list.push(new Uint8Array(entry.buffer), name);
    at += 30 + name.length + body.length;
  }
  const size = list.reduce((sum, { length }) => sum + length, 0),
    end = new DataView(new ArrayBuffer(22)),
    said = encoder.encode(note);
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, at, true);
  end.setUint16(20, said.length, true);
  return new Uint8Array(
    await new Blob([...parts, ...list, new Uint8Array(end.buffer), said] as BlobPart[]).arrayBuffer(),
  );
}

/** Something to read ranges of, which hands them out in small pieces. */
export const ranged = (bytes: Uint8Array<ArrayBuffer>, piece = 7): Ranged => ({
  size: bytes.length,
  read: async (offset, length) =>
    new ReadableStream({
      start(controller) {
        const part = bytes.slice(offset, offset + length);
        for (let at = 0; at < part.length; at += piece) controller.enqueue(part.slice(at, at + piece));
        controller.close();
      },
    }),
});
