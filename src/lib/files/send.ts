import { isSameFile, matchesEtag, parseRange } from "./byte-range.ts";
import { servedTypeFor } from "./content-types.ts";
import type { FileStore } from "./store.ts";

/** One answer for every file that isn't there, or isn't theirs. */
export const missing = () =>
  new Response(null, { status: 404, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });

/** Answers a GET or a HEAD with a stored file, or with the piece that was asked for. Its type comes from its key, and who may keep it from `keep`. */
export async function sendFile(
  files: FileStore,
  key: string,
  request: Request,
  keep: Record<string, string>,
): Promise<Response> {
  const stored = await files.head(key);
  if (!stored) return missing();

  const { size, etag } = stored;
  const headers = new Headers({
    ...keep,
    "accept-ranges": "bytes",
    "content-type": servedTypeFor(key).contentType,
    "x-content-type-options": "nosniff",
    etag,
  });
  if (matchesEtag(request.headers.get("if-none-match"), etag)) return new Response(null, { status: 304, headers });

  const range = isSameFile(request.headers.get("if-range"), etag)
    ? parseRange(request.headers.get("range"), size)
    : "none";
  if (range === "unsatisfiable") {
    headers.set("content-range", `bytes */${String(size)}`);
    return new Response(null, { status: 416, headers });
  }
  if (range === "none") {
    headers.set("content-length", String(size));
  } else {
    headers.set("content-length", String(range.length));
    headers.set(
      "content-range",
      `bytes ${String(range.offset)}-${String(range.offset + range.length - 1)}/${String(size)}`,
    );
  }
  const status = range === "none" ? 200 : 206;
  if (request.method === "HEAD") return new Response(null, { status, headers });
  const found = await files.get(key, range === "none" ? undefined : range);
  return found ? new Response(found.body, { status, headers }) : missing();
}
