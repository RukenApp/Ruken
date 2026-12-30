import type { RequestHandler } from "./$types";
import { FORM_DONE } from "../../../../../features/studio/studio.ts";
import { press, texts } from "../../pay.server.ts";

const noStore = { "cache-control": "private, no-store" };

/** Opens the provider's bank form. */
export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return press(
    request,
    locals,
    fields => texts(fields, "proof"),
    (ways, who, { proof }) => ways.openBank(who, { back: url.origin + FORM_DONE, proof }),
  );
};

/** The form is done. Its proof is the one that opening it answered. */
export const PUT: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return press(
    request,
    locals,
    fields => texts(fields, "proof"),
    (ways, who, { proof }) => ways.finishBank(who, { proof }),
  );
};
