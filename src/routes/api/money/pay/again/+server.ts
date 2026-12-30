import type { RequestHandler } from "./$types";
import { press, texts } from "../../pay.server.ts";

const noStore = { "cache-control": "private, no-store" };

/** Goes back to a bank or a wallet they saved before. One that said no needs the press that tries it again. */
export const PUT: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return press(
    request,
    locals,
    ({ tryAgain, ...fields }) => {
      const said = texts(fields, "way", "proof");
      return said && typeof tryAgain === "boolean" ? { ...said, tryAgain } : null;
    },
    (ways, who, said) => ways.useAgain(who, said),
  );
};
