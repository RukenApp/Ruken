import { Readable, type Transform } from "node:stream";

type Bytes = Uint8Array<ArrayBuffer>;

/**
 * Unpacks a stream with one of Node's unpackers, which waits until what it gave has been taken. The Worker's own `DecompressionStream`
 * doesn't: a small file of zeros would come out whole, at a thousand times its size, before anyone had read a byte of it. Bytes that
 * can't be unpacked are the file's fault, which `broken` says. A stream that stops for a reason of its own keeps that reason.
 */
export function unpacked(
  raw: ReadableStream<Uint8Array>,
  unpacker: Transform,
  broken: (cause: unknown) => Error,
): ReadableStream<Bytes> {
  let lost: { error: unknown } | undefined;
  const from = raw.getReader();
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
  source.on("error", error => unpacker.destroy(error));
  const out = source.pipe(unpacker)[Symbol.asyncIterator]() as AsyncIterator<Bytes>;
  return new ReadableStream<Bytes>(
    {
      async pull(controller) {
        let next;
        try {
          next = await out.next();
        } catch (cause) {
          throw lost ? lost.error : broken(cause);
        }
        if (next.done) controller.close();
        else controller.enqueue(new Uint8Array(next.value));
      },
      async cancel(reason) {
        source.destroy();
        unpacker.destroy();
        await from.cancel(reason).catch(() => {});
      },
    },
    { highWaterMark: 0 },
  );
}
