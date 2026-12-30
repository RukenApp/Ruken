// Reads the files out of a .zip wherever it is kept, by asking for ranges of it, so a whole game is never held in memory.
// It opens what every zip program makes by default: files stored as they are or deflated, under 4 GB, with no password.

import { Readable } from "node:stream";
import { createInflateRaw } from "node:zlib";

/** Something with a size that can be read from any place in it. */
export interface Ranged {
  size: number;
  read(offset: number, length: number): Promise<ReadableStream<Uint8Array<ArrayBuffer>>>;
}

export interface ZipEntry {
  path: string;
  kind: "file" | "directory" | "link";
  /** How big the .zip says the file is. `stream` never gives more, and throws when it is less. */
  size: number;
  stream(): ReadableStream<Uint8Array<ArrayBuffer>>;
}

/** Why a .zip can't be read: it is broken or not one at all, or it has a password. */
export class ZipError extends Error {
  readonly reason: "broken" | "locked";
  constructor(reason: "broken" | "locked") {
    super("A .zip can't be read: " + reason);
    this.reason = reason;
  }
}

const broken = () => new ZipError("broken");
const END = 22,
  ENTRY = 46,
  LOCAL = 30;
/** The list of files in a .zip. The most files a game has, each with a long name, need far less. */
const LIST_LIMIT = 8_000_000;
type Bytes = Uint8Array<ArrayBuffer>;

async function bytesOf(source: Ranged, offset: number, length: number) {
  const bytes = new Uint8Array(await new Response(await source.read(offset, length)).arrayBuffer());
  if (bytes.length !== length) throw broken();
  return new DataView(bytes.buffer);
}

/** The list sits at the end, and a note of up to 65,535 letters can come after it. */
async function listOf(source: Ranged) {
  const length = Math.min(source.size, END + 0xffff);
  const tail = await bytesOf(source, source.size - length, length);
  for (let at = length - END; at >= 0; at--) {
    if (tail.getUint32(at, true) !== 0x06054b50 || at + END + tail.getUint16(at + 20, true) !== length) continue;
    const count = tail.getUint16(at + 10, true),
      size = tail.getUint32(at + 12, true),
      offset = tail.getUint32(at + 16, true);
    if (tail.getUint16(at + 8, true) !== count || size > LIST_LIMIT || offset + size > source.size - length + at)
      throw broken();
    return { count, offset, list: await bytesOf(source, offset, size) };
  }
  throw broken();
}

/** The bytes a file takes up in the .zip. Its own header comes first, and how long that is stands in the header itself. */
function packed(source: Ranged, start: number, end: number, size: number): ReadableStream<Bytes> {
  let reader: ReadableStreamDefaultReader<Bytes> | undefined;
  const header = new Uint8Array(LOCAL);
  let got = 0,
    skip = 0,
    left = size;
  return new ReadableStream<Bytes>({
    async pull(controller) {
      reader ??= (await source.read(start, end - start)).getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) throw broken();
        let piece = value;
        if (got < LOCAL) {
          const part = piece.subarray(0, LOCAL - got);
          header.set(part, got);
          got += part.length;
          piece = piece.subarray(part.length);
          if (got < LOCAL) continue;
          const view = new DataView(header.buffer);
          if (view.getUint32(0, true) !== 0x04034b50) throw broken();
          skip = view.getUint16(26, true) + view.getUint16(28, true);
        }
        const over = Math.min(skip, piece.length);
        skip -= over;
        piece = piece.subarray(over, over + left);
        if (!piece.length) continue;
        left -= piece.length;
        controller.enqueue(piece);
        if (!left) {
          controller.close();
          await reader.cancel();
        }
        return;
      }
    },
    cancel: reason => reader?.cancel(reason),
  });
}

/**
 * Unpacks what a file is packed as. Bytes that aren't are the .zip's fault, and one that can't be read right now isn't.
 * Node's inflater waits until what it gave has been taken. The Worker's own `DecompressionStream` doesn't: a small .zip of
 * zeros would come out whole, at a thousand times its size, before anyone had read a byte of it.
 */
