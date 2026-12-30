import type { RequestHandler } from "./$types";
import { press, texts } from "../pay.server.ts";

const noStore = { "cache-control": "private, no-store" };

/** "Is it you?": their password, or a code. The answer to either is a proof that lasts ten minutes. */
export const POST: RequestHandler = async ({ request, url, locals, getClientAddress }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return press(
    request,
    locals,
    fields =>
      texts(fields, "password") ??
      texts(fields, "code") ??
      (fields.text === true && Object.keys(fields).length === 1 ? { text: true as const } : null),
    (ways, who, said) => ways.sure(who, getClientAddress(), said),
  );
};
