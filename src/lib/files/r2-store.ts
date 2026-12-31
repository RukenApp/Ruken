import type { ByteRange } from "./byte-range.ts";
import { checkFolderPrefix, type FileStore, type StoredFile } from "./store.ts";

// Only the operations this adapter uses. The app does not generate global Worker types.
interface R2Object {
  size: number;
  httpEtag: string;
}
export interface R2Bucket {
  head(key: string): Promise<R2Object | null>;
  get(key: string, options?: { range: ByteRange }): Promise<(R2Object & { body: ReadableStream<Uint8Array> }) | null>;
  put(
    key: string,
    body: Uint8Array | ReadableStream<Uint8Array>,
    options?: { customMetadata: Record<string, string> },
  ): Promise<unknown>;
  delete(key: string | string[]): Promise<void>;
  list(options: { prefix: string; cursor?: string; limit?: number; delimiter?: string }): Promise<{
    objects: { key: string; size: number; uploaded: Date }[];
    delimitedPrefixes: string[];
    truncated: boolean;
    cursor?: string;
  }>;
}

declare const FixedLengthStream: new (length: number) => TransformStream<Uint8Array, Uint8Array>;

/** R2 knows the whole file's size even for a ranged read, and gives the tag already quoted for an HTTP header. */
function describe(object: R2Object): StoredFile {
  return { size: object.size, etag: object.httpEtag };
}

/** How many times a put is tried before its error is thrown. */
const PUT_TRIES = 3;

/**
 * Whether an R2 error is one that passes. The local R2 the journeys run on is a Durable Object inside workerd, and on a
 * busy machine the call to it can drop with "Network connection lost." (run 44922343233 lost a clip so); Cloudflare
 * marks such errors `retryable`, and asks that an `overloaded` one is not tried again, since that adds to the load.
 */
function passes(problem: unknown): boolean {
  if (!(problem instanceof Error)) return false;
  const marks = problem as Error & { retryable?: boolean; overloaded?: boolean };
  if (marks.overloaded === true) return false;
  return marks.retryable === true || problem.message.startsWith("Network connection lost");
}

const pause = (ms: number) => new Promise<void>(done => setTimeout(done, ms));

/** `wait` is how a retry pauses; tests pass one that does not. */
export function r2FileStore(bucket: R2Bucket, options: { wait?: (ms: number) => Promise<void> } = {}): FileStore {
  const wait = options.wait ?? pause;
  const put = (key: string, body: Uint8Array | ReadableStream<Uint8Array>, of?: string) =>
    of === undefined ? bucket.put(key, body) : bucket.put(key, body, { customMetadata: { of } });

  /** R2 lists a page at a time, at most 1000 keys. */
  async function* pages(prefix: string, delimiter?: string) {
    checkFolderPrefix(prefix);
    let cursor: string | undefined;
    do {
      // exactOptionalPropertyTypes: the first page has no cursor to pass, not an undefined one.
      const page = await bucket.list({
        prefix,
        ...(delimiter !== undefined && { delimiter }),
        ...(cursor !== undefined && { cursor }),
      });
      yield page;
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor !== undefined);
  }

  return {
    async head(key) {
      const object = await bucket.head(key);
      return object === null ? null : describe(object);
    },
    async get(key, range?: ByteRange) {
      const object = await bucket.get(key, range === undefined ? undefined : { range });
      return object === null ? null : { file: describe(object), body: object.body };
    },
    async put(key, bytes, of) {
      // Only buffered writes can be safely replayed on transient errors.
      for (let attempt = 1; ; attempt++) {
        try {
          await put(key, bytes, of);
          return;
        } catch (problem) {
          if (attempt >= PUT_TRIES || !passes(problem)) throw problem;
          await wait(100 * 2 ** (attempt - 1));
        }
      }
    },
    async putStream(key, body, size, of) {
      // R2 needs a stream with a known length. A failed upload must stop reading the tar too.
      const stream = new FixedLengthStream(size);
      const abort = new AbortController();
      try {
        await Promise.all([body.pipeTo(stream.writable, { signal: abort.signal }), put(key, stream.readable, of)]);
      } finally {
        abort.abort();
      }
    },
    async delete(key) {
      await bucket.delete(key);
    },
    async deleteAll(prefix) {
      let gone = 0;
      // It deletes up to 1000 keys in one call, so a page is one delete.
      for await (const { objects } of pages(prefix)) {
        const keys = objects.map(object => object.key);
        if (keys.length > 0) await bucket.delete(keys);
        gone += keys.length;
      }
      return gone;
    },
    async hasAny(prefix) {
      checkFolderPrefix(prefix);
      return (await bucket.list({ prefix, limit: 1 })).objects.length > 0;
    },
    async list(prefix) {
      const keys: string[] = [];
      for await (const { objects } of pages(prefix)) keys.push(...objects.map(object => object.key));
      return keys;
    },
    async folders(prefix) {
      const found: string[] = [];
      for await (const { delimitedPrefixes } of pages(prefix, "/")) found.push(...delimitedPrefixes);
      return found;
    },
    async measure(prefix) {
      let bytes = 0,
        newest: number | null = null;
      for await (const { objects } of pages(prefix))
        for (const { size, uploaded } of objects) {
          bytes += size;
          newest = Math.max(newest ?? 0, uploaded.getTime());
        }
      return { bytes, newest };
    },
  };
}