function inflated(raw: ReadableStream<Bytes>): ReadableStream<Bytes> {
  let lost: { error: unknown } | undefined;
  const from = raw.getReader(),
    inflater = createInflateRaw();
  async function* pieces() {
    try {
      for (;;) {
        const { done, value } = await from.read();
        if (done) return;
        yield value;
      }
    } catch (error) {
      lost = { error };
      throw error;
    }
  }
  const source = Readable.from(pieces(), { highWaterMark: 1 });
  source.on("error", error => inflater.destroy(error));
  const out = source.pipe(inflater)[Symbol.asyncIterator]() as AsyncIterator<Bytes>;
  return new ReadableStream<Bytes>(
    {
      async pull(controller) {
        let next;
        try {
          next = await out.next();
        } catch {
          throw lost ? lost.error : broken();
        }
        if (next.done) controller.close();
        else controller.enqueue(new Uint8Array(next.value));
      },
      async cancel(reason) {
        source.destroy();
        inflater.destroy();
        await from.cancel(reason).catch(() => {});
      },
    },
    { highWaterMark: 0 },
  );
}

/** Lets through exactly `size` bytes, so a small .zip can't unpack into more than it said. */
function exactly(size: number) {
  let left = size;
  return new TransformStream<Bytes, Bytes>({
    transform(piece, controller) {
      left -= piece.length;
      if (left < 0) throw broken();
      controller.enqueue(piece);
    },
    flush() {
      if (left) throw broken();
    },
  });
}

/** Everything in a .zip, in the order it lists them. Throws `ZipError` when it can't be read. */
export async function zipEntries(source: Ranged): Promise<ZipEntry[]> {
  if (source.size < END) throw broken();
  const { count, offset, list } = await listOf(source);
  const utf8 = new TextDecoder("utf-8", { fatal: true });
  const found: {
    path: string;
    kind: ZipEntry["kind"];
    size: number;
    packedSize: number;
    method: number;
    start: number;
  }[] = [];
  let at = 0;
  for (let i = 0; i < count; i++) {
    if (at + ENTRY > list.byteLength || list.getUint32(at, true) !== 0x02014b50) throw broken();
    const madeOn = list.getUint8(at + 5),
      flags = list.getUint16(at + 8, true),
      method = list.getUint16(at + 10, true);
    const packedSize = list.getUint32(at + 20, true),
      size = list.getUint32(at + 24, true),
      start = list.getUint32(at + 42, true);
    const nameEnd = at + ENTRY + list.getUint16(at + 28, true),
      next = nameEnd + list.getUint16(at + 30, true) + list.getUint16(at + 32, true);
    if (next > list.byteLength) throw broken();
    let path: string;
    // Some Windows programs write folders with a backslash.
    try {
      path = utf8.decode(new Uint8Array(list.buffer, at + ENTRY, nameEnd - at - ENTRY)).replaceAll("\\", "/");
    } catch {
      throw broken();
    }
    // Bit 0 says that it has a password. Unix keeps what kind of file it is in the top half of its own facts.
    if (flags & 1) throw new ZipError("locked");
    const type = madeOn === 3 || madeOn === 19 ? list.getUint32(at + 38, true) >>> 28 : 0;
    const kind = type === 10 ? "link" : path.endsWith("/") || type === 4 ? "directory" : "file";
    if (
      kind === "file" &&
      ((method !== 0 && method !== 8) || (method === 0 && size !== packedSize) || (!packedSize && size))
    )
      throw broken();
    if (start + LOCAL + packedSize > offset) throw broken();
    found.push({ path, kind, size, packedSize, method, start });
    at = next;
  }
  const starts = [...found.map(({ start }) => start), offset].sort((a, b) => a - b);
  return found.map(({ path, kind, size, packedSize, method, start }) => ({
    path,
    kind,
    size,
    stream() {
      if (!size) return new Response(new Uint8Array(0)).body as ReadableStream<Bytes>;
      const raw = packed(
        source,
        start,
        starts.find(one => one > start)!,
        packedSize,
      );
      return (method ? inflated(raw) : raw).pipeThrough(exactly(size));
    },
  }));
}
