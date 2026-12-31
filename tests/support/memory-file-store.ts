import type { ByteRange } from "../../src/lib/files/byte-range.ts";
import { checkFolderPrefix, type FileStore, type StoredFile } from "../../src/lib/files/store.ts";

/**
 * A file store in memory, for tests. `tests/lib/files/store.test.ts` holds it to the same rules as the real one, so
 * every later test can trust it. Its etag is `"<size>-<a counter>"`: it changes on every put, even for equal bytes.
 */
export class MemoryFileStore implements FileStore {
  readonly #files = new Map<string, { bytes: Uint8Array; etag: string; at: number }>();
  #puts = 0;
  /** When what is stored now is said to be stored. */
  now = () => Date.now();
  /** Every key `head` or `get` was asked for, in order: a test checks that a refused request never reached the bucket. */
  readonly reads: string[] = [];

  head(key: string): Promise<StoredFile | null> {
    this.reads.push(key);
    const stored = this.#files.get(key);
    return Promise.resolve(stored === undefined ? null : { size: stored.bytes.length, etag: stored.etag });
  }

  get(key: string, range?: ByteRange): Promise<{ file: StoredFile; body: ReadableStream<Uint8Array> } | null> {
    this.reads.push(key);
    const stored = this.#files.get(key);
    if (stored === undefined) return Promise.resolve(null);
    const bytes = range === undefined ? stored.bytes : stored.bytes.slice(range.offset, range.offset + range.length);
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    });
    return Promise.resolve({ file: { size: stored.bytes.length, etag: stored.etag }, body });
  }

  put(key: string, bytes: Uint8Array): Promise<void> {
    this.#puts += 1;
    this.#files.set(key, {
      bytes: bytes.slice(),
      etag: `"${String(bytes.length)}-${String(this.#puts)}"`,
      at: this.now(),
    });
    return Promise.resolve();
  }

  async putStream(key: string, body: ReadableStream<Uint8Array>, size: number): Promise<void> {
    const bytes = new Uint8Array(await new Response(body).arrayBuffer());
    if (bytes.length !== size) throw new Error("Wrong stream length");
    await this.put(key, bytes);
  }

  delete(key: string): Promise<void> {
    this.#files.delete(key);
    return Promise.resolve();
  }

  deleteAll(prefix: string): Promise<number> {
    // A refusal comes back as a rejected promise, as the real bucket's async method gives it, never as a throw.
    try {
      checkFolderPrefix(prefix);
    } catch (refusal) {
      return Promise.reject(refusal instanceof Error ? refusal : new Error(String(refusal)));
    }
    let gone = 0;
    for (const key of [...this.#files.keys()]) {
      if (key.startsWith(prefix)) {
        this.#files.delete(key);
        gone += 1;
      }
    }
    return Promise.resolve(gone);
  }

  hasAny(prefix: string): Promise<boolean> {
    try {
      checkFolderPrefix(prefix);
    } catch (refusal) {
      return Promise.reject(refusal instanceof Error ? refusal : new Error(String(refusal)));
    }
    return Promise.resolve([...this.#files.keys()].some(key => key.startsWith(prefix)));
  }

  list(prefix: string): Promise<string[]> {
    try {
      checkFolderPrefix(prefix);
    } catch (refusal) {
      return Promise.reject(refusal instanceof Error ? refusal : new Error(String(refusal)));
    }
    return Promise.resolve([...this.#files.keys()].filter(key => key.startsWith(prefix)));
  }

  async folders(prefix: string): Promise<string[]> {
    return [
      ...new Set(
        (await this.list(prefix))
          .map(key => key.slice(prefix.length))
          .filter(rest => rest.includes("/"))
          .map(rest => prefix + rest.slice(0, rest.indexOf("/") + 1)),
      ),
    ];
  }

  async measure(prefix: string): Promise<{ bytes: number; newest: number | null }> {
    const held = (await this.list(prefix)).map(key => this.#files.get(key)!);
    return {
      bytes: held.reduce((sum, { bytes }) => sum + bytes.length, 0),
      newest: held.length ? Math.max(...held.map(({ at }) => at)) : null,
    };
  }

  /** Every key held, in the order they were first stored. For assertions only; the real store has no such call. */
  keys(): string[] {
    return [...this.#files.keys()];
  }
}
