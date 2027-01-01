// How much anyone may send at once. A Worker has 128 MB for everybody it serves at that moment, so an address that reads a whole
// form or JSON into memory must not be sent more than that is ever worth. Files have limits of their own, where they are taken in.

/** Words, answers and what other companies tell us. The longest of them is a few KB. */
export const MOST_WORDS = 1_000_000;

/** Where a file is sent. Each of these checks its length itself, or passes it on without holding it. */
const FILES = /\/(?:file|banner|photo|pictures?|(?:clips|videos)\/\[shape\]|\[piece=piece\])$/;
/** A maker's page takes a picture of 5 MB in a form, which is read whole. */
const FORM = "/make/page/[room]";
export const MOST_FORM = 6_000_000;

/** The request as it may be read, or the answer that refuses it. One that doesn't say its length is cut where it gets too long. */
export function withinLimit(request: Request, route: string | null): Request | Response {
  if (!request.body || (route !== null && FILES.test(route))) return request;
  const most = route === FORM ? MOST_FORM : MOST_WORDS;
  const length = request.headers.get("content-length");
  if (length !== null)
    return Number(length) <= most
      ? request
      : new Response(null, { status: 413, headers: { "cache-control": "no-store" } });
  let read = 0;
  const body = request.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(piece, out) {
        read += piece.length;
        if (read > most) out.error(new Error("Too much was sent."));
        else out.enqueue(piece);
      },
    }),
  );
  return new Request(request, { body, duplex: "half" } as RequestInit);
}
