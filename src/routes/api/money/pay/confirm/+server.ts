import type { RequestHandler } from "./$types";
import { press, texts } from "../../pay.server.ts";

const noStore = { "cache-control": "private, no-store" };

/** "Yes, that's mine", about the wallet they were shown. */
export const PUT: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return press(
    request,
    locals,
    fields => texts(fields, "way", "proof"),
    (ways, who, said) => ways.confirm(who, said),
  );
};
