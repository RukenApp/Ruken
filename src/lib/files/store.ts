import type { ByteRange } from "./byte-range.ts";

// Where a game's files and clips are kept. Everything that stores or serves a file goes through this one small
// interface, so the games service and the gate can be tested with a store in memory and run on Cloudflare's R2
// without either knowing which one it has. It imports only the byte-range type, so the game gate (a separate
// Worker) can bundle it.

/** What is known about a stored file without reading it. */
export interface StoredFile {
  size: number;
  /** A quoted tag that changes whenever the file's bytes do; the gate uses it for conditional requests. */
  etag: string;
}

/** Throws unless the prefix ends in a slash: both stores ask this first, so `files/abc` can never also take `files/abcd`. */
export function checkFolderPrefix(prefix: string): void {
  if (!prefix.endsWith("/")) throw new Error(`A folder prefix must end in a slash: ${prefix}`);
}

export interface FileStore {
  /** The file's size and tag, or null when no file has that key. Reads no bytes. */
  head(key: string): Promise<StoredFile | null>;
  /**
   * The file and a stream of its bytes (only the asked-for range when one is given), or null when no file has that
   * key. `file.size` is always the whole file's size, as for a ranged read of any file.
   */
  get(key: string, range?: ByteRange): Promise<{ file: StoredFile; body: ReadableStream<Uint8Array> } | null>;
  /** Stores the bytes under the key, replacing any file already there. `of` is the key of the file they were made from. */
  put(key: string, bytes: Uint8Array, of?: string): Promise<void>;
  /** Consumes a single-use body of exactly size bytes. `of` as for `put`. */
  putStream(key: string, body: ReadableStream<Uint8Array>, size: number, of?: string): Promise<void>;
  /** Removes the file. A key with no file is not an error. */
  delete(key: string): Promise<void>;
  /**
   * Removes every file whose key starts with `prefix` and answers how many went. The prefix must end in `/`, so
   * `files/abc/` never also takes `files/abcd/`; one that does not throws.
   */
  deleteAll(prefix: string): Promise<number>;
  /** Whether any file's key starts with `prefix`, which must end in `/` as for `deleteAll`. Reads no bytes. */
  hasAny(prefix: string): Promise<boolean>;
  /** Every key that starts with `prefix`, which must end in `/` as for `deleteAll`. Reads no bytes. */
  list(prefix: string): Promise<string[]>;
  /** The folders right under `prefix`, each with `prefix` in front and a slash at its end. Reads no bytes. */
  folders(prefix: string): Promise<string[]>;
  /** What all files under `prefix` add up to, and when the newest was stored, or null when there is none. Reads no bytes. */
  measure(prefix: string): Promise<{ bytes: number; newest: number | null }>;
}
