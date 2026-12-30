import type { RequestHandler } from "@sveltejs/kit";
import { hearText } from "../../../features/texts/texts.ts";

/** Twilio calls it with each text someone sends to our numbers. It reads an empty answer as "send nothing back". */
export const POST: RequestHandler = async ({ locals, request }) =>
  (await hearText(locals.root, request))
    ? new Response("<Response/>", { headers: { "content-type": "text/xml", "cache-control": "no-store" } })
    : new Response(null, { status: 403, headers: { "cache-control": "no-store" } });
